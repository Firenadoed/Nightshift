// Nightshift OpenCode plugin — single default export, zero external imports.
export default async function ({ directory, worktree } = {}) {
  const cwd =
    directory ||
    worktree ||
    (typeof process !== "undefined" && typeof process.cwd === "function"
      ? process.cwd()
      : "");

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

  const send = (status, message, tool = "") => {
    void fetch("http://127.0.0.1:5174/api/harness/opencode", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, message, cwd, tool }),
      signal: AbortSignal.timeout(800),
    }).catch(() => {});
  };

  return {
    "tool.execute.before": async (input) => {
      const tool = String(input?.tool || "").toLowerCase();
      const label = LABELS[tool] || (tool ? `Using ${tool}` : "Working");
      send(tool === "question" ? "blocked" : "working", label, tool);
    },
    "tool.execute.after": async (input) => {
      const tool = String(input?.tool || "").toLowerCase();
      if (input?.status === "error") {
        send("blocked", "A tool reported an error", tool);
      } else {
        send("working", LABELS[tool] ? `Finished ${LABELS[tool].toLowerCase()}` : "Tool call returned", tool);
      }
    },
    event: async ({ event } = {}) => {
      const type = String(event?.type || "");
      if (type === "session.status") {
        const st = event?.properties?.status?.type;
        if (st === "busy") send("working", "Working on turn");
        else if (st === "idle") send("done", "Turn finished");
      } else if (type === "session.idle") {
        send("done", "Turn finished");
      } else if (type === "session.error") {
        send("blocked", "Session reported an error");
      } else if (type === "permission.asked") {
        send("blocked", "Waiting for permission");
      } else if (type === "session.execution.started") {
        send("working", "New turn started");
      } else if (type === "session.execution.succeeded") {
        send("done", "Turn finished");
      } else if (type === "session.execution.failed") {
        send("blocked", "Turn failed");
      } else if (type === "session.execution.interrupted") {
        send("idle", "Turn interrupted");
      }
    },
  };
}
