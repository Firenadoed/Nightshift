// Shared controls for the interactive studio. Live data stays outside the practice fixture.
;(()=>{
const panel=$('station'),body=$('station-body'),message=$('station-message')
const rooms={
  sessions:['Session screen','All projects, signals and waiting agents',330,183,66,49],
  memory:['Project notebook','Resume, decisions and handoff',173,151,31,23],
  qa:['QA bench','Test evidence and practice controls',269,178,32,23],
  recap:['Briefing','Since your last visit',311,86,45,31],
  files:['Gallery','Images, edits, Git and local preview',380,66,45,47],
  usage:['Wall clock','Observed time and turns',108,95,21,24],
  queue:['Task queue','Plan the next assignment'],
  alerts:['Signals','Quiet hours, phone and alert history'],
  research:['Research notes','Sources, experiments and chapters'],
  board:['Blackboard','Orders, requests and work history'],
  library:['Library','Browse project Markdown'],
  performance:['Low-resource mode','Animation limits, polling and text monitoring'],
  practice:['Try the room','Rehearse with sample data']
}
let room={prefs:{},events:[],sessions:[]},posts=[],requests=[],page='',seq=0,deskID='',practiceState
const resourceKey='nightshiftResourcePrefs'
const defaults={fps:0,static:false,slow:false,text:false}
let saved
try{saved=JSON.parse(localStorage.getItem(resourceKey))}catch{/* Storage is optional. */}
const resourcePrefs=window.nsPrefs={
  fps:Number.isInteger(saved?.fps)&&saved.fps>=0&&saved.fps<=120?saved.fps:defaults.fps,
  static:saved?.static===true,slow:saved?.slow===true,text:saved?.text===true
}
const fmt=t=>new Date(t).toLocaleString()
const age=t=>`${Math.max(0,Math.floor((Date.now()-t)/60000))}m ago`
const duration=ms=>ms<1000?`${ms} ms`:ms<60000?`${Math.round(ms/1000)}s`:`${Math.floor(ms/3600000)}h ${Math.floor(ms/60000)%60}m`
const projectName=p=>data.projects?.find(x=>x.path===p)?.name||p
const status=s=>s.status==='working'&&Date.now()-s.time>300000?'No recent signal':s.status
const pathName=s=>String(s).replaceAll('\\','/').split('/').pop()
const fileList=p=>editedFiles(p).map(pathName).join(', ')
function element(tag,parent,text,cls){
  const el=document.createElement(tag)
  if(text!==undefined)el.textContent=text
  if(cls)el.className=cls
  parent.append(el)
  return el
}
const row=parent=>element('div',parent||body,'','station-row')
const title=t=>element('h3',body,t)
const hint=t=>element('p',body,t)
function card(label,state,info){
  const c=element('section',body,'','station-card')
  c.dataset.state=state
  const marker={blocked:0,failed:1,passed:2,done:2,running:3,working:6,disconnected:7,'No recent signal':7}[state]
  if(marker!=null||state==='limited'){
    const sprite=element('i',c,state==='limited'?'!':'','signal-sprite')
    sprite.setAttribute('aria-hidden','true')
    if(marker!=null)sprite.style.backgroundPosition=`${marker*100/7}% 0`
  }
  element('b',c,label)
  if(state)element('small',c,' · '+state)
  if(info)element('p',c,info)
  return c
}
function button(parent,label,fn,cls){
  const b=element('button',parent,label,cls)
  b.type='button'
  b.onclick=async e=>{
    e.stopPropagation()
    try{await fn()}catch(err){message.textContent=err.message}
  }
  return b
}
function input(parent,placeholder,value='',type='text'){
  const field=element('input',parent)
  field.type=type;field.value=value;field.placeholder=placeholder;field.setAttribute('aria-label',placeholder)
  return field
}
function select(parent,label,options,fn){
  const s=element('select',parent)
  s.setAttribute('aria-label',label)
  options.forEach(v=>s.add(new Option(v,v)))
  s.onchange=()=>fn(s.value)
  return s
}
const dashboardSections={briefing:'Briefing',insights:'Insights',data:'Data'}
function openDashboard(key){
  if(sample||typeof window.nsOpen!=='function')return
  if(panel.open)panel.close()
  return window.nsOpen(key)
}
function dashboardButtons(parent,fromStation=false){
  for(const [key,label] of Object.entries(dashboardSections)){
    const action=button(parent,label,()=>openDashboard(key))
    action.dataset.nsSection=key
    if(fromStation)action.classList.add('station-dashboard-link')
    action.setAttribute('aria-haspopup','dialog')
    action.disabled=typeof window.nsOpen!=='function'
  }
}
function healthSummary(){
  let counts
  try{counts=window.nsHealth?.()}catch{/* A connector may not yet be ready. */}
  if(!counts)return 'Connection health: delivery metrics unavailable.'
  return 'Connection health: '+['pending','rejected','retried','dropped']
    .map(key=>`${Number.isFinite(counts[key])?counts[key]:'—'} ${key}`).join(' · ')+
    (counts.time?` · Last report ${new Date(counts.time).toLocaleString()}`:'')
}
function updateDashboardLinks(){
  const enabled=typeof window.nsOpen==='function'
  for(const link of document.querySelectorAll('button[data-ns-section]'))link.disabled=!enabled
  const text=healthSummary()
  for(const line of document.querySelectorAll('.ns-health')){
    if(line.textContent!==text)line.textContent=text
  }
}
function applyResourcePrefs(){
  document.body.classList.toggle('ns-text',resourcePrefs.text)
  document.body.classList.toggle('ns-static',resourcePrefs.static)
  monitor.hidden=!resourcePrefs.text
  if(resourcePrefs.text)renderMonitor()
}
function updateResourcePref(key,value){
  if(resourcePrefs[key]===value)return
  resourcePrefs[key]=value
  try{localStorage.setItem(resourceKey,JSON.stringify(resourcePrefs))}
  catch{message.textContent='Applied for this tab. Browser storage is unavailable.'}
  applyResourcePrefs()
  window.dispatchEvent(new Event('ns-prefs-change'))
  if(key==='slow')scheduleRefresh()
}
function performanceSettings(){
  hint('Background polling and room effects pause while this tab is hidden.')
  const limits=row(),label=element('label',limits,'Animation FPS (0 = unlimited) ')
  const fps=input(label,'Animation FPS',resourcePrefs.fps,'number')
  fps.min=0;fps.max=120;fps.step=1;fps.required=true
  const saveFPS=()=>{if(fps.reportValidity())updateResourcePref('fps',fps.valueAsNumber)}
  fps.onchange=saveFPS
  fps.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();saveFPS()}}
  for(const [key,labelText] of Object.entries({
    static:'Static characters',slow:'Reduce polling frequency',text:'Text-only monitoring dashboard'
  })){
    const label=element('label',row())
    const check=element('input',label)
    check.type='checkbox';check.checked=resourcePrefs[key]
    label.append(' '+labelText)
    check.onchange=()=>{
      updateResourcePref(key,check.checked)
      if(key==='text'&&check.checked)refreshSoon()
    }
  }
}
async function api(route,payload){
  const r=await fetch('/api/room/'+route,payload?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({project:room.project,...payload})}:{})
  const j=await r.json().catch(()=>null)
  if(!r.ok)throw Error(j?.error||'Project changed or unavailable. Reopen this panel.')
  return j
}
let overviewRequest,latestOverview,overviewState='Waiting for room data…'
function loadOverview(){
  if(!overviewRequest)overviewRequest=api('overview').then(info=>{
    if(!info||!Array.isArray(info.sessions)||!Array.isArray(info.events)||!info.prefs)
      throw Error('Room overview is unavailable.')
    if(!data.project||data.project===info.project){
      latestOverview=info
      overviewState='Room overview updated.'
      try{window.nsUpdate?.(info)}catch{/* Optional dashboard must not break room refresh. */}
    }
    return info
  }).catch(err=>{
    overviewState=latestOverview?'Room refresh failed. Showing the last snapshot.':'Room overview unavailable.'
    throw err
  }).finally(()=>{
    overviewRequest=null
    updateDashboardLinks()
    if(resourcePrefs.text)renderMonitor()
  })
  return overviewRequest
}
async function prefs(values){
  await api('preferences',{values})
  Object.assign(room.prefs,values)
}
async function copy(text){
  await navigator.clipboard.writeText(text)
  message.textContent='Copied to clipboard.'
}
function download(name,text,type='text/plain;charset=utf-8'){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([text],{type}))
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
async function jump(target){
  if(target.project&&target.project!==data.project){
    if(!confirm(`Switch to ${projectName(target.project)}?`))return
    $('project-select').value=target.project
    await $('project-select').onchange()
    if(data.project!==target.project)throw Error('Could not switch projects.')
  }
  panel.close()
  if(!$('board-dialog').open)await openBoard()
  else await loadBoard(true)
  const id=target.order||target.order_id
  window.nsSelectBoardOrder(id,target.thread||'General')
  const node=id?[...document.querySelectorAll('.order-card')].find(el=>el.dataset.order===id)
    :document.querySelector(`#board-feed [data-post="${Number(target.id)}"]`)
  node?.scrollIntoView({block:'center'});node?.querySelector('button')?.focus({preventScroll:true})
}
function actions(parent,p){
  const bar=row(parent)
  button(bar,'Open order',()=>jump(p))
  return bar
}
async function open(key){
  if(sample)return
  // The room's original tray hotspot still opens the same destination as Briefing.
  if(key==='recap'||key==='briefing')return openDashboard('briefing')
  if(key==='practice')return practice()
  if(key==='board'||key==='library'){
    panel.close()
    if(key==='board')return openBoard()
    return openLibrary()
  }
  const ticket=++seq
  page=key;panel.dataset.page=key
  $('station-title').textContent=rooms[key]?.[0]||'Clubroom'
  panel.scrollTop=body.scrollTop=0;body.replaceChildren();message.textContent=''
  $('station-home').hidden=key==='menu'
  if(!panel.open)panel.showModal()
  if(key==='menu'){
    const shortcuts=row()
    shortcuts.setAttribute('aria-label','Dashboards')
    dashboardButtons(shortcuts,true)
    element('p',body,healthSummary(),'ns-health')
    const grid=element('div',body,'','station-grid')
    for(const [id,[label,desc]] of Object.entries(rooms)){
      if(id==='recap')continue
      const b=button(grid,label,()=>open(id))
      element('small',b,desc)
    }
    return
  }
  if(key==='performance')return performanceSettings()
  hint('Opening…')
  try{
    const [info,board]=await Promise.all([loadOverview(),fetch('/api/board').then(r=>r.json())])
    if(ticket!==seq||!panel.open)return
    if(data.project&&info.project!==data.project)throw Error('Project changed. Refresh this panel for the latest overview.')
    room=info;posts=board.posts;requests=board.requests||[]
    showQASignal(info)
    body.replaceChildren()
    const tools=row()
    element('small',tools,room.project==='global'?'Global club':projectName(room.project))
    button(tools,'Refresh',()=>open(key))
    await ({sessions,memory:notebook,qa,files,usage,queue,alerts,research:()=>notebook('research'),desk:deskView,reply})[key]()
  }catch(err){if(ticket===seq&&panel.open)body.textContent=err.message}
  finally{if(ticket===seq&&panel.open&&key==='qa')scheduleRefresh()}
}
for(const [id,[label,,left,top,w,h]] of Object.entries(rooms)){
  if(!w)continue
  const b=button($('world'),'',()=>open(id),'hotspot station-object')
  b.id='room-'+id;b.setAttribute('aria-label',label)
  if(id==='recap'){
    b.dataset.nsSection='briefing'
    b.setAttribute('aria-haspopup','dialog')
    b.disabled=typeof window.nsOpen!=='function'
  }
  b.style.cssText=`left:${(left-28)/5.2}%;top:${(top-5)/3.26}%;width:${w/5.2}%;height:${h/3.26}%`
  element('span',b,label,'obj-tag')
}
$('room-menu').onclick=()=>open('menu')
for(const id of ['qa','files','sessions'])$('quick-'+id).onclick=()=>open(id)
$('station-home').onclick=()=>open('menu')
$('station-close').onclick=()=>panel.close()
panel.onclose=()=>{seq++;page=''}
const monitor=element('section',$('viewport').parentElement,undefined,'ns-monitor')
monitor.id='ns-monitor'
monitor.hidden=true
monitor.setAttribute('aria-labelledby','ns-monitor-title')
element('h1',monitor,'Nightshift monitoring').id='ns-monitor-title'
const monitorTools=row(monitor)
dashboardButtons(monitorTools)
button(monitorTools,'Low-resource settings',()=>open('performance'))
button(monitorTools,'Refresh status',refreshSoon)
const monitorConnection=element('p',monitor)
element('p',monitor,healthSummary(),'ns-health')
const monitorStatus=element('p',monitor)
monitorStatus.setAttribute('role','status')
element('h2',monitor,'Session status')
const monitorTotals=element('p',monitor)
const monitorList=element('ul',monitor)
const monitorMore=element('p',monitor)
let monitorSignature=''
function renderMonitor(){
  showMonitorConnection()
  const state=document.hidden?'Updates paused while this tab is hidden.':overviewState
  if(monitorStatus.textContent!==state)monitorStatus.textContent=state
  const info=latestOverview
  const sessions=info?.sessions||[]
  const counts=new Map()
  const recent=sessions.map(s=>{
    const state=status(s)
    counts.set(state,(counts.get(state)||0)+1)
    return {s,state}
  }).sort((a,b)=>b.s.time-a.s.time).slice(0,25).map(({s,state})=>
    [state,projectName(s.project),s.harness,s.session,s.message].filter(Boolean).join(' · '))
  const totals=counts.size?[...counts].sort(([a],[b])=>String(a).localeCompare(String(b)))
    .map(([state,count])=>`${count} ${state}`).join(' · '):info?'No reported sessions.':'Waiting for session status…'
  const more=sessions.length>recent.length?`Showing ${recent.length} of ${sessions.length} sessions. Open Sessions for the full list.`:''
  const signature=JSON.stringify([totals,recent,more])
  if(signature===monitorSignature)return
  monitorSignature=signature
  monitorTotals.textContent=totals
  monitorList.replaceChildren()
  for(const line of recent)element('li',monitorList,line)
  monitorMore.textContent=more
}
function showMonitorConnection(){
  const text=`Connections: ${$('signal').textContent||'Waiting for connection status…'}`
  if(monitorConnection.textContent!==text)monitorConnection.textContent=text
}
new MutationObserver(()=>{
  if(resourcePrefs.text)showMonitorConnection()
}).observe($('signal'),{childList:true,characterData:true,subtree:true})
applyResourcePrefs()
button(row($('guide-dialog').querySelector('article')),'Try the room',()=>{$('guide-dialog').close();practice()})
button(row($('voice-test').parentElement.parentElement),'Open QA bench',()=>{$('settings').close();open('qa')})
window.roomDesk=id=>{
  if(qaIndicator.dataset.project!==data.project)qaIndicator.hidden=true
  return button(row($('details')),'Files, checks & time',()=>{deskID=id;open('desk')})
}
let request
window.roomReply=(el,p)=>button(el,'Review request',()=>{request=p;open('reply')},'reply-action')
function reply(){
  const p=posts.find(x=>x.id===request.id&&x.time===request.time&&x.status==='blocked')
  if(!p)return hint('This request is no longer waiting.')
  $('station-title').textContent='Review request'
  card(p.role,'blocked',p.body)
  const connector=requests.find(r=>r.post===p.id)
  if(connector){
    hint(`${connector.session} · #${connector.thread} · ${connector.order} · ${connector.state}`)
    if(connector.state!=='waiting')return hint('Refresh for the latest connector status. The order remains blocked until the agent resumes.')
  }else hint('This connection is read-only. Copy your reply into the originating chat.')
  const text=element('textarea',body)
  text.placeholder='Your answer…'
  const bar=row()
  if(connector)for(const action of connector.actions){
    button(bar,action[0].toUpperCase()+action.slice(1),async()=>{
      if(action!=='reply'&&!confirm(`${action.toUpperCase()} this request only?\n${p.body}`))return
      await api('action',{op:'select',order_id:connector.order,post:p.id,session:connector.session,
        thread:connector.thread,request_id:connector.request_id,action,text:action==='reply'?text.value:''})
      await open('reply')
    })
  }
  button(bar,'Copy reply',()=>copy(text.value))
}
function sessions(){
  const bar=row(),search=input(bar,'Project, session or activity')
  const filter=select(bar,'Status',['All','Needs attention','Working','Done','Failed','Limited','Blocked','Interrupted','Disconnected'],render)
  const list=element('div',body)
  search.oninput=render
  function render(){
    list.replaceChildren()
    for(const s of room.sessions.sort((a,b)=>b.time-a.time)){
      const state=status(s)
      const conflict=s.file&&state==='working'&&room.sessions.some(t=>t!==s&&status(t)==='working'&&t.project===s.project&&t.file?.replaceAll('\\','/').toLowerCase()===s.file.replaceAll('\\','/').toLowerCase())
      const stuck=s.retries>=3&&state==='working'
      if(filter.value==='Needs attention'?!conflict&&!stuck&&!['blocked','failed','limited','interrupted','disconnected','No recent signal'].includes(state):filter.value!=='All'&&filter.value.toLowerCase()!==state)continue
      if(![s.project,projectName(s.project),s.harness,s.session,s.message].join(' ').toLowerCase().includes(search.value.toLowerCase()))continue
      const c=card(`${projectName(s.project)} · ${s.harness}`,state,s.message)
      if(state==='blocked'){
        const approval=s.marker==='approval'||/approval|input|permission/i.test(s.message||'')
        c.dataset.marker=approval?'approval':'blocked'
        if(approval)element('small',c,' · awaiting approval','approval-note')
        else c.querySelector('.signal-sprite').textContent='–'
      }
      list.append(c)
      element('small',c,`${s.session} · #${s.thread} · ${age(s.time)}${s.parent?' · child of '+s.parent:''}`)
      if(conflict)element('p',c,'Possible overlapping edits: '+s.file)
      if(stuck)element('p',c,'Several retries — check for a loop.')
      actions(c,s)
    }
    if(!list.childElementCount)element('p',list,'No matching sessions. Connect a chat with /nightshift.')
  }
  render()
}
function notebook(key='memory'){
  const tabs=row()
  for(const tab of ['memory','decisions','instructions','research']){
    button(tabs,tab[0].toUpperCase()+tab.slice(1),()=>openNotebook(tab),tab===key?'on':'')
  }
  function openNotebook(tab){
    if(edit.value!==room[key]&&!confirm('Discard this unsaved draft?'))return
    body.replaceChildren();notebook(tab)
  }
  hint(key==='memory'?'Automatic updates replace only the marked briefing. Keep your own notes outside the markers.':'Saved as '+key+'.md in this project’s Nightshift folder.')
  const edit=element('textarea',body)
  edit.value=room[key];edit.setAttribute('aria-label',key)
  const bar=row()
  button(bar,'Save',async()=>{
    await api('save',{key,before:room[key],text:edit.value})
    room[key]=edit.value;message.textContent='Saved '+key+'.md'
  })
  button(bar,'Export',()=>download(key+'.md',edit.value))
  if(key==='memory'){
    button(bar,'Refresh draft',async()=>{edit.value=(await api('draft',{})).text;message.textContent='Review before saving.'})
    const handoff=()=>[projectName(room.project),edit.value,room.decisions,room.instructions,
      'Next: '+(room.prefs.tasks||[]).filter(t=>!t.done).map(t=>t.name).join('; '),
      ...posts.filter(p=>p.kind==='order'&&p.status!=='done').map(p=>`${p.status}: ${p.body}`)].filter(Boolean).join('\n\n')
    button(bar,'Prepare handoff',()=>{
      const draft=element('textarea',body)
      draft.value=handoff()
      button(row(),'Copy edited handoff',()=>copy(draft.value))
    })
    const toggle=button(row(),room.prefs.memory===false?'Enable automatic briefing':'Pause automatic briefing',async()=>{
      await prefs({memory:room.prefs.memory===false});toggle.textContent=room.prefs.memory?'Pause automatic briefing':'Enable automatic briefing'
    })
    button(row(),'Forget briefing',async()=>{
      if(!confirm('Clear memory.md and pause automatic updates?'))return
      await prefs({memory:false})
      await api('save',{key,before:room.memory,text:''});await open('memory')
    })
    const slip=element('div',body,room.memory||'No briefing yet. Start an order or refresh the draft.','slip')
    edit.oninput=()=>{slip.textContent=edit.value}
  }else if(key==='research'){
    for(const [label,template] of Object.entries({Source:'[@key] Author · Title · DOI / PDF · unverified',Experiment:'## Experiment\nParameters:\nDataset:\nResult:\nChart:',Chapter:'- [ ] Chapter · next revision:',Decision:'## Decision\nRationale:\nEvidence:'})){
      button(row(),'+ '+label,()=>{edit.value+='\n'+template+'\n';edit.focus()})
    }
    button(bar,'Check references',()=>{
      const keys=[...edit.value.matchAll(/^\[@([\w.:-]+)\]/gm)].map(m=>m[1])
      const citations=[...edit.value.matchAll(/@([\w.:-]+)/g)].map(m=>m[1])
      const issues=[...new Set(citations.filter(k=>keys.filter(v=>v===k).length!==1))]
      message.textContent=issues.length?'Missing or duplicate keys: '+issues.join(', '):'No key conflicts. Sources still require verification.'
    })
  }
}
const qaStatuses=['passed','failed','running','skipped','unknown','cancelled','queued','not run']
const qaFields=['evidence','expected','actual','error']
const qaChecks=info=>(info.events||[]).filter(e=>e.type==='check')
const qaStatus=value=>qaStatuses.includes(value)?value:'unknown'
const qaLabel=(value,fallback='')=>typeof value==='string'?value.trim()||fallback:fallback
let qaView,qaFilters={project:null,status:'all',query:''}

