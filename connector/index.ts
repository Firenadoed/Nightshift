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

export default {
  id: "nightshift",
  async setup(ctx) {
    const cwd =
      ctx?.directory ||
      ctx?.worktree ||
      (typeof process !== "undefined" && typeof process.cwd === "function"
        ? process.cwd()
        : "");

    const tests = new Map();
    const send = (status, message, tool, event, role = "", extra = {}) => {
      const session = event?.sessionID || event?.sessionId || event?.properties?.sessionID;
      const goal = event?.type === "session.execution.started" && typeof event?.title === "string"
        ? event.title.slice(0, 180) : undefined;
      void fetch("http://127.0.0.1:5174/api/harness/opencode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, message, cwd, tool, session, goal, role, parent:event?.parentID, ...extra }),
        signal: AbortSignal.timeout(800),
      }).catch(() => {});
    };

    if (ctx?.tool?.hook) {
      await ctx.tool.hook("execute.before", (event) => {
        const tool = String(event?.tool || "").toLowerCase();
        const args = event?.args || event?.input || {};
        const rawPath = args.filePath || args.path || args.file || "";
        const fileName = rawPath ? String(rawPath).replace(/\\/g, "/").split("/").pop() : "";
        const rawCmd = args.command || args.cmd || "";
        const cmdShort = rawCmd ? String(rawCmd).trim().split(/\r?\n/)[0].slice(0, 44) : "";
        let label = LABELS[tool] || (tool ? `Using ${tool}` : "Working");
        if (tool.includes("libresprite") || tool.includes("sprite")) {
          label = `Drawing sprite (${tool.replace(/^libresprite[_:-]?/i, "") || "libresprite"})`;
        } else if (fileName && (tool === "read" || tool === "edit" || tool === "write" || tool === "patch")) {
          label = `${tool === "read" ? "Reading" : "Editing"} ${fileName}`;
        } else if (cmdShort && (tool === "bash" || tool === "shell")) {
          label = `Running: ${cmdShort}`;
        }
        const role = ["task", "subagent", "invoke_subagent"].includes(tool)
          ? args.Role || args.role || args.subagent_type || "Club member" : "";
        const extra = {};
        if (rawPath && ["edit","write","patch"].includes(tool)) extra.file = String(rawPath);
        if (/^(?:(?:npm|pnpm|yarn|cargo|go|bun|dotnet)\s+(?:run\s+)?test\b|(?:python\s+-m\s+)?pytest\b|(?:npx\s+)?(?:vitest|jest|playwright test)\b)/i.test(cmdShort)) {
          const check = { name:cmdShort, command:String(rawCmd).slice(0,180), state:"running" };
          const id = event.callID || event.callId;
          if (id) tests.set(id,{check,start:Date.now()});
          extra.check = check;
        }
        send(tool === "question" ? "blocked" : "working", label, tool, event, role, extra);
      });
      await ctx.tool.hook("execute.after", (event) => {
        const id = event?.callID || event?.callId;
        const prior = tests.get(id);
        if (prior) {
          tests.delete(id);
          const code = event?.exitCode ?? event?.metadata?.exit;
          const state = event?.status === "error" ? "failed" : typeof code === "number" ? (code === 0 ? "passed" : "failed") : "unknown";
          send("working","Test run returned","",event,"",{check:{...prior.check,state,duration:Date.now()-prior.start,evidence:typeof code === "number"?`Exit status ${code}`:"No exit status reported."}});
        }
        if (event?.status === "error") {
          const tool = String(event?.tool || "").toLowerCase();
          send("blocked", "A tool reported an error", tool, event);
        }
      });
    }

    const stop = new AbortController();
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
          if (e.type === "session.execution.started") send("working", "New turn started", "", e);
          else if (e.type === "session.execution.failed") send("blocked", "Turn failed", "", e);
          else if (e.type === "session.execution.succeeded") send("done", "Turn finished", "", e);
          else send("idle", "Turn interrupted", "", e);
        }
      })().catch(() => {});
    }

    return () => stop.abort();
  },
};
