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

    const send = (status, message, tool = "") => {
      void fetch("http://127.0.0.1:5174/api/harness/opencode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, message, cwd, tool }),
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
        send(tool === "question" ? "blocked" : "working", label, tool);
      });
      await ctx.tool.hook("execute.after", (event) => {
        if (event?.status === "error") {
          const tool = String(event?.tool || "").toLowerCase();
          send("blocked", "A tool reported an error", tool);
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
          if (e.type === "session.execution.started") send("working", "New turn started");
          else if (e.type === "session.execution.failed") send("blocked", "Turn failed");
          else if (e.type === "session.execution.succeeded") send("done", "Turn finished");
          else send("idle", "Turn interrupted");
        }
      })().catch(() => {});
    }

    return () => stop.abort();
  },
};
