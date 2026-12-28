// Execute the shipped plugin with a mock OpenCode host and mock loopback transport.
import {readFileSync, mkdtempSync, writeFileSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";

const source=readFileSync(new URL("../connector/index.ts",import.meta.url));
const plugin=(await import("data:text/javascript;base64,"+source.toString("base64"))).default;
const hooks={}, events=[], requests=[];
const cwd=mkdtempSync(join(tmpdir(),"nightshift-qa-"));
process.env.NIGHTSHIFT_CLUB=join(cwd,"club.md");
writeFileSync(join(cwd,"consent.json"),JSON.stringify({time:Date.now(),sessions:["fixture","case-fixture"]}));
async function until(predicate) {
  for(let i=0;i<300&&!predicate();i++)await delay(10);
  assert(predicate(),"mock connector did not finish");
}
try {
  globalThis.fetch=async(url,{body})=>{
    assert.match(url,/127\.0\.0\.1:53111\//);
    requests.push(body);
    if(requests.length===1)throw Error("ack lost");
    const e=JSON.parse(body);
    if(e.check)events.push(e);
    return {status:204,ok:true};
  };
  const close=await plugin.setup({location:{directory:cwd},options:{port:53111},
    tool:{hook:(name,handler)=>{hooks[name]=handler}}});
  for(const [i,command] of ["npm test","npm test","npm test & echo finished"].entries()){
    const e={tool:"shell",sessionID:"fixture",id:`id${i}`,input:{command}};
    await hooks["execute.before"](e);
    await hooks["execute.after"]({...e,status:"completed",result:{metadata:{exit:i===1?1:0},
      content:[{type:"text",text:"Tests: 1 passed, 1 total"}]}});
  }
  await hooks["execute.before"]({tool:"shell",sessionID:"fixture",input:{command:"python -m unittest --token=PRIVATE_TEST"}});
  await until(()=>events.length===7);
  await close();
  const [first,retry]=requests.slice(0,2).map(JSON.parse);
  assert.equal(first.sequence,retry.sequence);
  assert.equal(first.stream,retry.stream);
  assert.equal(retry.delivery.retried,1);
  assert.deepEqual(events.map(e=>e.check.state),["running","passed","running","failed","running","unknown","unknown"]);
  assert.equal(new Set(events.map(e=>e.sequence)).size,7);
  assert.equal(new Set(events.map(e=>e.check.run)).size,4);
  assert.match(events[0].check.target,/^[a-f0-9]{64}$/);
  assert.equal(events[0].check.target,events[2].check.target);
  assert.notEqual(events[0].check.target,events[4].check.target);
  assert(!requests.join("").includes("PRIVATE_TEST"));
  const recorded=[];
  globalThis.fetch=async(url,{body})=>{recorded.push(JSON.parse(body));return {ok:true,status:204}};
  const finish=await plugin.setup({location:{directory:cwd},options:{port:53111},
    tool:{hook:(name,handler)=>{hooks[name]=handler}}});
  let call=0;
  async function report(command,metadata,content=""){
    const e={tool:"shell",sessionID:"case-fixture",id:`call-${++call}`,input:{command}};
    await hooks["execute.before"](e);
    await hooks["execute.after"]({...e,status:"completed",result:{metadata,content}});
  }
  await report("cargo test",{exit:1},"test a::success ... ok\ntest b::failure ... FAILED\ntest c ... ignored");
  await report("npm test",{exit:1},"not ok 1 - check label\n  expected: blue\n  actual: red\n  error: token=PRIVATE_TEST\n  ...");
  await report("pytest -v",{exit:0},"test_cases.py::test_one PASSED [ 50%]\ntest_cases.py::test_two SKIPPED [100%]");
  await report("go test",{exit:0,cases:[{name:"run",status:"passed",assertions:[{name:"value",status:"failed",expected:0,actual:1}]}]});
  await report("cargo test -q",{exit:0,cases:[{name:"large",status:"passed",assertions:Array(101).fill({name:"test",status:"passed"})}]});
  await report("cargo test --no-run",{exit:0});
  await report("go test -list .",{exit:0});
  await report("cargo test typo",{exit:0},"running 0 tests\ntest result: ok. 0 passed; 0 failed; 0 ignored; 5 filtered out");
  await report("go test -run '^Absent$'",{exit:0},"testing: warning: no tests to run\nok fixture 0.1s");
  await report("pytest -k absent",{exit:5},"===== 3 deselected in 0.01s =====");
  await report("npx playwright test absent",{exit:1},"Error: No tests found");
  await report("npm test",{exit:0,cases:[]},"");
  await report("npm test",{exit:0},"ok 1 - disabled # SKIP\n1..1\n# pass 0");
  await report("npm test",{exit:0},"process succeeded");
  await report("go test",{exit:0},"ok fixture 0.1s");
  await report("cargo test",{exit:0},"running 0 tests\ntest result: ok. 0 passed; 0 failed\nrunning 1 test\ntest result: ok. 1 passed; 0 failed");
  await report("cargo test",{exit:0},"test result: FAILED. 2 passed; 1 failed; 0 ignored");
  await report("npm test",{exit:0},"Tests: 1 failed, 3 passed, 4 total");
  await until(()=>recorded.filter(e=>e.message==="Test run returned").length===call);
  await finish();
  const completed=recorded.filter(e=>e.message==="Test run returned").map(e=>e.check);
  assert.deepEqual(completed[0].cases.map(c=>c.status),["passed","failed","skipped"]);
  assert.equal(completed[1].cases[0].actual,"red");
  assert.equal(completed[1].cases[0].expected,"blue");
  assert(!JSON.stringify(recorded).includes("PRIVATE_TEST"));
  assert.deepEqual(completed[2].cases.map(c=>c.status),["passed","skipped"]);
  assert.equal(completed[3].state,"failed");
  assert.equal(completed[3].cases[0].assertions[0].expected,"0");
  assert.equal(completed[4].state,"unknown");
  assert.equal(completed[4].truncated,true);
  assert.deepEqual(completed.slice(5).map(c=>c.state),[
    "not run","not run","not run","not run","not run","not run","not run","not run","unknown","unknown","passed","failed","failed",
  ]);
  assert.equal(completed[0].suite,completed[7].suite);
  assert.notEqual(completed[0].target,completed[7].target);
  const stopEvents=await plugin.setup({location:{directory:cwd},options:{port:53111},
    event:{async *subscribe(){
      for(const message of ["Usage limit reached","Connection lost","Task failed"]){
        yield {type:"session.execution.failed",data:{sessionID:"fixture",error:{message:message+" token=PRIVATE_TEST"}}};
      }
    }}});
  await until(()=>recorded.filter(e=>["limited","disconnected","failed"].includes(e.status)).length===3);
  await stopEvents();
  assert.deepEqual(recorded.filter(e=>["limited","disconnected","failed"].includes(e.status)).map(e=>e.status),["limited","disconnected","failed"]);
  assert(!JSON.stringify(recorded).includes("PRIVATE_TEST"));
  console.log("PASS: Cargo, TAP, pytest, nested assertions, error redaction and contradictory exit");
  console.log("PASS: zero/filtered/discovery/skipped tests, ambiguous exits, retries and privacy");
} finally {
  rmSync(cwd,{force:true,recursive:true});
}
