// Shared controls for the interactive studio. Live data stays outside the practice fixture.
;(()=>{
const panel=$('station'),body=$('station-body'),message=$('station-message')
const rooms={
  sessions:['Session screen','All projects, signals and waiting agents',379,63,48,48],
  memory:['Project notebook','Resume, decisions and handoff',220,134,29,20],
  qa:['QA bench','Test evidence and practice controls',457,199,59,46],
  recap:['Mail tray','While you were away and standup',224,271,44,38],
  files:['Art rail','Gallery, changes and local previews',71,182,39,56],
  usage:['Wall clock','Observed time and turns',108,95,21,24],
  queue:['Task queue','Plan the next assignment'],
  alerts:['Signals','Quiet hours, phone and alert history'],
  research:['Research notes','Sources, experiments and chapters'],
  board:['Blackboard','Orders, requests and work history'],
  library:['Library','Browse project Markdown'],
  practice:['Try the room','Rehearse with sample data']
}
let room={prefs:{},events:[],sessions:[]},posts=[],requests=[],page='',seq=0,deskID='',practiceState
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
  const marker={blocked:0,failed:1,passed:2,done:2,running:3,working:6,'No recent signal':7}[state]
  if(marker!=null)element('i',c,'','signal-sprite').style.backgroundPosition=`${marker*100/7}% 0`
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
async function api(route,payload){
  const r=await fetch('/api/room/'+route,payload?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({project:room.project,...payload})}:{})
  const j=await r.json().catch(()=>null)
  if(!r.ok)throw Error(j?.error||'Project changed or unavailable. Reopen this panel.')
  return j
}
async function prefs(values){
  await api('preferences',{values})
  Object.assign(room.prefs,values)
}
async function copy(text){
  await navigator.clipboard.writeText(text)
  message.textContent='Copied to clipboard.'
}
function download(name,text){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}))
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
  selectedThread=target.thread||'General'
  boardFilter='all';boardQuery=$('board-search').value=''
  const id=target.order||target.order_id
  if(id)openOrders.set(JSON.stringify([selectedThread,id]),true)
  renderThreads();renderBoard()
  const node=[...document.querySelectorAll('.order-card')].find(el=>el.dataset.order===id)
  node?.scrollIntoView({block:'center'});node?.querySelector('button').focus()
}
function actions(parent,p){
  const bar=row(parent)
  button(bar,'Open order',()=>jump(p))
  return bar
}
async function open(key){
  if(sample)return
  if(key==='practice')return practice()
  if(key==='board'||key==='library'){
    panel.close()
    if(key==='board')return openBoard()
    return openLibrary()
  }
  const ticket=++seq
  page=key;panel.dataset.page=key
  $('station-title').textContent=rooms[key]?.[0]||'Clubroom'
  panel.scrollTop=0;body.replaceChildren();message.textContent=''
  if(!panel.open)panel.showModal()
  if(key==='menu'){
    const grid=element('div',body,'','station-grid')
    for(const [id,[label,desc]] of Object.entries(rooms)){
      const b=button(grid,label,()=>open(id))
      element('small',b,desc)
    }
    return
  }
  hint('Opening…')
  try{
    const [info,board]=await Promise.all([api('overview'),fetch('/api/board').then(r=>r.json())])
    if(ticket!==seq||!panel.open)return
    room=info;posts=board.posts;requests=board.requests||[]
    body.replaceChildren()
    element('small',body,`${projectName(room.project)} · ${fmt(Date.now())}`)
    button(row(),'Refresh',()=>open(key))
    await ({sessions,memory:notebook,qa,recap,files,usage,queue,alerts,research:()=>notebook('research'),desk:deskView,reply})[key]()
  }catch(err){body.textContent=err.message}
}
for(const [id,[label,,left,top,w,h]] of Object.entries(rooms)){
  if(!w)continue
  const b=button($('world'),'',()=>open(id),'hotspot station-object')
  b.id='room-'+id;b.setAttribute('aria-label',label)
  b.style.cssText=`left:${(left-28)/5.2}%;top:${(top-5)/3.26}%;width:${w/5.2}%;height:${h/3.26}%`
  element('span',b,label,'obj-tag')
}
$('room-menu').onclick=()=>open('menu')
$('station-home').onclick=()=>open('menu')
$('station-close').onclick=()=>panel.close()
panel.onclose=()=>{seq++;page=''}
button(row($('guide-dialog').querySelector('article')),'Try the room',()=>{$('guide-dialog').close();practice()})
button(row($('voice-test').parentElement.parentElement),'Open QA bench',()=>{$('settings').close();open('qa')})
window.roomDesk=id=>button(row($('details')),'Files, checks & time',()=>{deskID=id;open('desk')})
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
  const filter=select(bar,'Status',['All','Needs attention','Working','Done'],render)
  const list=element('div',body)
  search.oninput=render
  function render(){
    list.replaceChildren()
    for(const s of room.sessions.sort((a,b)=>b.time-a.time)){
      const state=status(s)
      const conflict=s.file&&state==='working'&&room.sessions.some(t=>t!==s&&status(t)==='working'&&t.project===s.project&&t.file?.replaceAll('\\','/').toLowerCase()===s.file.replaceAll('\\','/').toLowerCase())
      const stuck=s.retries>=3&&state==='working'
      if(filter.value==='Needs attention'?!conflict&&!stuck&&!['blocked','No recent signal'].includes(state):filter.value!=='All'&&filter.value.toLowerCase()!==state)continue
      if(![s.project,projectName(s.project),s.harness,s.session,s.message].join(' ').toLowerCase().includes(search.value.toLowerCase()))continue
      const c=card(`${projectName(s.project)} · ${s.harness}`,state,s.message)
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
function qa(){
  const runs=room.events.filter(e=>e.type==='check').reverse()
  const groups=new Map()
  for(const run of runs){
    const key=JSON.stringify([run.thread,run.order,run.name])
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(run)
  }
  const latest=[...groups.values()].map(g=>g[0])
  element('div',body,latest.length?['passed','failed','running','skipped','unknown','cancelled','queued','not run'].map(k=>[latest.filter(t=>t.status===k).length,k]).filter(([n])=>n).map(pair=>pair.join(' ')).join(' · '):'LIVE  /  No reported checks yet','crt')
  button(row(),'Try the room',practice)
  for(const [first,...prior] of groups.values()){
    const c=card(first.name||'Check',first.status,first.evidence||(first.status==='unknown'?'Result unavailable':''))
    element('small',c,fmt(first.time)+(first.duration!=null?' · '+duration(first.duration):''))
    const bar=actions(c,first)
    if(first.command)button(bar,'Copy command',()=>copy(first.command))
    if(prior.length){
      const history=element('details',c)
      element('summary',history,'Previous signals · '+prior.length)
      for(const r of prior)element('p',history,`${fmt(r.time)} · ${r.status} · ${r.evidence}`)
    }
  }
  const cmds=posts.flatMap(p=>p.details.filter(d=>/^CMD: .*\b(test|pytest|vitest|jest)\b/i.test(d))).slice(0,8)
  if(cmds.length){
    title('Observed commands · no result inferred')
    for(const cmd of new Set(cmds))button(row(),cmd.slice(5)+' · Copy',()=>copy(cmd.slice(5)))
  }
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
function recap(){
  const until=Date.now(),since=room.prefs.ack||until-86400000
  const recent=posts.filter(p=>p.time>since&&p.time<=until)
  const done=recent.filter(p=>p.kind==='complete')
  const blocked=posts.filter(p=>p.kind==='order'&&p.status==='blocked')
  const images=[...new Set(recent.flatMap(p=>p.images))]
  title('While you were away')
  hint(`Since ${fmt(since)} · ${done.length} finished · ${blocked.length} blocked · ${new Set(recent.flatMap(editedFiles)).size} files · ${images.length} visuals`)
  thumbnails(body,images)
  for(const p of [...blocked,...done])actions(card(p.role,p.status,p.body),p)
  const bar=row()
  button(bar,'Mark as read',async()=>{await prefs({ack:until});await open('recap')})
  const standup=['Completed',...done.map(p=>p.body),'Needs attention',...blocked.map(p=>p.body),'Next',...(room.prefs.tasks||[]).filter(t=>!t.done).map(t=>t.name)].join('\n')
  button(bar,'Copy standup',()=>copy(standup))
  button(bar,'Export report',()=>download('standup.md',standup))
  const schedule=row()
  const at=input(schedule,'Morning reminder',room.prefs.morning||'','time')
  button(schedule,'Set daily reminder',async()=>{
    await prefs({morning:at.value,offset:new Date().getTimezoneOffset()})
    message.textContent=at.value?'Scheduled while Nightshift runs.':'Morning reminder disabled.'
  })
}
async function files(){
  const search=input(row(),'Search role, file or order')
  const gallery=element('div',body)
  function render(){
    gallery.replaceChildren()
    for(const p of posts){
      if(!p.images.length&&!editedFiles(p).length)continue
      if(![p.role,p.body,p.order_id,...p.details,...p.images].join(' ').toLowerCase().includes(search.value.toLowerCase()))continue
      const c=card(`${p.role} · ${fmt(p.time)}`,'',fileList(p))
      gallery.append(c);thumbnails(c,p.images);actions(c,p)
    }
    if(!gallery.children.length)element('p',gallery,'No matching files or visuals.')
  }
  search.oninput=render;render()
  const images=[...new Set(posts.flatMap(p=>p.images))]
  if(images.length>1){
    const compare=row()
    const pair=element('div',body,'','station-gallery')
    const update=()=>{pair.replaceChildren();thumbnails(pair,[left.value,right.value])}
    const left=select(compare,'Before',images,update),right=select(compare,'After',images,update)
    left.selectedIndex=1
    button(compare,'Compare',update)
  }
  const bar=row()
  const url=input(bar,'http://localhost:3000')
  button(bar,'Open local preview',()=>{
    const u=new URL(url.value)
    if(!['http:','https:'].includes(u.protocol)||!['localhost','127.0.0.1','[::1]'].includes(u.hostname))throw Error('Enter a local server URL.')
    window.open(u.href,'_blank','noopener,noreferrer')
  })
  title('Working tree')
  const git=await api('git')
  if(page!=='files')return
  element('pre',body,`${git.branch}\n${git.status||'No changes reported.'}\n${git.diff}`)
  if(git.branch)button(row(),'Save tracked changes as patch',async()=>{
    const saved=await api('checkpoint',{})
    const checkpoints=[{...saved,time:Date.now()},...(room.prefs.checkpoints||[])]
    await prefs({checkpoints});await open('files')
  })
  for(const item of room.prefs.checkpoints||[])hint(`${fmt(item.time)} · .nightshift/${item.path} · ${item.head.slice(0,8)}`)
}
function queue(){
  hint('Manual queue · copy an assignment to the connected chat when ready.')
  const tasks=room.prefs.tasks||[],form=row()
  const name=input(form,'Next task'),conditions=input(form,'Done when…'),dependency=input(form,'Depends on…')
  const persist=async()=>{await prefs({tasks});await open('queue')}
  button(form,'Add',async()=>{
    if(!name.value.trim())return
    tasks.push({name:name.value.trim(),conditions:conditions.value,dependency:dependency.value});await persist()
  })
  tasks.forEach((t,i)=>{
    const c=card(t.name,t.done?'done':`Priority ${i+1}`,[t.conditions,t.dependency&&'After: '+t.dependency].filter(Boolean).join(' · '))
    const bar=row(c)
    button(bar,'Copy assignment',()=>copy([t.name,t.conditions,t.dependency].filter(Boolean).join('\n')))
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
  if(room.project!==data.project)room=await api('overview')
  await prefs({alerts:value})
}
window.roomQuiet=()=>{
  const {quietStart:a,quietEnd:b,snooze}=room.prefs,hour=new Date().getHours()
  return snooze>Date.now()||(a<=b?hour>=a&&hour<b:hour>=a||hour<b)
}
const scenesDemo=[
  ['Idle','idle','Waiting for the next assignment.'],['Coding','working','Updating the inventory screen.'],
  ['Handoff','working','Sending the layout to QA.'],['Approval','blocked','May I run the integration suite?'],
  ['Failed check','blocked','Search did not find the new project.'],['Retry','working','Checking search again.'],
  ['Passed','done','All nine checks passed.'],['Disconnected','idle','Connection lost · no recent signal.'],
  ['File conflict','blocked','Two desks are editing main.rs.'],['New artwork','done','The evening room is ready.'],
  ['Morning recap','done','Three orders finished · one needs input.'],['Build ready','done','The Windows build is ready.']
]
function practice(){
  if(sample)return
  panel.close()
  const ui=$('practice')
  practiceState={chosen,scale,x,y,breaks}
  sample=true;breaks=false;document.body.classList.add('practicing')
  for(const node of document.querySelectorAll('#viewport,.hud,#room-menu,#chat-drawer'))node.inert=true
  ui.hidden=false;ui.replaceChildren()
  let index=0,timer
  const top=row(ui)
  element('b',top,'PRACTICE · local only')
  const exit=button(top,'Exit',leave)
  const view=element('div',ui,'','crt')
  const controls=row(ui)
  const pick=select(controls,'Demo scene',scenesDemo.map(d=>d[0]),v=>show(scenesDemo.findIndex(d=>d[0]===v)))
  const play=button(controls,'Play',()=>{
    if(timer)return pause()
    play.textContent='Pause';timer=setInterval(()=>show(index+1),3200)
  })
  function pause(){clearInterval(timer);timer=null;play.textContent='Play'}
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
    sample=false;ui.hidden=true;document.body.classList.remove('practicing')
    for(const node of document.querySelectorAll('#viewport,.hud,#room-menu,#chat-drawer'))node.inert=false
    ;({chosen,scale,x,y,breaks}=practiceState)
    zoom(scale);draw();$('room-menu').focus()
  }
  document.addEventListener('keydown',escape);show(0);exit.focus()
}
async function refresh(){
  try{
    const info=await api('overview')
    const pending=info.sessions.filter(s=>s.status==='blocked').length
    const working=info.sessions.filter(s=>status(s)==='working').length
    const unread=info.events.filter(e=>e.alert&&e.time>(info.prefs.ack||0)).length
    $('room-count').textContent=pending?`${pending} need you`:working?`${working} working`:unread?`${unread} updates`:'Room tools'
    $('room-menu').classList.toggle('attention',pending>0)
    $('room-recap').classList.toggle('lit',unread>0)
    $('room-sessions').classList.toggle('lit',pending>0)
    if(!panel.open&&!sample){
      room=info
      if(!$('settings').open)alertsToggle.checked=info.prefs.alerts??(localStorage.nightshiftAlerts!=='off')
      if(!document.querySelector('dialog[open]')){
        const target=await api('alert')
        if(target?.recap)await open('recap')
        else if(target)await jump(target)
      }
    }
  }catch{/* Offline: keep the last snapshot. */}
  setTimeout(refresh,6000)
}
refresh()
})()
