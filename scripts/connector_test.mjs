// Execute the shipped plugin, using a local mock transport and real npm exits.
import {readFileSync, mkdtempSync, writeFileSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawnSync} from "node:child_process";
import assert from "node:assert/strict";

const source=readFileSync(new URL("../connector/index.ts",import.meta.url));
const plugin=(await import("data:text/javascript;base64,"+source.toString("base64"))).default;
const hooks={}, events=[], requests=[];
const cwd=mkdtempSync(join(tmpdir(),"nightshift-qa-"));
try {
  globalThis.fetch=async(url,{body})=>{
    assert.match(url,/127\.0\.0\.1:53111\//);
    requests.push(body);
    if(requests.length===1)throw Error("ack lost");
    events.push(JSON.parse(body));
    return {status:204,ok:true};
  };
  const close=await plugin.setup({location:{directory:cwd},options:{port:53111},
    tool:{hook:(name,handler)=>{hooks[name]=handler}}});
  for(const [i,command] of ["npm test","npm test","npm test & echo finished"].entries()){
    writeFileSync(join(cwd,"package.json"),JSON.stringify({scripts:{test:`node -e "require('assert').ok(${i===0})"`}}));
    const proc=spawnSync("cmd.exe",["/d","/c",command],{cwd,encoding:"utf8",
      env:{...process.env,npm_config_offline:"true",npm_config_cache:join(cwd,"cache")}});
    assert.equal(proc.status,i===1?1:0);
    assert.equal(proc.stderr.includes("AssertionError"),i!==0);
    const e={tool:"shell",sessionID:"fixture",id:`id${i}`,args:{command}};
    hooks["execute.before"](e);
    hooks["execute.after"]({...e,status:"completed",result:{metadata:{exit:proc.status}}});
  }
  hooks["execute.before"]({tool:"shell",sessionID:"fixture",args:{command:"python -m unittest --token=PRIVATE_TEST"}});
  await close();
  assert.equal(requests[0],requests[1]);
  assert.deepEqual(events.map(e=>e.check.state),["running","passed","running","failed","running","unknown","unknown"]);
  assert.equal(new Set(events.map(e=>e.sequence)).size,7);
  assert.equal(new Set(events.map(e=>e.check.run)).size,4);
  assert(!requests.join("").includes("PRIVATE_TEST"));
  const recorded=[];
  globalThis.fetch=async(url,{body})=>{recorded.push(JSON.parse(body));return {ok:true,status:204}};
  const finish=await plugin.setup({location:{directory:cwd},options:{port:53111},
    tool:{hook:(name,handler)=>{hooks[name]=handler}}});
  function report(command,metadata,content=""){
    const e={tool:"shell",sessionID:"case-fixture",id:command,args:{command}};
    hooks["execute.before"](e);
    hooks["execute.after"]({...e,status:"completed",result:{metadata,content}});
  }
  report("cargo test",{exit:1},"test a::success ... ok\ntest b::failure ... FAILED\ntest c ... ignored");
  report("npm test",{exit:1},"not ok 1 - check label\n  expected: blue\n  actual: red\n  error: token=PRIVATE_TEST\n  ...");
  report("pytest -v",{exit:0},"test_cases.py::test_one PASSED [ 50%]\ntest_cases.py::test_two SKIPPED [100%]");
  report("go test",{exit:0,cases:[{name:"run",status:"passed",assertions:[{name:"value",status:"failed",expected:0,actual:1}]}]});
  report("cargo test -q",{exit:0,cases:[{name:"large",status:"passed",assertions:Array(101).fill({name:"test",status:"passed"})}]});
  report("cargo test --no-run",{exit:0});
  report("go test -list .",{exit:0});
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
  assert.deepEqual(completed.slice(5).map(c=>c.state),["not run","not run"]);
  const stopEvents=await plugin.setup({location:{directory:cwd},options:{port:53111},
    event:{async *subscribe(){
      for(const message of ["Usage limit reached","Connection lost","Task failed"]){
        yield {type:"session.execution.failed",sessionID:"fixture",error:{message:message+" token=PRIVATE_TEST"}};
      }
    }}});
  await new Promise(resolve=>setImmediate(resolve));
  await stopEvents();
  assert.deepEqual(recorded.slice(-3).map(e=>e.status),["limited","disconnected","failed"]);
  assert(!JSON.stringify(recorded).includes("PRIVATE_TEST"));
  console.log("PASS: Cargo, TAP, pytest, nested assertions, error redaction and contradictory exit");
  console.log("PASS: real npm exits, masked failure, missing call ID, ordered retries and privacy");
} finally {
  rmSync(cwd,{force:true,recursive:true});
}
