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
        const label = LABELS[tool] || (tool ? `Using ${tool}` : "Working");
        send(tool === "question" ? "blocked" : "working", label, tool);
      });
      await ctx.tool.hook("execute.after", (event) => {
        const tool = String(event?.tool || "").toLowerCase();
        if (event?.status === "error") {
          send("blocked", "A tool reported an error", tool);
        } else {
          send(
            "working",
            LABELS[tool] ? `Finished ${LABELS[tool].toLowerCase()}` : "Tool call returned",
            tool
          );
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
