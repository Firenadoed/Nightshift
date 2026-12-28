const assert = require('node:assert/strict')
const {summarize,dailyActivity} = require('../public/insights.js')
const runtime = {run:'m1',agent:'nightshift-qa',model:'provider/model',input:101,output:30}
const check = {type:'check',name:'suite',status:'failed',order:'o1',time:10}
const edit = {type:'signal',tool:'edit',file:'src/users.rs',status:'working',time:15}
const finding = {kind:'step',type:'post',status:'done',time:11,agent:'rrl',message:'Finding: study samples support intervention'}
const room = {events:[
  {type:'telemetry',runtime,time:2},{type:'telemetry',runtime,time:3},
  {...check,run:'r1'},{...check,run:'r2'},
  {...check,run:'r3',status:'passed',time:12},
  finding,{...finding,agent:'verify',message:'Finding: study samples do not support intervention'},
  {...edit,session:'a'}, {...edit,session:'b'},
  {type:'signal',session:'c',status:'blocked',message:'Waiting for input',time:20},
  {type:'signal',session:'c',status:'done',time:120},
  {type:'post',kind:'complete',time:150,order:'o1',files:['abc.rs','abc.rs']}
],orders:[{body:'Review estimates', status:'blocked'}], decisions:'Decision: study samples support intervention'}
const s=summarize(room,5,160)
assert.equal(s.costs.length,1)
assert.equal(s.costs[0].input,101)
assert.equal(s.failed,2)
assert.equal(s.recovered,1)
assert.equal(summarize({events:[{...check,run:'a',target:'parser'},
  {...check,run:'b',target:'serializer',status:'passed'}]},0,160).recovered,0)
assert.equal(s.waiting,100)
assert.equal(s.changed,1)
assert.equal(s.completed,1)
assert.match(s.next,/Review estimates/)
assert.ok(s.alerts.some(a=>a.includes('overlapping')))
assert.ok(s.alerts.some(a=>a.includes('Compare findings')))
assert.ok(s.alerts.some(a=>a.includes('Decision may be outdated')))
assert.ok(!s.alerts.some(a=>a.includes('failed')))
assert.equal(summarize(room,155,160).completed,0)
assert.ok(!summarize(room,155,200000).alerts.some(a=>a.includes('overlapping')))
const tools=[
  ...['dev','review'].map(agent=>({type:'telemetry',session:'parent',actor_session:agent,time:120,agent,edits:['src/lib.rs']})),
  ...['fix','other','fix','fix'].map(attempt=>({type:'telemetry',session:'parent',time:130,agent:'dev',tool:'shell',error:true,attempt}))
]
const summary=summarize({events:tools},1,150)
assert.equal(summary.changed,1)
assert.ok(summary.alerts.some(a=>a.includes('dev and review')))
assert.ok(summary.alerts.some(a=>a.includes('3 unresolved errors')))
const oneEditor={type:'signal',harness:'OpenCode',session:'parent',cwd:'E:\\App',tool:'edit',status:'working',file:'src/App.js',time:20}
const sameEditor={type:'telemetry',session:'parent',cwd:'E:/app',agent:'build',edits:['E:\\APP\\src\\App.js'],time:30}
const boardFile={type:'post',cwd:'E:/App',files:['App.js'],time:25}
const oneFile=summarize({events:[oneEditor,boardFile,sameEditor]},0,40)
assert.equal(oneFile.changed,1)
assert.deepEqual(oneFile.alerts,[])
const separate={...sameEditor,actor_session:'child-a',agent:'nightshift-dev'}
const other={...sameEditor,actor_session:'child-b',agent:'nightshift-dev'}
assert.equal(summarize({events:[separate,other]},0,40).alerts.length,1)
assert.equal(summarize({events:[...tools,{...tools[2],error:false,recovered:true},tools[2]]},0,160)
  .alerts.filter(a=>a.includes('unresolved errors')).length,0)
console.log('PASS: briefing cutoff, deduplicated usage, wait, retries, overlapping edits and research review')
const today=new Date(2026,0,9,12)
const recent={time:+today,thread:'General',order:'order-1'}
const week=dailyActivity({events:[
  {...recent,kind:'complete'},{...recent,kind:'complete'},
  {...recent,type:'check',status:'failed',run:'a'},
  {...recent,type:'check',status:'passed',run:'b'},
  {...recent,type:'check',status:'passed',run:'b'},
  {time:+new Date(2026,0,8,23,59),type:'check',status:'passed',run:'c'},
  {time:+new Date(2026,0,1),kind:'complete'}
]},+today)
assert.equal(week.length,7)
assert.deepEqual(week.map(d=>[d.completed,d.passed,d.failed]),[
  [0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,1,0],[1,1,1]
])
