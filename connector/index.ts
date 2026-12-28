// Nightshift OpenCode v2 plugin. It is installed as one JS file, with no package dependencies.
import * as fs from "node:fs";
import * as path from "node:path";
import {createHash, randomUUID} from "node:crypto";
import {homedir} from "node:os";

const LABELS = {
  read: "Reading a file",
  patch: "Editing files",
  edit: "Editing files",
  write: "Writing a file",
  shell: "Running a command",
  bash: "Running a command",
  glob: "Finding files",
  grep: "Searching code",
  webfetch: "Reading a web page",
  websearch: "Searching online",
  task: "Delegating to a club member",
  question: "Waiting for input",
};

// Only copy allowlisted fields, never the shell transcript or a stack trace.
function detail(value) {
  if (!["string","number","boolean"].includes(typeof value)) return "";
  const text=String(value).replace(/\x1b\[[0-9;]*m/g,"").split(/\r?\n/)[0].replace(/[\x00-\x1f\x7f]/g,"").trim();
  return /token|password|secret|bearer |authorization|api[_-]?key|private key|cookie:|sk-|ghp_|:\/\/[^/]*@/i.test(text)
    ? "[Private detail omitted]" : text.slice(0,180);
}
function resultItem(item,nested=false) {
  const status=String(item.status??item.state??"unknown").toLowerCase();
  const row={name:detail(item.fullName??item.name??item.title),
    status:({ok:"passed",pass:"passed",fail:"failed",pending:"skipped",ignored:"skipped"})[status]||status};
  for(const k of ["actual","expected","error","evidence"]) {
    const value=detail(k==="error"?item.error?.message??item.error??item.failureMessages?.[0]:item[k]);
    if(value)row[k]=value;
  }
  if(Number.isSafeInteger(item.duration))row.duration=item.duration;
  if(!nested && Array.isArray(item.assertions)){
    row.assertions=item.assertions.slice(0,100).filter(Boolean).map(a=>resultItem(a,true));
    if(item.assertions.length>100)row.truncated=true;
  }
  return row;
}
function report(event) {
  const result=event.result, meta=result?.metadata??event.metadata;
  const supplied=meta?.cases??meta?.tests??result?.cases;
  const raw=result?.output??result?.content??meta?.output??event.output;
  const text=Array.isArray(raw)?raw.filter(c=>typeof c?.text==="string").map(c=>c.text).join("\n"):typeof raw==="string"?raw:"";
  const output=text.slice(-500000).replace(/\x1b\[[0-9;]*m/g,"");
  const cases=[];
  if(Array.isArray(supplied)) {
    cases.push(...supplied.slice(0,1001).filter(Boolean).map(t=>resultItem(t)).filter(t=>t.name));
  }
  let tap;
  let ran=false, empty=false, failed=false;
  for(const line of output.split(/\r?\n/)){
    // Look for runner summaries, never treat a successful process exit, collection count,
    // plan with a positive count, or Go package "ok" as proof that tests ran.
    if (/^\s*(?:running 0 tests\b|\??\s*\S+\s+\[no test files\]|(?:(?:testing:\s*)?(?:warning:\s*)|error:\s*)?no tests (?:ran|found|to run|matched|were executed|to execute)\b|no test (?:files found|matches|is available)\b|0 tests? (?:run|executed|passed)\b|(?:#|ℹ)\s+tests\s+0\b|1\.\.0\b|tests:?\s+(?:0 total|no tests)\b|=+\s*(?:no tests ran|\d+ (?:deselected|skipped))\b)/i.test(line)) empty=true;
    if (/^\s*test result:\s/i.test(line)) {
      if (/\b[1-9]\d* (?:passed|failed)\b/.test(line)) ran=true;
      else if (/\b0 passed;\s*0 failed\b/.test(line)) empty=true;
    }
    if (/^\s*(?:(?:tests:?\s+|=+\s*|test result:\s+\w+\.\s+).*\b[1-9]\d* (?:failed|errors?)\b|(?:#|ℹ)\s+fail [1-9]\d*\b|[1-9]\d* fail\s*$|FAIL(?:\s|$)|FAILED(?:\s|\()|not ok \d+\s*$)/i.test(line))failed=true;
    if (/^\s*(?:=+\s*|Tests:?\s+|[✔✓]\s*)?(?:\d+ failed[, ]+)?[1-9]\d* passed\b/i.test(line)
        || /^\s*(?:#|ℹ)\s+(?:pass|fail) [1-9]\d*\b/.test(line)
        || /^\s*[1-9]\d* (?:pass|fail)\s*$/.test(line)) ran=true;
    if (/^\s*0 pass\s*$/.test(line))empty=true;
    if (/^\s*Ran 0 tests?\b/i.test(line)) empty=true;
    const unittest=line.match(/^Ran ([1-9]\d*) tests?\b/);
    if (unittest && !new RegExp(`^OK \\(skipped=${unittest[1]}\\)`, "m").test(output)) ran=true;
    if (Array.isArray(supplied) || cases.length>=1001) continue;
    let m;
    if((m=line.match(/^test (.+?) \.\.\. (ok|FAILED|ignored)\b/))){
      cases.push(resultItem({name:m[1],status:m[2]}));
    } else if((m=line.match(/^(\S+\.py::.+?)\s+(PASSED|FAILED|SKIPPED|ERROR|XFAIL|XPASS)\b/))){
      cases.push(resultItem({name:m[1],status:m[2]==="ERROR"?"failed":m[2]}));
    } else if((m=line.match(/^\s*--- (PASS|FAIL|SKIP): (\S+)/))){
      cases.push(resultItem({name:m[2],status:m[1]==="SKIP"?"skipped":m[1]}));
    } else if((m=line.match(/^(not ok|ok)\s+\d+\s+-\s+(.+?)(?:\s+# (SKIP|TODO)\b.*)?$/i))){
      tap=resultItem({name:m[2],status:m[3]?"skipped":m[1]==="ok"?"passed":"failed"});
      cases.push(tap);
    } else if(tap && (m=line.match(/^\s+(actual|expected|error):\s+(.+)/))){
      tap[m[1]]=detail(m[2]);
    } else if(line.trim()==="...")tap=undefined;
  }
  ran ||= cases.some(c=>["passed","failed","xpass","xfail"].includes(c.status));
  empty ||= Array.isArray(supplied) && supplied.length===0 ||
    cases.length>0 && cases.every(c=>c.status==="skipped");
  return {cases,ran,empty,failed,truncated:text.length>500000 || meta?.truncated===true || supplied?.length>1000};
}

const DAY=86_400_000, MAX_PENDING=512, MAX_PER_SESSION=64, MAX_SESSIONS=128;
const MAX_EVENT=384*1024, MAX_BYTES=8*1024*1024;
const RETRY_DELAYS=[250, 1000, 5000, 15000, 60000];
const CONNECTOR_VERSION=1;
const validKey=value=>typeof value==="string" && /^[\w.-]{1,160}$/.test(value);
const validCount=value=>Number.isSafeInteger(value) && value>=0;
const hash=value=>createHash("sha256").update(value).digest("hex").slice(0,40);
const boundedSet=(map,key,value,max=512)=>{
  if(!map.has(key)&&map.size>=max)map.delete(map.keys().next().value);
  map.set(key,value);
};
function cleanPath(value) {
  return typeof value==="string" && value.length<=4096 && !/[\x00-\x1f\x7f]/.test(value) ? value : "";
}
function dirKey(value) {
  if(!cleanPath(value)||!path.isAbsolute(value))return "";
  try {value=fs.realpathSync(value);} catch {value=path.resolve(value);}
  const normalized=value.replace(/\\/g,"/").replace(/^\/\/\?\//,"").replace(/\/+$/,"");
  return process.platform==="win32"?normalized.toLowerCase():normalized;
}
function nightshiftDir() {
  const env=process.env;
  return env.NIGHTSHIFT_CLUB ? path.dirname(env.NIGHTSHIFT_CLUB) :
    path.join(env.LOCALAPPDATA || env.XDG_CONFIG_HOME || path.join(env.USERPROFILE||env.HOME||homedir(),".config"),"Nightshift");
}
function readJSON(file, limit=MAX_BYTES) {
  const stat=fs.lstatSync(file);
  if(!stat.isFile() || stat.size>limit)throw Error("Invalid Nightshift file");
  return JSON.parse(fs.readFileSync(file,"utf8"));
}
function localConsent(base, location, session) {
  try {
    const {sessions,time}=readJSON(path.join(base,"consent.json"),256*1024);
    if(validCount(time) && time<=Date.now()+5000 && Date.now()-time<DAY &&
        Array.isArray(sessions) && sessions.includes(session))return true;
  } catch {}
  try {
    return readJSON(path.join(base,"projects.json"),256*1024).projects.some(p=>{
      const root=dirKey(p.path);
      return root && (location===root || location.startsWith(`${root}/`));
    });
  } catch {return false;}
}
function syncDir(dir) {
  // Directory fsync makes renames durable where supported.
  try {
    const fd=fs.openSync(dir,"r");
    try {fs.fsyncSync(fd);} finally {fs.closeSync(fd);}
  } catch {}
}
function saveJSON(file, value) {
  const tmp=`${file}.tmp`;
  try {
    const fd=fs.openSync(tmp,"wx",0o600);
    try {fs.writeFileSync(fd,JSON.stringify(value));fs.fsyncSync(fd);} finally {fs.closeSync(fd);}
    fs.renameSync(tmp,file);
    syncDir(path.dirname(file));
  } finally {fs.rmSync(tmp,{force:true});}
}
function ownerExited(pid) {
  if(pid===0)return true; // Explicitly released shard, even if its process is still running.
  if(!Number.isSafeInteger(pid)||pid<1||pid>0x7fffffff)return false;
  try {process.kill(pid,0);} catch(error){return error.code==="ESRCH";}
  return false;
}

function deliverySpool(cwd, port, stop, models) {
  const base=nightshiftDir(), location=dirKey(cwd);
  const directory=path.join(base,"connector-spool-v1",hash(`${port}:${location}`));
  const queues=new Map(), workers=new Map(), wake=new Set(), timers=new Map(), catalogSent=new Set();
  const stream=randomUUID(), permitted=session=>localConsent(base,location,session);
  let shard, scanTimer, sequence=0, pending=0, bytes=0, closed=false, queueCount=0;
  const health=group=>group.reduce((total,q)=>{
    total.pending+=q.items.length;
    for(const key of ["rejected","retried","dropped"])total[key]+=q[key];
    return total;
  },{pending:0,rejected:0,retried:0,dropped:0});
  const persist=q=>{
    const {file,...data}=q;
    try {saveJSON(file,data);return true;}
    catch {console.warn("Nightshift: could not persist delivery state.");return false;}
  };
  function remove(q) {
    const item=q.items.shift();
    if(item){pending--;bytes-=item.bytes;}
  }
  function discard(q) {while(q.items.length){remove(q);q.dropped++;}}
  function mark(q) {q.updated=Date.now();q.dirty=true;persist(q);}
  async function post(body) {
    try {
      const response=await fetch(`http://127.0.0.1:${port}/api/harness/opencode`,{
        method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,connectorVersion:CONNECTOR_VERSION}),
        redirect:"error",signal:AbortSignal.any([stop.signal,AbortSignal.timeout(4000)]),
      });
      return response.ok ? 200 : response.status;
    } catch {return 0;}
  }
  function schedule(session, delay) {
    if(closed || timers.has(session))return;
    const timer=setTimeout(()=>{timers.delete(session);start(session);},delay);
    timer.unref?.();
    timers.set(session,timer);
  }
  function forget(q) {
    fs.rmSync(q.file,{force:true});
    const group=queues.get(q.session);
    group.splice(group.indexOf(q),1);
    queueCount--;
    if(!group.length){queues.delete(q.session);catalogSent.delete(q.session);}
  }
  function deny(group,q) {
    const until=Date.now()+60000;
    for(const other of group) {
      other.deniedUntil=until;
      discard(other);
      if(other===q)mark(other);
      else {other.updated=Date.now();other.dirty=false;persist(other);}
    }
  }
  async function drain(session) {
    while(!stop.signal.aborted) {
      const now=Date.now(), group=queues.get(session);
      if(!group)return;
      if(!permitted(session)) {
        for(const q of [...group]){discard(q);forget(q);}
        return;
      }
      const deniedUntil=Math.max(...group.map(q=>q.deniedUntil));
      if(deniedUntil>now){schedule(session,deniedUntil-now);return;}
      // Each file is FIFO; only compare heads. Recovered data need not be copied
      // or merged on disk, and a session has at most one worker per instance.
      let q;
      for(const candidate of group) {
        if(candidate.items.length && (!q||candidate.items[0].created<q.items[0].created))q=candidate;
      }
      if(!q) {
        q=group.find(candidate=>candidate.dirty);
        if(!q)return;
        // One best-effort drain snapshot, not itself a durable or counted event.
        for(const changed of group.filter(candidate=>candidate.dirty)){
          changed.dirty=false;persist(changed);
        }
        const status=await post({session,cwd,stream,sequence:++sequence,
          status:"working",message:"Connector delivery health",telemetry:true,delivery:health(group)});
        if(stop.signal.aborted)return;
        if(status===401 || status===403) {
          deny(group,q);
          return;
        }
        continue;
      }
      const item=q.items[0];
      if(now-item.created>=DAY || item.attempts>RETRY_DELAYS.length) {
        remove(q);q.dropped++;mark(q);continue;
      }
      if(item.next>now){schedule(session,item.next-now);return;}
      const wasRetry=item.attempts>0;
      const next=item.next;
      item.attempts++;
      item.next=now+(RETRY_DELAYS[item.attempts-1]||60000);
      if(wasRetry)q.retried++;
      if(!persist(q)){
        item.attempts--;item.next=next;if(wasRetry)q.retried--;
        schedule(session,5000);return;
      }
      const catalog=models();
      const include=catalog.length&&!catalogSent.has(q.session);
      const status=await post({...item.body,...(include?{models:catalog}:{}),delivery:health(group)});
      if(stop.signal.aborted&&status!==200)return;
      if(status===200) {
        if(include)catalogSent.add(q.session);
        remove(q);mark(q);continue;
      }
      if(status===401 || status===403) {
        remove(q);q.rejected++;
        deny(group,q);return;
      }
      if(status!==0 && status!==408 && status!==425 && status!==429 && (status<500 || status===507)) {
        remove(q);q.rejected++;mark(q);continue;
      }
      if(item.attempts>RETRY_DELAYS.length){remove(q);q.dropped++;mark(q);continue;}
      schedule(session,Math.max(0,item.next-Date.now()));return;
    }
  }
  function start(session) {
    if(closed || timers.has(session))return;
    if(workers.has(session)){wake.add(session);return;}
    const job=Promise.resolve().then(()=>drain(session)).catch(()=>console.warn("Nightshift: delivery worker stopped."))
      .finally(()=>{
        workers.delete(session);
        if(wake.delete(session))start(session);
      });
    workers.set(session,job);
  }
  const queueFile=/^([a-f0-9]{40})(?:-[a-f0-9-]{36})?\.json$/;
  function makeRoom() {
    if(queueCount<MAX_SESSIONS)return true;
    const old=[...queues.values()].flat()
      .filter(q=>!q.items.length&&!q.dirty&&q.deniedUntil<=Date.now()&&!workers.has(q.session)&&!timers.has(q.session))
      .sort((a,b)=>a.updated-b.updated)[0];
    if(!old)return false;
    forget(old);
    return true;
  }
  function recover(from) {
    for(const file of fs.readdirSync(from)) {
      const key=queueFile.exec(file), source=path.join(from,file);
      if(!key){
        if(file.endsWith(".tmp")&&queueFile.test(file.slice(0,-4)))fs.rmSync(source,{force:true});
        continue;
      }
      let q;
      try {
        q=readJSON(source);
        const validItem=i=>i&&validCount(i.created)&&validCount(i.next)&&validCount(i.attempts)&&
          i.body?.session===q.session&&dirKey(i.body.cwd)===location&&validKey(i.body.stream)&&validCount(i.body.sequence)&&
          validCount(i.bytes)&&i.bytes<=MAX_EVENT&&i.bytes===Buffer.byteLength(JSON.stringify(i.body));
        if(!validKey(q.session)||hash(q.session)!==key[1]||!permitted(q.session)||!validCount(q.updated)||
            Date.now()-q.updated>=DAY || ![q.rejected,q.retried,q.dropped,q.deniedUntil].every(validCount) ||
            !Array.isArray(q.items)||q.items.length>MAX_PER_SESSION||!q.items.every(validItem))throw Error("Invalid spool");
      } catch(error) {
        if(error.code===undefined)fs.rmSync(source,{force:true});
        continue;
      }
      if(!q.items.length&&!q.dirty&&q.deniedUntil<=Date.now()){fs.rmSync(source,{force:true});continue;}
      const size=q.items.reduce((sum,i)=>sum+i.bytes,0);
      if(pending+q.items.length>MAX_PENDING||bytes+size>MAX_BYTES||!makeRoom())continue;
      // Competing instances may see the same orphan; only the atomic mover owns
      // it. The destination is already in this process's own recoverable shard.
      q.file=path.join(shard,`${key[1]}-${randomUUID()}.json`);
      try {fs.renameSync(source,q.file);} catch {continue;}
      syncDir(shard);syncDir(from);
      const group=queues.get(q.session)??[];
      group.push(q);
      queues.set(q.session,group);
      queueCount++;
      pending+=q.items.length;bytes+=size;
      start(q.session);
    }
  }
  function scan() {
    try {
      const entries=fs.readdirSync(directory,{withFileTypes:true});
      for(const entry of entries) {
        const match=/^(0|[1-9]\d*)-[a-z0-9-]{6,36}$/i.exec(entry.name);
        if(!entry.isDirectory()||!match||!ownerExited(Number(match[1])))continue;
        const from=path.join(directory,entry.name);
        try {recover(from);} catch {}
        try {fs.rmdirSync(from);} catch {}
      }
      // Upgrade a legacy spool. Respect an active legacy writer, and use its
      // lock format if the marker isn't already present. A stale marker is
      // left alone; competing upgraded readers atomically move each file.
      if(!entries.some(entry=>queueFile.test(entry.name)))return;
      const owner=path.join(directory,"owner");
      let acquired=false;
      try {
        fs.writeFileSync(owner,String(process.pid),{flag:"wx",mode:0o600});
        acquired=true;
      } catch(error) {
        if(error.code!=="EEXIST"||!ownerExited(Number(fs.readFileSync(owner,"utf8"))||-1))return;
      }
      try {recover(directory);} finally {if(acquired)fs.rmSync(owner,{force:true});}
    } catch {}
  }
  try {
    if(location){
      fs.mkdirSync(directory,{recursive:true,mode:0o700});
      if(!fs.lstatSync(directory).isDirectory())throw Error("Invalid spool directory");
      shard=fs.mkdtempSync(path.join(directory,`${process.pid}-`));
      scan();
      scanTimer=setInterval(scan,1000);
      scanTimer.unref?.();
    }
  } catch {console.warn("Nightshift: delivery spool unavailable.");}

  return {
    permitted,
    stream,
    send(session, body) {
      if(!shard||closed||!validKey(session)||!permitted(session))return false;
      let group=queues.get(session);
      if(group?.some(q=>q.deniedUntil>Date.now()))return false;
      let q=group?.[0];
      if(!q) {
        if(!makeRoom())return false;
        q={session,file:path.join(shard,`${hash(session)}.json`),items:[],rejected:0,retried:0,dropped:0,deniedUntil:0,updated:Date.now(),dirty:false};
        group=[q];queues.set(session,group);queueCount++;
      }
      body={...body,cwd,session,stream,sequence:++sequence};
      const size=Buffer.byteLength(JSON.stringify(body));
      if(size>MAX_EVENT||health(group).pending>=MAX_PER_SESSION||pending>=MAX_PENDING||bytes+size>MAX_BYTES) {
        q.dropped++;mark(q);start(session);return false;
      }
      q.items.push({body,created:Date.now(),next:0,attempts:0,bytes:size});
      q.updated=Date.now();
      if(!persist(q)){q.items.pop();q.dropped++;q.dirty=true;return false;}
      pending++;bytes+=size;
      start(session);
      return true;
    },
    async close() {
      if(closed)return;
      closed=true;
      clearInterval(scanTimer);
      for(const timer of timers.values())clearTimeout(timer);
      timers.clear();
      stop.abort();
      await Promise.allSettled([...workers.values()]);
      if(shard){
        try {fs.renameSync(shard,path.join(directory,`0-${stream}`));syncDir(directory);}
        catch {console.warn("Nightshift: delivery spool could not be released.");}
      }
    },
  };
}

function modelID(model) {
  const provider=model?.providerID, id=model?.id;
  return validKey(provider)&&typeof id==="string"&&/^[\w.:/-]+$/.test(id)&&
    provider.length+id.length<160 ? `${provider}/${id}` : undefined;
}
function editPath(cwd, value) {
  const safe=cleanPath(value);
  if(!safe)return "";
  const rel=path.relative(cwd,path.resolve(cwd,safe)).replace(/\\/g,"/");
  if(!rel||rel.length>255||rel===".."||rel.startsWith("../")||path.isAbsolute(rel)||
      /(?:^|\/)(?:\.env(?:[./]|$)|\.git\/|\.ssh\/)|secret|password|credential|private.?key|token/i.test(rel))return "";
  // Don't disclose targets reached through a symlink leaving the workspace.
  let parent=path.resolve(cwd,rel);
  while(!fs.existsSync(parent) && parent!==path.dirname(parent))parent=path.dirname(parent);
  const root=dirKey(cwd), resolved=dirKey(parent);
  return root && (root===resolved||resolved.startsWith(`${root}/`)) ? rel : "";
}
const editTools=new Set(["edit","write","patch","apply_patch","multiedit","multi_edit"]);
const shellTools=new Set(["bash","shell"]);
const toolName=value=>typeof value==="string"&&validKey(value) ? value.toLowerCase() : "";
const testRunner=/^(?:(?:npm|pnpm|yarn|cargo|go|bun|dotnet) +(?:run +)?test\b|python[23]? +-m +(?:pytest|unittest)\b|pytest\b|node +--test\b|(?:npx +)?(?:vitest|jest|playwright test)\b)/i;
const sessionOf=e=>e?.data?.sessionID??e?.sessionID??e?.sessionId??e?.properties?.sessionID;
const callOf=e=>e?.callID??e?.callId??e?.id;
const failedTool=e=>["error","failed"].includes(e?.status);
function exactAttempt(tool,args) {
  try {
    const encoded=JSON.stringify([tool,args],(_,value)=>
      value && typeof value==="object" && !Array.isArray(value) ?
        Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]])):value);
    if(encoded.length<=500000)return hash(encoded);
  } catch {}
}
function exitCode(e) {
  return e?.exitCode??e?.metadata?.exit??e?.result?.metadata?.exitCode??e?.result?.metadata?.exit;
}
function testResult(prior,event) {
  const code=exitCode(event), isolated=prior.isolated;
  const {cases,ran,empty,failed,truncated}=isolated&&!prior.discovery?report(event):{cases:[]};
  const failure=failed||cases.some(c=>c.status==="failed"||c.assertions?.some(a=>a.status==="failed"));
  const missing=empty&&!ran;
  const emptyExit=missing&&(code===0||code===5&&/pytest/i.test(prior.check.name)||
    code===1&&/npm|pnpm|yarn|bun|jest|vitest|playwright/i.test(prior.check.name));
  let state="unknown";
  let evidence=!isolated?"Compound or unverified shell command.":Number.isInteger(code)?`Runner exit status ${code}`:"No exit status reported.";
  if(isolated) {
    if(failedTool(event)||failure)state="failed";
    else if(prior.discovery&&code===0){state="not run";evidence="Build or discovery only; tests were not executed.";}
    else if(emptyExit) {state="not run";evidence+="; zero tests executed (empty, filtered, or skipped).";}
    else if(Number.isInteger(code)&&code!==0)state="failed";
    else if(code===0&&ran)state="passed";
    else if(code===0)evidence+="; no positive evidence that tests executed.";
  }
  const check={...prior.check,state,duration:Date.now()-prior.start,evidence,cases:[]};
  let budget=320000;
  for(const item of cases){
    budget-=Buffer.byteLength(JSON.stringify(item))+1;
    if(budget<0 || check.cases.length>=1000){check.truncated=true;break;}
    check.cases.push(item);
  }
  if(check.truncated||truncated||cases.some(c=>c.truncated)){
    check.truncated=true;
    check.evidence+=" Partial case or assertion list.";
    if(check.state==="passed"||check.state==="not run")check.state="unknown";
  }
  return check;
}

export default {
  id:"nightshift",
  async setup(ctx) {
    const cwd=cleanPath(ctx?.location?.directory||ctx?.directory||ctx?.worktree||process.cwd());
    const port=Number(ctx?.options?.port??process.env.NIGHTSHIFT_PORT??5174);
    if(!Number.isInteger(port)||port<1||port>65535)throw Error("Invalid Nightshift port");
    const stop=new AbortController(), tests=new Map(), steps=new Map(), seen=new Map(), parents=new Map(), repeats=new Map();
    const calls=new Map(), failures=new Map(), failedAttempts=new Map(), actors=new Map();
    let catalog=[];
    const out=deliverySpool(cwd,port,stop,()=>catalog);
    if(ctx?.model?.list)void Promise.resolve().then(()=>ctx.model.list()).then(result=>{
      const models=Array.isArray(result)?result:result?.data??result?.models;
      if(Array.isArray(models))catalog=[...new Set(models.map(modelID).filter(Boolean))].slice(0,600);
    }).catch(()=>console.warn("Nightshift: model list unavailable."));
    const location=dirKey(cwd), workspace=ctx?.location?.workspaceID;
    const inLocation=e=>{
      const ref=e?.location??e?.data?.location;
      return !ref?.directory||dirKey(ref.directory)===location&&ref.workspaceID===workspace;
    };
    async function parentOf(session) {
      if(parents.has(session))return parents.get(session);
      if(!ctx?.session?.get)return null;
      try {
        const result=await ctx.session.get({sessionID:session});
        const info=result?.data??result;
        if(info?.id!==session)return undefined;
        const parent=validKey(info.parentID)?info.parentID:null;
        boundedSet(parents,session,parent,1024);
        return parent;
      } catch {return undefined;}
    }
    async function destination(session) {
      const visited=new Set();
      let target;
      while(validKey(session)&&!visited.has(session)&&visited.size<12) {
        visited.add(session);
        const parent=await parentOf(session);
        if(parent===undefined)return undefined;
        if(out.permitted(session))target=session;
        session=parent;
      }
      return session===null?target:undefined;
    }
    const send=(session,status,message,tool="",extra={})=>out.send(session,{status,message,tool,...extra});
    const actor=(session,event)=>({actorSession:session,
      agent:validKey(event?.agent)?event.agent:actors.get(session)});
    async function signalFailure(event,key,tool,exit,entry=calls.get(key)) {
      if(failures.has(key))return;
      boundedSet(failures,key,true);
      const source=sessionOf(event), session=await destination(source), attempt=entry?.attempt;
      if(session&&send(session,"working","A tool reported an error",tool,{telemetry:true,toolFailure:true,
        ...actor(source,event),attempt,...(Number.isInteger(exit)?{exitCode:exit}:{})})&&attempt){
        boundedSet(failedAttempts,`${session}:${source}:${attempt}`,true);
      }
    }
    try {
      if(ctx?.tool?.hook) {
        await ctx.tool.hook("execute.before",async event=>{
          const session=sessionOf(event);
          if(!validKey(session)||!inLocation(event))return;
          const target=await destination(session);
          if(!target)return;
          const tool=toolName(event.tool), args=event.input??event.args??{};
          const patch=typeof args==="string"?args:args.patchText??args.patch??"";
          const rawPaths=[args.filePath??args.path??args.file];
          if(typeof patch==="string"&&(tool==="patch"||tool==="apply_patch")) {
            for(const match of patch.slice(0,500000).matchAll(/^\*\*\* (?:(?:Add|Update|Delete) File|Move to): (.+)$/gm)){
              rawPaths.push(match[1].trim());
              if(rawPaths.length>=40)break;
            }
          }
          const paths=[...new Set(rawPaths.map(value=>editPath(cwd,value)).filter(Boolean))].slice(0,20);
          const fileName=paths[0]?.split("/").pop();
          const cmd=args.command??args.cmd;
          const command=typeof cmd==="string"&&cmd.length<=32768?cmd.trim():"";
          const runner=shellTools.has(tool)?command.match(testRunner)?.[0]:undefined;
          let label=Object.hasOwn(LABELS,tool)?LABELS[tool]:(tool?`Using ${tool}`:"Working");
          const extra={};
          if(fileName&&(tool==="read"||editTools.has(tool)))label=`${tool==="read"?"Reading":"Editing"} ${fileName}`;
          if(runner)label=`Running: ${runner}`;
          if(editTools.has(tool)&&paths.length){
            extra.file=paths[0];
            if(tool==="patch"||tool==="apply_patch")extra.patchFiles=paths.map(p=>p.split("/").pop());
          }
          if(["task","subagent","invoke_subagent"].includes(tool)){
            const agent=args.agent??args.Role??args.role??args.subagent_type;
            extra.role=validKey(agent)?agent:"Club member";
          }
          const call=callOf(event), key=`${session}:${call}`;
          const isolated=/^(?:[\w .:/\\=@,+-]|"[\w .:/\\=@,+*?^$-]*"|'[\w .:/\\=@,+*?^$-]*')+$/.test(command);
          if(runner&&target===session){
            const discovery=/(?:^|\s)(?:--no-run|--list(?:-tests)?|--listTests|--collect-only|--co|--dry-run|-list)(?:\s|=|$)/i.test(command);
            const targetHash=createHash("sha256").update(command).digest("hex");
            const check={name:runner,suite:runner,command:runner,target:targetHash,run:randomUUID(),state:"running"};
            if(validKey(call)&&tests.size<512)tests.set(key,{check,start:Date.now(),isolated,session,discovery});
            else Object.assign(check,{state:"unknown",evidence:"Missing or unavailable call identity."});
            extra.check=check;
          }
          // Repeat the same tool/target within a turn; keep the fingerprint in memory only.
          const filter=args.pattern??args.query;
          const fingerprint=hash(JSON.stringify([tool,command,paths,typeof filter==="string"?filter.slice(0,2048):null]));
          if(validKey(call))boundedSet(calls,key,{paths:editTools.has(tool)?paths:[],tool,
            attempt:event.input!==undefined||event.args!==undefined?exactAttempt(tool,args):undefined});
          const prev=repeats.get(session);
          const count=prev?.fingerprint===fingerprint?prev.count+1:1;
          boundedSet(repeats,session,{fingerprint,count});
          if(count>1)Object.assign(extra,actor(session,event),{toolRepeat:count});
          if(target===session)send(session,tool==="question"?"blocked":"working",label,tool,extra);
          else if(count>1)send(target,"working","Tool repeated",tool,{telemetry:true,...actor(session,event),toolRepeat:count});
        });
        await ctx.tool.hook("execute.after",async event=>{
          const session=sessionOf(event), call=callOf(event), key=`${session}:${call}`;
          if(!validKey(session)||!inLocation(event))return;
          const prior=tests.get(key), entry=calls.get(key), tool=toolName(event.tool);
          tests.delete(key);calls.delete(key);
          const check=prior?testResult(prior,event):undefined;
          if(check)send(session,"working","Test run returned","",{check});
          const code=shellTools.has(tool)?exitCode(event):undefined;
          if(failedTool(event)||Number.isInteger(code)&&code!==0&&check?.state!=="not run") {
            await signalFailure(event,key,tool,code,entry);
          }
          else if(entry&&event.status==="completed"){
            const provenSuccess=!shellTools.has(tool)||code===0;
            if(!entry.paths.length&&(!provenSuccess||!entry.attempt))return;
            const target=await destination(session);
            if(!target)return;
            const fields=actor(session,event);
            if(entry.paths.length)send(target,"working","Files edited",tool,{telemetry:true,...fields,editPaths:entry.paths});
            const attempt=entry.attempt, attemptKey=`${target}:${session}:${attempt}`;
            if(provenSuccess&&attempt&&failedAttempts.has(attemptKey)&&
              send(target,"working","Tool retry succeeded",tool,{telemetry:true,...fields,toolRecovered:true,attempt})){
              failedAttempts.delete(attemptKey);
              repeats.delete(session);
            }
          }
        });
      }
      if(ctx?.event?.subscribe)void (async()=>{
        for await(const e of ctx.event.subscribe({signal:stop.signal,types:[
          "session.created","session.deleted","session.step.started","session.step.ended","session.step.failed","session.tool.failed",
          "session.execution.started","session.execution.succeeded","session.execution.interrupted","session.execution.failed",
        ]})) {
          const session=sessionOf(e), data=e.data??e;
          if(stop.signal.aborted||!inLocation(e)||!validKey(session))continue;
          if(e.type==="session.created"){
            boundedSet(parents,session,validKey(data.parentID)?data.parentID:null,1024);continue;
          }
          if(e.type==="session.deleted"){parents.delete(session);repeats.delete(session);continue;}
          if(e.type==="session.tool.failed"){
            const call=data.id, key=`${session}:${call}`;
            if(validKey(call))await signalFailure(e,key,calls.get(key)?.tool||"");
            continue;
          }
          if(e.type.startsWith("session.step.")) {
            if(!validKey(data.assistantMessageID))continue;
            const key=`${session}:${data.assistantMessageID}`;
            if(e.type==="session.step.started"){
              const agent=validKey(data.agent)?data.agent:undefined, model=modelID(data.model);
              if(agent)boundedSet(actors,session,agent);
              const variant=validKey(data.model?.variant)?data.model.variant:undefined;
              const runtime={agent,model,variant}
              boundedSet(steps,key,runtime);
              // Desk evidence is useful immediately, even if a provider never
              // reports tokens or this step is interrupted.
              if(agent&&model){
                const target=await destination(session);
                if(target)send(target,"working","Model observed","",{telemetry:true,...actor(session),runtime});
              }
              continue;
            }
            // OpenCode v2 step completion tokens are per-step. session.usage.updated is
            // cumulative and cannot safely be assigned to a selected model or subtracted here.
            const {input,output}=data.tokens??{};
            const identity=validKey(e.id)?e.id:validCount(e.durable?.seq)?String(e.durable.seq):null;
            if(!identity||!validCount(input)||!validCount(output))continue;
            const run=`step-${hash(`${key}:${identity}`)}`;
            if(seen.has(run))continue;
            const target=await destination(session);
            if(!target)continue;
            const runtime={...steps.get(key),input,output,run};
            const editPaths=Array.isArray(data.files)?[...new Set(data.files.slice(0,40)
              .map(value=>editPath(cwd,value)).filter(Boolean))].slice(0,20):[];
            if(send(target,"working","Model usage","",{telemetry:true,actorSession:session,agent:runtime.agent,
              runtime,...(editPaths.length?{editPaths}:{})})){
              boundedSet(seen,run,true,2048);
            }
            continue;
          }
          if(e.type==="session.execution.started")repeats.delete(session);
          if(!out.permitted(session)||(await parentOf(session))!==null)continue;
          if(e.type==="session.execution.started"){
            send(session,"working","New turn started");continue;
          }
          for(const [id,prior] of tests){
            if(prior.session!==session)continue;
            tests.delete(id);
            send(session,"working","No test result","",{check:{...prior.check,state:"unknown",evidence:"Turn ended before a result arrived."}});
          }
          if(e.type==="session.execution.failed"){
            const reason=[data.error?.code,data.error?.name,data.error?.message,data.error?.data?.statusCode,data.message,
              typeof data.error==="string"?data.error:""].join(" ");
            if(/usage[_ -]?limit|rate[_ -]?limit|quota|too many requests|\b429\b/i.test(reason))send(session,"limited","Usage limit reached");
            else if(/disconnect|connection (lost|reset)|offline|ECONNRESET/i.test(reason))send(session,"disconnected","Connection lost");
            else send(session,"failed","Turn failed");
          } else if(e.type==="session.execution.succeeded")send(session,"done","Turn finished");
          else if(e.type==="session.execution.interrupted")send(session,"interrupted","Turn interrupted");
        }
      })().catch(()=>{if(!stop.signal.aborted)console.warn("Nightshift event subscription stopped; reload the plugin.");});
    } catch(error) {await out.close();throw error;}
    return ()=>out.close();
  },
};
