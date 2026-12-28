// Mock-only transport, restart, and native OpenCode v2 event fixtures.
import assert from "node:assert/strict";
import {fork} from "node:child_process";
import {once} from "node:events";
import {mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {basename, join} from "node:path";
import {fileURLToPath} from "node:url";
import {setTimeout as delay} from "node:timers/promises";

const src=readFileSync(new URL("../connector/index.ts",import.meta.url));
const plugin=(await import(`data:text/javascript;base64,${src.toString("base64")}`)).default;
const crashFixture=process.argv[2]==="--crash-fixture";
const cwd=crashFixture?process.argv[3]:mkdtempSync(join(process.env.NIGHTSHIFT_TEST_TMP||tmpdir(),"nightshift-spool-"));
process.env.NIGHTSHIFT_CLUB=join(cwd,"club.md");
const consent=(...sessions)=>writeFileSync(join(cwd,"consent.json"),JSON.stringify({time:Date.now(),sessions}));
const hooks={}, requests=[];
const response=status=>({status,ok:status>=200&&status<300});
let receive=()=>response(204), cleanup;
globalThis.fetch=async(url,options)=>{
  assert.equal(url,"http://127.0.0.1:53112/api/harness/opencode");
  assert.equal(options.redirect,"error");
  const event=JSON.parse(options.body);
  assert.equal(event.connectorVersion,1);
  requests.push(event);
  return receive(event,options.signal);
};
const instance=(handlers,ctx)=>plugin.setup({location:{directory:cwd},options:{port:53112},
  tool:{hook:(name,handler)=>{handlers[name]=handler;}},...ctx});
const setup=async ctx=>{
  cleanup=await instance(hooks,ctx);
  return cleanup;
};
const read=async(session,file,id="tool-call",handlers=hooks)=>handlers["execute.before"]({
  tool:"read",sessionID:session,id,input:{filePath:file},agent:"build",
});
async function until(predicate) {
  for(let i=0;i<300&&!predicate();i++)await delay(10);
  assert(predicate(),"mock connector did not finish");
}
const health=session=>requests.findLast(e=>e.session===session&&e.message==="Connector delivery health");
const spool=()=>join(cwd,"connector-spool-v1",readdirSync(join(cwd,"connector-spool-v1"))[0]);
const snapshots=()=>readdirSync(spool(),{withFileTypes:true}).filter(f=>f.isDirectory()).flatMap(({name})=>{
  const shard=join(spool(),name);
  return readdirSync(shard).filter(f=>f.endsWith(".json")).map(f=>{
    const file=join(shard,f);
    return {file,data:JSON.parse(readFileSync(file,"utf8"))};
  });
});
const receipt=e=>`${e.session}:${e.stream}:${e.sequence}`;
if(crashFixture){
  receive=event=>{
    process.send(event);
    return new Promise(()=>{}); // Receiver got the event, but sender never sees the acknowledgement.
  };
  await setup();
  await read("crashed","crash-head.txt","head");
  await read("crashed","crash-tail.txt","tail");
  await read("revoked-crash","PRIVATE_CRASH.txt","revoked");
  process.send("ready");
  process.on("message",()=>{});
} else try {
  consent("parent","revoke","deny","bad","limit","overflow");
  receive=(event,signal)=>event.telemetry?response(204):new Promise((resolve,reject)=>{
    signal.addEventListener("abort",()=>reject(Error("mock process stopped")),{once:true});
  });
  await setup();
  await read("private","PRIVATE_UNCONSENTED.txt");
  await read("parent","one.txt","a");
  await read("parent","two.txt","b");
  await read("revoke","PRIVATE_REVOKED.txt");
  await until(()=>requests.length===2);
  const first=requests.find(e=>e.session==="parent");
  assert.equal(first.delivery.pending,1);
  await cleanup();
  assert.equal(snapshots().find(s=>s.data.session==="parent").data.items.length,2);
  assert(!JSON.stringify(snapshots()).includes("PRIVATE_UNCONSENTED"));
  // Previous plugin releases stored the same immutable event identities directly under the workspace.
  for(const {file} of snapshots())renameSync(file,join(spool(),basename(file)));
  consent("parent","deny","bad","limit","overflow");
  await delay(260);
  requests.length=0;
  receive=()=>response(204);
  await setup();
  await read("parent","three.txt","c");
  await until(()=>health("parent")?.delivery.pending===0);
  const parent=requests.filter(e=>e.session==="parent"&&!e.telemetry);
  assert.deepEqual(parent.map(e=>e.message),["Reading one.txt","Reading two.txt","Reading three.txt"]);
  assert.equal(parent[0].stream,first.stream);
  assert.equal(parent[0].sequence,first.sequence);
  assert.notEqual(parent[2].stream,first.stream);
  assert.equal(health("parent").delivery.retried,1);
  assert(!requests.some(e=>e.session==="revoke"));
  assert(!snapshots().some(s=>s.data.session==="revoke"));

  requests.length=0;
  receive=event=>response(event.session==="deny"?403:event.message==="Reading bad.txt"?400:204);
  await Promise.all([read("deny","one.txt","a"),read("deny","two.txt","b")]);
  await read("bad","bad.txt");
  await until(()=>health("bad")?.delivery.rejected===1);
  assert.equal(requests.filter(e=>e.session==="deny").length,1);
  assert.deepEqual(snapshots().find(s=>s.data.session==="deny").data.items,[]);
  assert.equal(snapshots().find(s=>s.data.session==="deny").data.dropped,1);
  await cleanup();

  requests.length=0;
  receive=(event,signal)=>new Promise((resolve,reject)=>{
    signal.addEventListener("abort",()=>reject(Error("mock stopped")),{once:true});
  });
  await setup();
  for(let i=0;i<65;i++)await read("overflow",`${i}.txt`,String(i));
  await read("limit","limit.txt");
  await until(()=>requests.some(e=>e.session==="limit"));
  const limit={...requests.find(e=>e.session==="limit")};
  await cleanup();
  const bounded=snapshots().find(s=>s.data.session==="overflow").data;
  assert.equal(bounded.items.length,64);
  assert.equal(bounded.dropped,1);
  // Advance the persisted attempt counter past the configured backoffs without a minute-long sleep.
  const last=snapshots().find(s=>s.data.session==="limit");
  last.data.items[0].attempts=5;
  last.data.items[0].next=0;
  writeFileSync(last.file,JSON.stringify(last.data));
  consent("parent","deny","bad","limit");
  requests.length=0;
  receive=e=>response(e.telemetry?204:503);
  await setup();
  await until(()=>health("limit")?.delivery.dropped===1);
  assert.deepEqual(health("limit").delivery,{pending:0,rejected:0,retried:1,dropped:1});
  assert.equal(requests.filter(e=>e.session==="limit"&&!e.telemetry).length,1);
  assert.equal(requests[0].stream,limit.stream);
  assert.equal(requests[0].sequence,limit.sequence);
  await cleanup();

  requests.length=0;
  receive=()=>response(204);
  const native=(type,id,data)=>({type,id,created:Date.now(),location:{directory:cwd},data});
  const tokens=(input,output)=>({input,output,reasoning:99,cache:{read:88,write:77}});
  const finished=native("session.step.ended","evt_end",{sessionID:"child",assistantMessageID:"msg_a",
    tokens:tokens(100,20),files:["src/changed.ts","../PRIVATE_EXTERNAL.txt","private/.env"],native:{prompt:"PRIVATE_PROMPT"}});
  await setup({
    model:{async list(){return {data:[{providerID:"fixture",id:"catalog"}]};}},
    session:{async get({sessionID}){return {data:{id:sessionID,parentID:sessionID.startsWith("child")?"parent":undefined,
      model:{providerID:"do-not-use",id:"selected"},agent:"not-the-actual-agent"}};}},
    event:{async *subscribe({types}){
      const events=[
        native("session.created","evt_child",{sessionID:"child",parentID:"parent"}),
        native("session.step.started","evt_start",{sessionID:"child",assistantMessageID:"msg_a",agent:"nightshift-dev",
          model:{providerID:"fixture",id:"actual"}}),finished,finished,
        native("session.usage.updated","evt_total",{sessionID:"child",tokens:tokens(9999,9999)}),
        native("session.step.started","evt_other",{sessionID:"child",assistantMessageID:"msg_b",agent:"nightshift-dev",
          model:{providerID:"fixture",id:"routed"}}),
        native("session.step.failed","evt_failed",{sessionID:"child",assistantMessageID:"msg_b",tokens:tokens(7,1)}),
        native("session.step.ended","evt_missing",{sessionID:"parent",assistantMessageID:"msg_c",tokens:tokens(2,3)}),
      ];
      for(const e of events)if(types.includes(e.type))yield e;
    }},
  });
  const edit={tool:"apply_patch",sessionID:"child",id:"edit-a",input:{patchText:
    "*** Update File: src/changed.ts\n+PRIVATE_PATCH_TEXT\n*** Add File: ../PRIVATE_EXTERNAL.txt\n*** Add File: .env\n"}};
  await hooks["execute.before"](edit);
  await hooks["execute.after"]({...edit,status:"completed"});
  await hooks["execute.before"]({...edit,id:"edit-b"});
  await hooks["execute.after"]({...edit,id:"edit-b",status:"error",error:{message:"PRIVATE_TOOL_ERROR"}});
  const other={...edit,id:"edit-c",input:{patchText:edit.input.patchText.replace("PRIVATE_PATCH_TEXT","PRIVATE_CHANGED_PATCH")}};
  await hooks["execute.before"](other);
  await hooks["execute.after"]({...other,status:"completed"});
  const sibling={...edit,sessionID:"child2",id:"edit-a",agent:"nightshift-dev"};
  await hooks["execute.before"](sibling);
  await hooks["execute.after"]({...sibling,status:"completed"});
  await until(()=>requests.filter(e=>e.message==="Files edited").length===3);
  assert(!requests.some(e=>e.toolRecovered),"a different input or actor cannot recover this failure");
  assert(requests.some(e=>e.session==="parent"&&e.actorSession==="child2"&&e.agent==="nightshift-dev"&&e.editPaths));
  const retry={...edit,id:"edit-d"};
  await hooks["execute.before"](retry);
  await hooks["execute.after"]({...retry,status:"completed"});
  await until(()=>requests.filter(e=>e.runtime?.run).length===3&&requests.some(e=>e.toolRecovered));
  const usage=requests.filter(e=>e.runtime?.run);
  const models=requests.filter(e=>e.runtime&&!e.runtime.run)
  assert.deepEqual(models.map(e=>e.runtime.model),["fixture/actual","fixture/routed"]);
  assert(models.every(e=>e.session==="parent"&&e.telemetry===true&&e.actorSession==="child"));
  assert.deepEqual(requests.find(e=>e.models)?.models,["fixture/catalog"]);
  assert(usage.every(e=>e.session==="parent"&&e.telemetry===true));
  assert.deepEqual(usage.map(e=>{
    const {run,...fields}=e.runtime;
    return fields;
  }),[
    {agent:"nightshift-dev",model:"fixture/actual",input:100,output:20},
    {agent:"nightshift-dev",model:"fixture/routed",input:7,output:1},
    {input:2,output:3},
  ]);
  assert.equal(new Set(usage.map(e=>e.runtime.run)).size,3);
  assert.deepEqual(usage[0].editPaths,["src/changed.ts"]);
  assert.equal(usage[0].actorSession,"child");
  assert.equal(requests.find(e=>e.toolRepeat).toolRepeat,2);
  const failure=requests.find(e=>e.toolFailure), recoveries=requests.filter(e=>e.toolRecovered);
  assert.equal(failure.session,"parent");
  assert.equal(failure.actorSession,"child");
  assert.equal(failure.agent,"nightshift-dev");
  assert.equal(recoveries.length,1,"only successful retry with identical input should recover a failure");
  assert.equal(recoveries[0].attempt,failure.attempt);
  assert.equal(recoveries[0].actorSession,"child");
  const files=requests.find(e=>e.message==="Files edited");
  assert.deepEqual(files.editPaths,["src/changed.ts"]);
  assert.equal(files.actorSession,"child");
  assert(!JSON.stringify(requests).includes("PRIVATE_"));
  await cleanup();

  requests.length=0;
  consent("concurrent","crashed","revoked-crash","handoff");
  const child=fork(fileURLToPath(import.meta.url),["--crash-fixture",cwd],{execArgv:[]});
  const childExit=once(child,"exit");
  const seenByChild=[];
  child.on("message",msg=>seenByChild.push(msg));
  let closeFirst, closeSecond;
  try {
    await until(()=>seenByChild.includes("ready")&&seenByChild.some(e=>e.message==="Reading crash-head.txt"));
    const head=seenByChild.find(e=>e.message==="Reading crash-head.txt");
    const applied=new Set([receipt(head)]);
    receive=e=>{
      if(!e.telemetry)applied.add(receipt(e));
      return response(204);
    };
    const firstHooks={}, secondHooks={};
    closeFirst=await instance(firstHooks);
    closeSecond=await instance(secondHooks);
    await Promise.all([
      read("concurrent","first.txt","first",firstHooks),
      read("concurrent","second.txt","second",secondHooks),
    ]);
    await until(()=>requests.filter(e=>e.session==="concurrent"&&!e.telemetry).length===2);
    assert.equal(requests.filter(e=>e.session==="crashed").length,0,"live child spool is not recoverable");

    consent("concurrent","crashed","handoff");
    child.kill("SIGKILL");
    await childExit;
    await until(()=>health("crashed")?.delivery.pending===0);
    const replay=requests.filter(e=>e.session==="crashed"&&!e.telemetry);
    assert.deepEqual(replay.map(e=>e.message),["Reading crash-head.txt","Reading crash-tail.txt"]);
    assert.equal(receipt(replay[0]),receipt(head));
    assert.equal(applied.size,4,"accepted-but-unacknowledged head has the same idempotency key");
    assert(!requests.some(e=>e.session==="revoked-crash"));
    assert(!snapshots().some(s=>s.data.session==="revoked-crash"));

    let pendingHandoff=true;
    receive=(event,signal)=>event.session==="handoff"&&pendingHandoff ?
      new Promise((_,reject)=>signal.addEventListener("abort",()=>reject(Error("mock unload")),{once:true})):
      response(204);
    await read("handoff","before-close.txt","handoff",firstHooks);
    await until(()=>requests.some(e=>e.session==="handoff"));
    await closeFirst();
    pendingHandoff=false;
    await read("concurrent","still-active.txt","after-close",secondHooks);
    await until(()=>requests.some(e=>e.message==="Reading still-active.txt"));
    await until(()=>health("handoff")?.delivery.pending===0);
    const handoff=requests.filter(e=>e.session==="handoff"&&!e.telemetry);
    assert.equal(handoff.length,2);
    assert.equal(receipt(handoff[0]),receipt(handoff[1]));
  } finally {
    if(child.exitCode===null&&child.signalCode===null)child.kill("SIGKILL");
    await childExit;
    await Promise.all([closeFirst?.(),closeSecond?.()]);
  }
  console.log("PASS: concurrent connectors, crash recovery, bounds, consent, HTTP rejection, and v2 telemetry");
} finally {
  await cleanup?.();
  rmSync(cwd,{force:true,recursive:true});
}
