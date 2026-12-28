// Invoked by reliability.py against its own isolated server, never port 5174.
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
const port=Number(process.env.NIGHTSHIFT_PORT);
assert(Number.isInteger(port)&&port>1024&&port!==5174);
const api=`http://127.0.0.1:${port}/api`;
const source=readFileSync(new URL("../connector/index.ts",import.meta.url));
const plugin=(await import("data:text/javascript;base64,"+source.toString("base64"))).default;
const hooks={};
for(let i=0;i<12;i++){
  const r=await fetch(`${api}/session/connect`,{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({session:`load-${i}`,harness:"opencode",cwd:process.cwd()})});
  assert(r.ok);
  await r.text();
}
let attempts=0,successful=0;
const http=globalThis.fetch;
globalThis.fetch=async(url,request)=>{
  assert.equal(url,api+"/harness/opencode");
  const activity=!JSON.parse(request.body).telemetry;
  if(activity)attempts++;
  const response=await http(url,request);
  if(response.ok&&activity)successful++;
  return response;
};
const cleanup=await plugin.setup({location:{directory:process.cwd()},
  model:{list:async()=>[{providerID:"fixture",id:"local"}]},
  tool:{hook:(n,h)=>{hooks[n]=h}}});
for(let b=0;b<4;b++)for(let i=0;i<12;i++){
  await hooks["execute.before"]({tool:"read",sessionID:`load-${i}`,input:{filePath:`read-${b}.txt`}});
}
const start=Date.now();
while(successful<48 && Date.now()-start<20000)await new Promise(resolve=>setTimeout(resolve,50));
await cleanup();
globalThis.fetch=http;
assert.equal(successful,48);
const overview=await http(api+"/room/overview").then(r=>r.json());
const signals=overview.events.filter(e=>e.type==="signal"&&e.session?.startsWith("load-")&&e.message?.startsWith("Reading "));
assert.equal(signals.length,48);
for(let i=0;i<12;i++)assert.deepEqual(signals.filter(s=>s.session===`load-${i}`).map(s=>s.message),
  [0,1,2,3].map(n=>`Reading read-${n}.txt`));
const {connections}=await http(api+"/status").then(r=>r.json());
assert.deepEqual(connections.models,["fixture/local"]);
console.log(`PASS: ${successful}/48 ordered plugin deliveries; ${attempts} attempts`);