// The journal sanitizes these fields; also keep terminal controls and obvious secrets
// out of the rendered/downloaded text, including older journal rows.
function qaText(value){
  if(value==null)return ''
  const text=typeof value==='object'?JSON.stringify(value,null,2):String(value)
  return text.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,'').replace(/\r\n?/g,'\n')
    .replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,'')
    .split('\n').map(line=>/\b(?:(?:authorization|cookie)\s*:|bearer\s+\S+|(?:api[_-]?key|password|token|secret)["']?\s*[:=]|(?:sk-|ghp_)[\w-]{8,})|--(?:token|secret)\b|-----BEGIN [^-]*PRIVATE KEY-----|:\/\/[^/\s@]+@/i.test(line)
      ?'[Private detail omitted]':line).join('\n').trim()
}
function qaResult(raw,fallback){
  const result={name:qaLabel(raw.name,fallback),status:qaStatus(raw.status)}
  for(const field of qaFields){
    const value=qaText(raw[field])
    if(value)result[field]=value
  }
  if(Number.isFinite(raw.duration)&&raw.duration>=0)result.duration=raw.duration
  if(raw.truncated===true)result.truncated=true
  return result
}
const qaChildren=(raw,key)=>Array.isArray(raw[key])?raw[key].filter(x=>x&&typeof x==='object'):[]
const qaIdentity=(suite,name)=>JSON.stringify([suite,name])
const qaStatusTree=(item,state)=>item.status===state||(item.cases||item.assertions||[]).some(child=>qaStatusTree(child,state))
const qaRegression=(latest,history)=>latest.item.status==='failed'&&
  history.find(({item})=>item.status==='passed'||item.status==='failed')?.item.status==='passed'
const qaOnly=(raw)=>({
  ...qaResult(raw,'Check'),suite:qaLabel(raw.suite),target:qaLabel(raw.target),run:qaLabel(raw.run),
  thread:qaLabel(raw.thread),order:qaLabel(raw.order),time:raw.time,
  command:qaText(raw.command),
  cases:qaChildren(raw,'cases').map((item,i)=>({
    ...qaResult(item,`Test ${i+1}`),
    assertions:qaChildren(item,'assertions').map((assertion,j)=>qaResult(assertion,`Assertion ${j+1}`))
  }))
})
function qaIndex(events){
  const checks=new Map(),cases=new Map()
  function add(index,entry){
    const key=qaIdentity(entry.check.target||entry.check.suite,entry.item.name)
    if(!index.has(key))index.set(key,new Map())
    const runs=index.get(key)
    if(!runs.has(entry.runKey))runs.set(entry.runKey,[])
    runs.get(entry.runKey).push(entry)
  }
  // The overview journal is oldest first. Scope explicit run IDs to the originating
  // thread and order; missing run IDs represent distinct reports.
  for(let i=events.length-1;i>=0;i--){
    const check=qaOnly(events[i])
    const runKey=check.run?JSON.stringify([check.thread,check.order,check.run]):`report:${events[i].journal_seq??i}`
    add(checks,{check,item:check,runKey})
    for(const item of check.cases)add(cases,{check,item,runKey})
  }
  return {checks,cases}
}
function qaContext(check){
  return [
    check.run&&`Run ${check.run}`,check.thread&&`#${check.thread}`,
    check.order&&`Order ${check.order}`,Number.isFinite(check.time)&&fmt(check.time)
  ].filter(Boolean).join(' · ')
}
function qaBadge(parent,state){
  element('span',parent,state,'qa-status').dataset.state=state
}
function qaFieldsView(parent,item){
  if(item.truncated)element('p',parent,'Some result details were omitted by the reporter.','qa-count')
  const fields=[...qaFields,'command'].filter(key=>item[key])
  if(!fields.length&&item.duration==null)return
  const list=element('dl',parent,'','qa-evidence')
  if(item.duration!=null){
    element('dt',list,'Duration')
    element('dd',list,duration(item.duration))
  }
  for(const key of fields){
    element('dt',list,key[0].toUpperCase()+key.slice(1))
    element('dd',list,item[key])
  }
}
const qaIndicator=button($('world'),'QA',()=>open('qa'))
qaIndicator.id='qa-indicator'
qaIndicator.hidden=true
const [qaX,qaY]=seats[3]
qaIndicator.style.left=`${qaX/5.2}%`
qaIndicator.style.top=`${(qaY-36)/3.26}%`
function showQASignal(info){
  if(data.project&&data.project!==info.project)return
  const event=info.events?.findLast(e=>e.type==='check')
  const failure=event&&(event.status==='failed'||qaChildren(event,'cases').some(item=>
    item.status==='failed'||qaChildren(item,'assertions').some(assertion=>assertion.status==='failed')))
  const state=failure?'failed':event?.status==='passed'?'passed':''
  qaIndicator.dataset.project=info.project
  qaIndicator.hidden=!state
  qaIndicator.dataset.state=state
  qaIndicator.textContent=state==='failed'?'QA ×':'QA ✓'
  const label=state?`Latest QA check: ${state}. Open QA bench`:'QA bench'
  qaIndicator.title=label
  qaIndicator.setAttribute('aria-label',label)
}
function qa(){
  if(qaFilters.project!==room.project)qaFilters={project:room.project,status:'all',query:''}
  const screen=element('div',body,'','crt')
  screen.setAttribute('role','status')
  const tools=row()
  const statusLabel=element('label',tools,'Status ','qa-filter')
  const filter=select(statusLabel,'Check status',['all',...qaStatuses],value=>{qaFilters.status=value;render()})
  filter.options[0].textContent='All statuses'
  filter.value=qaFilters.status
  const query=input(tools,'Find a suite, check or test',qaFilters.query,'search')
  query.oninput=()=>{qaFilters.query=query.value;render()}
  const exports=row()
  const markdown=button(exports,'Download Markdown',()=>download('qa-report.md',qaMarkdown(report)))
  const json=button(exports,'Download JSON',()=>download('qa-report.json',JSON.stringify(report,null,2),'application/json'))
  button(exports,'Try the room',practice)
  const list=element('div',body,'','qa-results')
  let report,index,signature,openDetails=new Set()

  qaView={project:room.project,update}
  update(room)
  const cmds=posts.flatMap(p=>(p.details||[]).filter(d=>/^CMD: .*\b(test|pytest|vitest|jest)\b/i.test(d))).slice(0,8)
  if(cmds.length){
    title('Observed commands · no result inferred')
    for(const cmd of new Set(cmds.map(c=>qaText(c.slice(5)))))button(row(),cmd+' · Copy',()=>copy(cmd))
  }
  function update(info){
    const events=qaChecks(info)
    const next=JSON.stringify(events)
    if(signature===next)return
    signature=next
    index=qaIndex(events)
    render()
  }
  function details(parent,label,key,fill){
    const node=element('details',parent,'','qa-details')
    element('summary',node,label)
    let filled=false
    function load(){
      if(!filled){filled=true;fill(node)}
    }
    if(openDetails.has(key)){node.open=true;load()}
    node.ontoggle=()=>{
      if(!node.isConnected)return
      if(node.open){openDetails.add(key);load()}
      else openDetails.delete(key)
    }
  }
  function itemView(parent,item,cls){
    const node=element('section',parent,'',cls||'qa-item')
    node.dataset.state=item.status
    const line=element('div',node,'','qa-item-heading')
    element('b',line,item.name)
    qaBadge(line,item.status)
    qaFieldsView(node,item)
    return node
  }
  function assertions(parent,item,key){
    if(!item.assertions.length)return
    const counts=qaStatuses.map(status=>{
      const count=item.assertions.filter(assertion=>assertion.status===status).length
      return count?`${count} ${status}`:''
    }).filter(Boolean)
    details(parent,`${item.assertions.length} assertion${item.assertions.length===1?'':'s'} · ${counts.join(' · ')}`,key,node=>{
      for(const assertion of item.assertions)itemView(node,assertion)
    })
  }
  function earlier(parent,entries,label,key,isCase){
    if(!entries.length)return
    details(parent,`${label} · ${entries.length}`,key,node=>{
      for(const [i,{check,item}] of entries.entries()){
        const previous=itemView(node,item)
        element('small',previous,qaContext(check),'qa-context')
        const priorKey=`${key}/${i}`
        if(isCase)assertions(previous,item,priorKey+'/assertions')
        else for(const [j,test] of item.cases.entries()){
          assertions(itemView(previous,test),test,`${priorKey}/case/${j}/assertions`)
        }
      }
    })
  }
  function regression(parent){
    element('p',parent,'Regression · previous pass/fail result was a pass','qa-regression')
  }
  function caseHistory(entry,caseRunKey){
    const attempts=index.cases.get(qaIdentity(entry.check.target||entry.check.suite,entry.item.name))
    const history=[]
    let reached=false
    for(const [key,run] of attempts){
      if(key===caseRunKey)reached=true
      else if(reached)history.push(run[0])
    }
    return history
  }
  function exported(entry,history){
    return {
      ...entry.item,context:{suite:entry.check.suite,run:entry.check.run,thread:entry.check.thread,
        order:entry.check.order,time:entry.check.time},
      regression:qaRegression(entry,history)
    }
  }
  function render(){
    const selected=qaFilters.status
    const text=qaFilters.query.trim().toLowerCase()
    const matches=[]
    const counts=new Map()
    for(const [key,attempts] of index.checks){
      const [current,...older]=attempts.values()
      const check=current[0].check
      counts.set(check.status,(counts.get(check.status)||0)+1)
      if(selected!=='all'&&!qaStatusTree(check,selected))continue
      if(text&&![check.suite,check.name,...check.cases.flatMap(item=>[item.name,...item.assertions.map(a=>a.name)])]
        .some(value=>value.toLowerCase().includes(text)))continue
      matches.push({key,current,history:older.map(run=>run[0])})
    }
    const summary=counts.size?qaStatuses.filter(state=>counts.has(state)).map(state=>`${counts.get(state)} ${state}`).join(' · '):'LIVE  /  No reported checks yet'
    if(screen.textContent!==summary)screen.textContent=summary
    report={project:room.project,filters:{status:selected,query:qaFilters.query},checks:[]}
    markdown.disabled=json.disabled=!matches.length
    list.replaceChildren()
    if(!matches.length){
      element('p',list,index.checks.size?'No checks match these filters.':'Run tests in a connected project to see reported results here. Try the room uses sample results.')
      return
    }
    element('p',list,`${matches.length} of ${index.checks.size} checks · showing latest results`,'qa-count')
    for(const {key,current,history} of matches){
      const [entry,...signals]=current
      const {check,runKey}=entry
      const checkKey='check:'+key
      const node=element('article',list,'','station-card qa-check')
      node.dataset.state=check.status
      if(check.suite)element('small',node,check.suite,'qa-suite')
      const line=element('div',node,'','qa-item-heading')
      element('b',line,check.name)
      qaBadge(line,check.status)
      element('small',node,qaContext(check),'qa-context')
      if(qaRegression(entry,history))regression(node)
      qaFieldsView(node,check)
      const bar=row(node)
      if(check.order||check.thread)button(bar,'Open order',()=>jump({...check,project:room.project}))
      if(check.command)button(bar,'Copy command',()=>copy(check.command))
      const reportCases=[]
      for(const [i,item] of check.cases.entries()){
        const caseKey=JSON.stringify([checkKey,item.name,i])
        const testEntry={check,item,runKey}
        const prior=caseHistory(testEntry,runKey)
        const test=itemView(node,item)
        if(qaRegression(testEntry,prior))regression(test)
        assertions(test,item,caseKey+'/assertions')
        earlier(test,prior,'Previous test runs',caseKey+'/history',true)
        reportCases.push({...exported(testEntry,prior),history:prior.map(previous=>exported(previous,[]))})
      }
      earlier(node,history,'Previous runs',checkKey+'/history',false)
      earlier(node,signals,'Earlier signals in this run',checkKey+'/signals',false)
      report.checks.push({...exported(entry,history),cases:reportCases,
        history:history.map(previous=>previous.check),earlierSignals:signals.map(previous=>previous.check)})
    }
  }
}
function qaMarkdown(report){
  const lines=['# QA Bench report','',`Status filter: **${report.filters.status}**`,'']
  // Indent every line of external text as a literal Markdown code block.
  function field(label,value){
    if(value==null||value==='')return
    lines.push(`${label}:`,'',...String(value).split(/\r\n?|\n/).map(line=>'    '+line),'')
  }
  field('Project',report.project)
  field('Search filter',report.filters.query)
  function item(value,heading,withHistory){
    lines.push(`${heading} · ${value.status}`,'')
    field('Name',value.name)
    if(value.regression)lines.push('**Regression:** previous pass/fail result was a pass.','')
    if(value.truncated)lines.push('Some result details were omitted by the reporter.','')
    const context=value.context||value
    field('Suite',context.suite)
    field('Run',context.run)
    field('Thread',context.thread)
    field('Order',context.order)
    if(Number.isFinite(context.time))field('Time',fmt(context.time))
    if(value.duration!=null)field('Duration (ms)',value.duration)
    for(const key of [...qaFields,'command'])field(key[0].toUpperCase()+key.slice(1),value[key])
    for(const test of value.cases||[])item(test,'### Test',withHistory)
    for(const assertion of value.assertions||[])item(assertion,'#### Assertion',false)
    if(withHistory){
      for(const prior of value.history||[])item(prior,heading+' — previous run',false)
      for(const prior of value.earlierSignals||[])item(prior,heading+' — earlier signal',false)
    }
  }
  for(const check of report.checks)item(check,'## Check',true)
  return lines.join('\n')
}
function thumbnails(parent,images){
  const gallery=element('div',parent,'','station-gallery')
  for(const m of new Set(images)){
    const b=button(gallery,'',()=>{$('lightbox-img').src=img.src;$('img-lightbox').showModal()})
    const img=element('img',b)
    img.alt=m;img.loading='lazy';img.onerror=()=>{b.textContent='Missing: '+m;b.disabled=true}
    img.src='/api/media/'+encodeURIComponent(m)
  }
}
window.nsBriefSettings=(container,overview=latestOverview)=>{
  const box=element('section',container,undefined,'ns-card ns-brief-settings')
  element('h3',box,'Morning reminder')
  element('p',box,'Nightshift can send a native notification each day at your local time while it’s running. Quiet hours, snooze and notification settings still apply.')
  if(!overview?.project||!overview.prefs){
    element('p',box,'Reminder settings are unavailable. Reopen Briefing to try again.')
    return
  }
  const project=overview.project
  let scheduled=overview.prefs.morning||''
  const form=element('form',box,undefined,'ns-line ns-reminder-form')
  const label=element('label',form)
  element('span',label,'Reminder time')
  const at=element('input',label)
  at.type='time';at.value=scheduled;at.required=true
  const save=element('button',form,'Save reminder')
  save.type='submit'
  const off=element('button',form,'Turn off reminder')
  off.type='button';off.hidden=!scheduled
  const feedback=element('p',box,scheduled?'Daily reminder is on.':'Daily reminder is off.','ns-reminder-feedback')
  feedback.setAttribute('role','status')
  async function commit(morning){
    if(at.disabled)return
    const focused=document.activeElement
    at.disabled=save.disabled=off.disabled=true
    feedback.dataset.state='saving'
    feedback.textContent='Saving reminder…'
    try{
      if(data.project&&data.project!==project)throw Error('Project changed. Reopen Briefing and try again.')
      const values={morning,offset:new Date().getTimezoneOffset()}
      await api('preferences',{project,values})
      Object.assign(overview.prefs,values)
      if(room.project===project)Object.assign(room.prefs,values)
      scheduled=morning
      at.value=scheduled
      feedback.dataset.state='saved'
      feedback.textContent=scheduled?'Daily reminder saved.':'Daily reminder turned off.'
    }catch(err){
      feedback.dataset.state='error'
      feedback.textContent=`Could not save the reminder. ${err.message}`
    }finally{
      at.disabled=save.disabled=off.disabled=false
      off.hidden=!scheduled
      if(box.isConnected&&[at,save,off].includes(focused)&&
          [document.body,focused].includes(document.activeElement)){
        (focused===off&&off.hidden?at:focused).focus()
      }
    }
  }
  form.onsubmit=e=>{e.preventDefault();if(at.value)void commit(at.value)}
  off.onclick=()=>commit('')
}
function files(initial='images'){
  const images=new Map(),edits=new Map()
  for(const p of posts){
    for(const name of p.images||[])if(!images.has(name))images.set(name,p)
    for(const name of editedFiles(p))if(!edits.has(name))edits.set(name,p)
  }
  const tabs=row(),content=element('div',body)
  const labels={images:`Images (${images.size})`,edits:`Edited files (${edits.size})`,git:'Git changes',preview:'Local preview'}
  for(const [key,label] of Object.entries(labels)){
    const tab=button(tabs,label,()=>show(key))
    tab.dataset.tab=key
  }
  async function show(key){
    for(const b of tabs.children){
      b.classList.toggle('on',b.dataset.tab===key)
      b.setAttribute('aria-pressed',String(b.dataset.tab===key))
    }
    content.replaceChildren()
    const pane=element('div',content)
    if(key==='git')return changes(pane)
    if(key==='preview')return preview(pane)
    const visual=key==='images',items=visual?images:edits
    if(!items.size){
      element('h3',pane,visual?'No images attached yet':'No file edits reported yet')
      element('p',pane,visual?'Images attached to board posts appear here. Select two thumbnails to compare them.':'File names appear here when a connected agent reports an edit.')
      if(visual&&edits.size)button(row(pane),'View edited files',()=>show('edits'))
      return
    }
    const search=input(row(pane),visual?'Find an image…':'Find a file by name or thread…','','search')
    const selected=new Set()
    const pair=element('div',pane,'','compare-pair')
    const list=element('div',pane,'',visual?'image-grid':'edit-list')
    function render(){
      list.replaceChildren()
      const q=search.value.trim().toLowerCase()
      for(const [name,p] of items){
        if(![name,p.role,p.thread,p.body,p.order_id].join(' ').toLowerCase().includes(q))continue
        const item=element('section',list)
        if(visual)thumbnails(item,[name])
        const desc=element('div',item)
        element('b',desc,pathName(name)).title=name
        element('small',desc,`#${p.thread||'General'} · ${fmt(p.time)}`)
        const bar=row(item)
        if(visual&&items.size>1){
          const label=element('label',bar)
          const check=element('input',label)
          check.type='checkbox';check.checked=selected.has(name)
          label.append(' Compare')
          check.onchange=()=>{
            if(check.checked)selected.add(name);else selected.delete(name)
            pair.replaceChildren()
            for(const box of list.querySelectorAll('input'))box.disabled=selected.size===2&&!box.checked
            if(selected.size===2){
              thumbnails(pair,[...selected])
              button(row(pair),'Clear comparison',()=>{selected.clear();pair.replaceChildren();render()})
              pair.scrollIntoView({block:'nearest'})
            }
          }
          check.disabled=selected.size===2&&!check.checked
        }
        if(!visual)button(bar,'Copy name',()=>copy(pathName(name)))
        button(bar,p.order_id?'View task':'View post',()=>jump(p))
      }
      if(!list.childElementCount)element('p',list,'No matches.')
    }
    search.oninput=render
    render()
  }
  return show(initial)
}
function preview(pane){
  element('p',pane,'Enter the address of a running local development server.')
  const bar=row(pane)
  const url=input(bar,'http://localhost:3000')
  button(bar,'Open local preview',()=>{
    const u=new URL(url.value)
    if(!['http:','https:'].includes(u.protocol)||!['localhost','127.0.0.1','[::1]'].includes(u.hostname))throw Error('Enter a local server URL.')
    window.open(u.href,'_blank','noopener,noreferrer')
  })
}
async function changes(pane){
  if(room.project==='global'){
    element('p',pane,'Choose a project folder using the room’s project switcher to review Git changes and save patches.')
    return
  }
  element('h3',pane,'Working tree')
  const git=await api('git')
  if(!pane.isConnected)return
  element('pre',pane,`${git.branch}\n${git.status||'No changes reported.'}\n${git.diff}`)
  if(git.branch&&git.diff)button(row(pane),'Save tracked changes as patch',async()=>{
    const saved=await api('checkpoint',{})
    const checkpoints=[{...saved,time:Date.now()},...(room.prefs.checkpoints||[])]
    await prefs({checkpoints});pane.replaceChildren();await changes(pane)
  })
  for(const item of room.prefs.checkpoints||[])element('p',pane,`${fmt(item.time)} · .nightshift/${item.path} · ${item.head.slice(0,8)}`)
}
function queue(){
  hint('Manual queue · copy an assignment to the connected chat when ready.')
  const tasks=room.prefs.tasks||[],form=row()
  const name=input(form,'Next task'),conditions=input(form,'Done when…'),dependency=input(form,'Depends on…')
  const members=rosterList().slice(1)
  const assignee=element('select',form)
  assignee.setAttribute('aria-label','Assign to member')
  assignee.add(new Option('Unassigned',''))
  members.forEach((d,i)=>assignee.add(new Option(`${character(i+1)[0]} · ${d.name}`,d.id)))
  const persist=async()=>{await prefs({tasks});await open('queue')}
  button(form,'Add',async()=>{
    if(!name.value.trim())return
    tasks.push({name:name.value.trim(),conditions:conditions.value,dependency:dependency.value,desk:assignee.value,mode:activeMode()});await persist()
  })
  tasks.forEach((t,i)=>{
    const d=t.mode===activeMode()&&members.find(m=>m.id===t.desk)
    const reserved=d&&reservedDesk(d)
    const owner=d?[d.name,reserved&&deskModels(d),d.scope==='read only'&&'Read only'].filter(Boolean).join(' · '):t.desk?`Desk unavailable · ${t.mode} / ${t.desk}`:''
    const c=card(t.name,t.done?'done':`Priority ${i+1}`,[owner,t.conditions,t.dependency&&'After: '+t.dependency].filter(Boolean).join(' · '))
    const bar=row(c)
    const route=reserved?`Use the nightshift-${d.id} subagent with its configured model for this app (${deskModels(d)}). Do not substitute another model or agent. ${d.scope==='read only'?'Read only. ':''}Only accept work within this job: ${d.job}`:d?`Assign to ${d.name} (${d.id}).`:''
    if(!t.desk||d)button(bar,'Copy assignment',()=>copy([route,t.name,t.conditions,t.dependency&&'After: '+t.dependency].filter(Boolean).join('\n')))
    button(bar,t.done?'Reopen':'Done',()=>{t.done=!t.done;return persist()})
    if(i)button(bar,'Move up',()=>{tasks.splice(i,1);tasks.splice(i-1,0,t);return persist()})
    button(bar,'Remove',()=>{tasks.splice(i,1);return persist()})
  })
}
function totals(events,since){
  const last=new Map(),intervals=[]
  let waiting=0,turns=0
  for(const e of events){
    if(e.type!=='signal')continue
    const key=JSON.stringify([e.harness,e.session]),prior=last.get(key)
    if(e.time>=since){
      if(e.turn&&(!prior||prior.status!=='working'||e.harness==='OpenCode'))turns++
      if(prior){
        const start=Math.max(since,prior.time)
        if(prior.status==='working')intervals.push([start,Math.min(e.time,prior.time+300000)])
        if(prior.status==='blocked')waiting+=e.time-start
      }
    }
    last.set(key,e)
  }
  let end=0,active=0,combined=0
  for(const [a,b] of intervals.sort((x,y)=>x[0]-y[0])){
    combined+=Math.max(0,b-a);active+=Math.max(0,b-Math.max(a,end));end=Math.max(end,b)
  }
  return {active,combined,waiting,turns}
}
function usage(){
  hint('Observed intervals between signals, capped at five minutes of silence. Project time merges overlaps. These are estimates, not billable hours.')
  const rows=[['Days','Active seconds','Agent seconds','Wait seconds','Turns']]
  for(const days of [1,7,30]){
    const t=totals(room.events,Date.now()-days*86400000)
    card(`Last ${days}d`,`${t.turns} turns`,`${duration(t.active)} active · ${duration(t.combined)} combined · ${duration(t.waiting)} waiting`)
    rows.push([days,t.active/1000,t.combined/1000,t.waiting/1000,t.turns])
  }
  button(row(),'Download CSV',()=>download('activity.csv',rows.map(r=>r.join(',')).join('\r\n')))
  title('Completed orders · elapsed time')
  for(const p of posts.filter(p=>p.kind==='complete')){
    const root=posts.find(r=>r.thread===p.thread&&r.order_id===p.order_id&&r.kind==='order')
    if(root)actions(card(root.body,duration(p.time-root.time),p.body),p)
  }
}
function deskView(){
  const items=posts.filter(p=>p.agent===deskID)
  title('Desk history · '+deskID)
  if(!items.length)hint('No orders from this desk yet.')
  for(const p of items.slice(0,20)){
    const c=card(p.body,p.status,[fmt(p.time),fileList(p)].filter(Boolean).join(' · '))
    const matches=room.events.filter(e=>e.order&&e.order===p.order_id&&e.thread===p.thread)
    for(const check of matches.filter(e=>e.type==='check'))element('p',c,check.name+' · '+check.status)
    if(matches.length>1)element('small',c,'Order span: '+duration(matches.at(-1).time-matches[0].time))
    actions(c,p)
  }
}
function alerts(){
  const p=room.prefs
  title('Project notifications')
  const line=row()
  const enabled=input(line,'Windows tray alerts','','checkbox')
  enabled.checked=p.alerts!==false;element('span',line,'Windows tray alerts')
  hint('Quiet hours in local time · equal hours disable the quiet period.')
  const hours=row()
  const start=input(hours,'Start hour',p.quietStart??0,'number'),end=input(hours,'End hour',p.quietEnd??0,'number')
  hint('Optional phone alerts via ntfy.sh. Use a private random topic (16–64 letters, digits, - or _). Only a generic notification is sent. Anyone with the topic can subscribe.')
  const phone=input(row(),'Leave blank for local only',p.phone||'','password')
  const bar=row()
  button(bar,'Save preferences',async()=>{
    if(phone.value&&!/^[a-zA-Z0-9_-]{16,64}$/.test(phone.value))throw Error('Invalid topic.')
    if(![start,end].every(el=>Number.isInteger(+el.value)&&+el.value>=0&&+el.value<24))throw Error('Hours must be 0–23.')
    await prefs({alerts:enabled.checked,quietStart:+start.value,quietEnd:+end.value,offset:new Date().getTimezoneOffset(),phone:phone.value})
    alertsToggle.checked=enabled.checked;message.textContent='Preferences saved.'
  })
  button(bar,p.snooze>Date.now()?'Resume alerts':'Snooze 1 hour',async()=>{await prefs({snooze:p.snooze>Date.now()?0:Date.now()+3600000});await open('alerts')})
  title('Recent requests and completions')
  for(const e of room.events.filter(e=>e.alert).reverse().slice(0,20))actions(card(fmt(e.time),e.status,e.message),e)
}
window.roomAlerts=async value=>{
  if(room.project!==data.project){
    const info=await loadOverview()
    if(data.project&&data.project!==info.project)throw Error('Project changed. Try again.')
    room=info
  }
  await prefs({alerts:value})
}
const bell=document.createElement('button')
bell.id='notifications-btn'
bell.type='button'
bell.setAttribute('aria-label','Mute notifications for all projects')
muteBtn.before(bell)
let muted=true,muteRevision=0
function showMute(value){
  muted=value
  bell.setAttribute('aria-pressed',String(muted))
  bell.title=(muted?'Unmute':'Mute')+' notifications for all projects'
  bell.innerHTML=icon(muted?'bellOff':'bell')
}
bell.disabled=true
showMute(true)
bell.onclick=async()=>{
  bell.disabled=true
  muteRevision++
  try{
    const saved=await api('mute',{muted:!muted})
    showMute(saved.muted)
  }catch(e){window.alert(e.message)}
  finally{muteRevision++;bell.disabled=false}
}
window.roomQuiet=()=>{
  if(muted)return true
  const {quietStart:a,quietEnd:b,snooze}=room.prefs,hour=new Date().getHours()
  return snooze>Date.now()||(a<=b?hour>=a&&hour<b:hour>=a||hour<b)
}
const scenesDemo=[
  ['Idle','idle','Waiting for the next assignment.'],['Coding','working','Updating the inventory screen.'],
  ['Handoff','working','Sending the layout to QA.'],['Approval','blocked','May I have approval to run the integration suite?'],
  ['Failed check','failed','Search did not find the new project.'],['Retry','working','Checking search again.'],
  ['Passed','done','All nine checks passed.'],['Disconnected','disconnected','Connection lost · no recent signal.'],
  ['File conflict','blocked','Two desks are editing main.rs.'],['New artwork','done','The evening room is ready.'],
  ['Morning recap','done','Three orders finished · one needs input.'],['Build ready','done','The Windows build is ready.']
]
function practice(){
  if(sample)return
  panel.close()
  const ui=$('practice')
  practiceState={chosen,scale,x,y,breaks}
  sample=true;breaks=false;document.body.classList.add('practicing')
  for(const node of document.querySelectorAll('#viewport,.hud,#room-tools,#chat-drawer'))node.inert=true
  ui.hidden=false;ui.replaceChildren()
  let index=0,timer,playing=false
  const top=row(ui)
  element('b',top,'PRACTICE · local only')
  const exit=button(top,'Exit',leave)
  const view=element('div',ui,'','crt')
  const controls=row(ui)
  const pick=select(controls,'Demo scene',scenesDemo.map(d=>d[0]),v=>show(scenesDemo.findIndex(d=>d[0]===v)))
  const play=button(controls,'Play',()=>{
    playing=!playing
    syncPlayback()
  })
  function syncPlayback(){
    clearInterval(timer)
    timer=playing&&!document.hidden?setInterval(()=>show(index+1),3200):null
    play.textContent=playing?'Pause':'Play'
  }
  function pause(){playing=false;syncPlayback()}
  button(controls,'Next',()=>show(index+1))
  button(controls,'Reset',()=>{pause();show(0)})
  button(controls,'Chime',()=>playSfx('done'))
  button(controls,'Dialogue',async()=>{
    await $('voice-test').onclick()
    if(sample)view.textContent=$('voice-result').textContent
  })
  element('small',ui,'Sample results only. No commands or approvals are sent.')
  function show(n){
    index=n%scenesDemo.length
    const [label,state,line]=scenesDemo[index]
    pick.value=label;view.textContent=''
    const sprite=element('i',view,'','signal-sprite')
    sprite.style.backgroundPosition=`${[3,6,5,0,1,3,2,7,1,5,0,4][index]*100/7}% 0`
    view.append(`${label} · ${line}`)
    demo.forEach((d,i)=>{
      d.status=i%6===2?state:i%6===1&&[2,8].includes(index)?'working':'idle'
      d.events=[{time:Date.now(),status:d.status,text:line}]
    })
    choose(2+6*floor())
  }
  function escape(e){if(e.key==='Escape')leave()}
  function leave(){
    pause();document.removeEventListener('keydown',escape)
    document.removeEventListener('visibilitychange',syncPlayback)
    sample=false;ui.hidden=true;document.body.classList.remove('practicing')
    for(const node of document.querySelectorAll('#viewport,.hud,#room-tools,#chat-drawer'))node.inert=false
    ;({chosen,scale,x,y,breaks}=practiceState)
    zoom(scale);draw();$('room-menu').focus()
  }
  document.addEventListener('keydown',escape)
  document.addEventListener('visibilitychange',syncPlayback)
  show(0);exit.focus()
}
let refreshTimer,refreshing=false,pendingAlert
function scheduleRefresh(immediate=false){
  clearTimeout(refreshTimer);refreshTimer=null
  if(document.hidden||refreshing)return
  const delay=panel.open&&page==='qa'?(resourcePrefs.slow?12000:2000):(resourcePrefs.slow?30000:6000)
  refreshTimer=setTimeout(refresh,immediate?0:delay)
}
function refreshSoon(){scheduleRefresh(true)}
async function refresh(){
  refreshTimer=null
  if(document.hidden||refreshing)return
  refreshing=true
  try{
    const revision=muteRevision
    const info=await loadOverview()
    if(data.project&&data.project!==info.project)return
    if(revision===muteRevision&&revision%2===0){
      showMute(info.muted)
      bell.disabled=false
    }
    const pending=info.sessions.filter(s=>s.status==='blocked').length
    const working=info.sessions.filter(s=>status(s)==='working').length
    const unread=info.events.filter(e=>e.alert&&e.time>(info.prefs.ack||0)).length
    $('room-count').textContent=pending?`${pending} blocked`:working?`${working} working`:''
    $('room-menu').classList.toggle('attention',pending>0)
    $('room-recap').classList.toggle('lit',unread>0)
    $('room-sessions').classList.toggle('lit',pending>0)
    showQASignal(info)
    if(panel.open&&!sample&&page==='qa'&&qaView?.project===info.project&&room.project===info.project){
      room=info
      qaView.update(info)
    }
    if(!panel.open&&!sample){
      room=info
      if(!$('settings').open)alertsToggle.checked=info.prefs.alerts??(localStorage.nightshiftAlerts!=='off')
      if(!document.hidden&&!document.querySelector('dialog[open]')){
        // The endpoint consumes the alert; keep it until the room can act on it.
        pendingAlert ||= await api('alert')
        if(pendingAlert&&!document.hidden&&!sample&&!document.querySelector('dialog[open]')&&(!data.project||data.project===info.project)){
          const target=pendingAlert
          pendingAlert=null
          if(target?.recap)await openDashboard('briefing')
          else await jump(target)
        }
      }
    }
  }catch{/* Offline: keep the last snapshot. */}
  finally{refreshing=false;scheduleRefresh()}
}
function syncVisibility(){
  document.body.classList.toggle('ns-hidden',document.hidden)
  if(resourcePrefs.text)renderMonitor()
  scheduleRefresh(true)
}
document.addEventListener('visibilitychange',syncVisibility)
syncVisibility()
window.dispatchEvent(new Event('ns-prefs-change'))
})()
