import { Plugin } from "@opencode/plugin"

export default Plugin.define({
  id: "nightshift",
  async setup(ctx) {
    const dir = (ctx as { directory?: string; worktree?: string }).directory
      || (ctx as { worktree?: string }).worktree
      || (typeof process !== "undefined" ? process.cwd() : "")
    const send = (status:string,message:string) => {
      void fetch("http://127.0.0.1:5174/api/harness/opencode", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({status,message,cwd:dir}),
        signal: AbortSignal.timeout(800)
      }).catch(()=>{})
    }
    await ctx.tool.hook("execute.before", event => {
      const label = ({read:"Reading a file",patch:"Editing files",edit:"Editing files",write:"Writing a file",shell:"Running a command",bash:"Running a command",glob:"Finding files",grep:"Searching code",webfetch:"Reading a web page",websearch:"Searching online",question:"Waiting for input"} as Record<string,string>)[event.tool]
      send(event.tool==="question"?"blocked":"working",typeof label==="string"?label:"Using a tool")
    })
    await ctx.tool.hook("execute.after", event => {
      if(event.status==="error")send("blocked","A tool reported an error")
      else send("working","Tool call returned")
    })
    const stop=new AbortController()
    void (async()=>{
      for await(const e of ctx.event.subscribe({signal:stop.signal,types:["session.execution.started","session.execution.succeeded","session.execution.interrupted","session.execution.failed"]})){
        if(e.type==="session.execution.started")send("working","New turn started")
        else if(e.type==="session.execution.failed")send("blocked","Turn failed")
        else send("idle",e.type==="session.execution.interrupted"?"Turn interrupted":"Turn finished")
      }
    })().catch(()=>{})
    return ()=>stop.abort()
  }
})
