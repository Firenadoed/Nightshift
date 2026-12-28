// Nightshift OpenCode v2 plugin — plain default definition with id + setup(ctx), zero external imports.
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
  const text=String(value).replace(/\x1b\[[0-9;]*m/g,"").split(/\r?\n/)[0].trim();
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
function reportedCases(event) {
  const result=event.result, meta=result?.metadata??event.metadata;
  const supplied=meta?.cases??meta?.tests??result?.cases;
  if(Array.isArray(supplied))return supplied.slice(0,1001).filter(Boolean).map(t=>resultItem(t)).filter(t=>t.name);
  const raw=result?.output??result?.content??meta?.output??event.output;
  const text=Array.isArray(raw)?raw.map(c=>c?.text??"").join("\n"):typeof raw==="string"?raw:"";
  const output=text.slice(0,500000).replace(/\x1b\[[0-9;]*m/g,"");
  const cases=[];
  cases.truncated=text.length>500000;
  let tap;
  for(const line of output.split(/\r?\n/)){
    if(cases.length>=1001)break;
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
  return cases;
}

export default {
  id: "nightshift",
  async setup(ctx) {
    const cwd =
      ctx?.location?.directory ||
      ctx?.directory ||
      ctx?.worktree ||
      (typeof process !== "undefined" && typeof process.cwd === "function"
        ? process.cwd()
        : "");

    const tests = new Map(), queues = new Map();
    const stop = new AbortController();
    const stream = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    let sequence = 0, pending = 0;
    const port = Number(ctx?.options?.port ?? globalThis.process?.env?.NIGHTSHIFT_PORT ?? 5174);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error("Invalid Nightshift port");
    const api = `http://127.0.0.1:${port}/api`;
    let catalog=[],catalogSent=new Set();
    if(ctx?.model?.list)void Promise.resolve().then(()=>ctx.model.list()).then(result=>{
      const models=Array.isArray(result)?result:result?.models;
      if(Array.isArray(models))catalog=models.filter(m=>m?.providerID&&m?.id).map(m=>`${m.providerID}/${m.id}`).slice(0,600);
    }).catch(()=>console.warn("Nightshift: model list unavailable"));
    const sessionOf = e => e?.sessionID || e?.sessionId || e?.properties?.sessionID;
    const callOf = e => e?.callID ?? e?.callId ?? e?.id;
    const deliver = async (body,session) => {
      const include=catalog.length&&!catalogSent.has(session);
      if(include)body=JSON.stringify({...JSON.parse(body),models:catalog});
      for (let attempt=0; attempt<3 && !stop.signal.aborted; attempt++) {
        try {
          const response = await fetch(`${api}/harness/opencode`, {
            method:"POST", headers:{"Content-Type":"application/json"}, body,
            signal:AbortSignal.any([stop.signal,AbortSignal.timeout(4000)]),
          });
          if (response.ok) {if(include)catalogSent.add(session);return;}
          if (response.status===403) return;
          if (response.status<500 || response.status===507) {
            console.warn("Nightshift rejected event:",response.status);
            return;
          }
        } catch { if(stop.signal.aborted)return; }
        if(attempt<2)await new Promise(resolve=>setTimeout(resolve,250*(attempt+1)));
      }
      if(!stop.signal.aborted)console.warn("Nightshift: no acknowledgement after 3 attempts");
    };
    const send = (status, message, tool, event, role = "", extra = {}) => {
      const session = sessionOf(event);
      if (!session || stop.signal.aborted) return;
      if (pending>=512) {console.warn("Nightshift delivery queue full");return;}
      const goal = event?.type === "session.execution.started" && typeof event?.title === "string"
        ? event.title.slice(0, 180) : undefined;
      const body=JSON.stringify({status,message,cwd:event?.directory||event?.location?.directory||cwd,
        tool,session,goal,role,parent:event?.parentID,stream,sequence:++sequence,...extra});
      pending++;
      const next=(queues.get(session)||Promise.resolve()).then(()=>deliver(body,session))
        .catch(()=>console.warn("Nightshift delivery failed"))
        .finally(()=>{pending--;if(queues.get(session)===next)queues.delete(session)});
      queues.set(session,next);
    };

    if (ctx?.tool?.hook) {
      await ctx.tool.hook("execute.before", (event) => {
        const tool = String(event?.tool || "").toLowerCase();
        const args = event?.args || event?.input || {};
        const patch = typeof args === "string" ? args : args.patchText || args.patch || "";
        const paths = ["patch","apply_patch"].includes(tool)
          ? [...String(patch).matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$/gm)]
              .map(m=>m[1].trim().split(/[\\/]/).pop()).filter(Boolean).slice(0,20)
          : [];
        const rawPath = args.filePath || args.path || args.file || paths[0] || "";
        const fileName = rawPath ? String(rawPath).replace(/\\/g, "/").split("/").pop() : "";
        const rawCmd = args.command || args.cmd || "";
        const command=String(rawCmd).trim();
        const cmdShort=command.match(/^[\w.-]{1,40}(?: (?:run )?test\b)?/)?.[0]||"";
        let label = LABELS[tool] || (tool ? `Using ${tool}` : "Working");
        if (tool.includes("libresprite") || tool.includes("sprite")) {
          label = `Drawing sprite (${tool.replace(/^libresprite[_:-]?/i, "") || "libresprite"})`;
        } else if (fileName && (tool === "read" || tool === "edit" || tool === "write" || tool === "patch" || tool === "apply_patch")) {
          label = `${tool === "read" ? "Reading" : "Editing"} ${fileName}`;
        } else if (cmdShort && (tool === "bash" || tool === "shell")) {
          label = `Running: ${cmdShort}`;
        }
        const role = ["task", "subagent", "invoke_subagent"].includes(tool)
          ? args.agent || args.Role || args.role || args.subagent_type || "Club member" : "";
        const extra = {};
        if(paths.length)extra.patchFiles=paths;
        if (rawPath && ["edit","write","patch"].includes(tool)) extra.file = String(rawPath);
        const runner=command.match(/^(?:(?:npm|pnpm|yarn|cargo|go|bun|dotnet) +(?:run +)?test\b|python[23]? +-m +(?:pytest|unittest)\b|pytest\b|(?:npx +)?(?:vitest|jest|playwright test)\b)/i)?.[0];
        if (runner && ["shell","bash"].includes(tool)) {
          const id=callOf(event), session=sessionOf(event);
          const run=`${stream}-${sequence+1}`;
          const isolated=/^[\w .:/\\=@,+-]+$/.test(command);
          const discovery=/(?:^|\s)(?:--no-run|--list(?:-tests)?|--listTests|--collect-only|--co|--dry-run|-list)(?:\s|=|$)/i.test(command);
          const check={name:runner,suite:runner,command:runner,run,state:"running"};
          if (id!=null && session && tests.size<512) tests.set(`${session}:${id}`,{check,start:Date.now(),isolated,session,discovery});
          else Object.assign(check,{state:"unknown",evidence:"Missing or unavailable call identity."});
          extra.check = check;
        }
        send(tool === "question" ? "blocked" : "working", label, tool, event, role, extra);
      });
      await ctx.tool.hook("execute.after", (event) => {
        const id = `${sessionOf(event)}:${callOf(event)}`;
        const prior = tests.get(id);
        if (prior) {
          tests.delete(id);
          const code = event?.exitCode ?? event?.metadata?.exit ?? event?.result?.metadata?.exitCode ?? event?.result?.metadata?.exit;
          const state = !prior.isolated ? "unknown" : ["error","failed"].includes(event?.status) ? "failed" :
            Number.isInteger(code) ? (code===0?"passed":"failed") : "unknown";
          const evidence=!prior.isolated?"Compound or unverified shell command.":Number.isInteger(code)?`Runner exit status ${code}`:"No exit status reported.";
          const cases=prior.isolated&&!prior.discovery?reportedCases(event):[];
          const check={...prior.check,state,duration:Date.now()-prior.start,evidence,cases:[]};
          if(prior.discovery && state==="passed"){
            check.state="not run";
            check.evidence="Build or discovery only; tests were not executed.";
          }
          let budget=320000;
          for(const item of cases){
            budget-=new TextEncoder().encode(JSON.stringify(item)).length+1;
            if(budget<0 || check.cases.length>=1000){
              check.truncated=true;
              break;
            }
            check.cases.push(item);
          }
          if(check.truncated||cases.truncated||cases.some(c=>c.truncated)){
            check.truncated=true;
            check.evidence+=" Partial case or assertion list.";
            if(check.state==="passed")check.state="unknown";
          }
          if(cases.some(c=>c.status==="failed"||c.assertions?.some(a=>a.status==="failed")))check.state="failed";
          send("working","Test run returned","",event,"",{check});
        }
        if (["error","failed"].includes(event?.status)) {
          const tool = String(event?.tool || "").toLowerCase();
          send("blocked", "A tool reported an error", tool, event);
        }
      });
    }

    if (ctx?.event?.subscribe) {
      void (async () => {
        for await (const e of ctx.event.subscribe({
          signal: stop.signal,
          types: [
            "session.execution.started",
            "session.execution.succeeded",
            "session.execution.interrupted",
            "session.execution.failed",
          ],
        })) {
          if (e.type!=="session.execution.started") for (const [id,prior] of tests) {
            if(prior.session!==sessionOf(e))continue;
            tests.delete(id);
            send("working","No test result","",e,"",{check:{...prior.check,state:"unknown",evidence:"Turn ended before a result arrived."}});
          }
          if (e.type === "session.execution.started") send("working", "New turn started", "", e);
          else if (e.type === "session.execution.failed") {
            const reason=[e.error?.code,e.error?.name,e.error?.message,e.error?.data?.message,e.error?.data?.statusCode,e.message,typeof e.error==="string"?e.error:""].join(" ");
            if(/usage[_ -]?limit|rate[_ -]?limit|quota|too many requests|\b429\b/i.test(reason))send("limited","Usage limit reached","",e);
            else if(/disconnect|connection (lost|reset)|offline|ECONNRESET/i.test(reason))send("disconnected","Connection lost","",e);
            else send("failed","Turn failed","",e);
          }
          else if (e.type === "session.execution.succeeded") send("done", "Turn finished", "", e);
          else send("interrupted", "Turn interrupted", "", e);
        }
      })().catch(() => {if(!stop.signal.aborted)console.warn("Nightshift event subscription stopped; reload the plugin.")});
    }

    return async () => {
      if(queues.size)await Promise.race([Promise.allSettled([...queues.values()]),new Promise(resolve=>setTimeout(resolve,1500))]);
      stop.abort();
    };
  },
};
