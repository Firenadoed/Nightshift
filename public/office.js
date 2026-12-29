const $=id=>document.getElementById(id)
const icons={
  camera:'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  volOn:'M11 5 6 9H3v6h3l5 4ZM15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12',
  volOff:'M11 5 6 9H3v6h3l5 4ZM22 9l-6 6M16 9l6 6',
  bell:'M6 9a6 6 0 0 1 12 0v4l2 4H4l2-4ZM10 20q2 3 4 0M12 2v1',
  bellOff:'M3 3l18 18M6 7v6l-2 4h13M9 4a6 6 0 0 1 9 5v4M10 20q2 3 4 0'
}
const icon=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" width="17" height="17" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`
const defaultRoster=[
  {id:'lead',name:'Club Lead',job:'Coordinates the research question, delegates to members, and synthesizes findings'},
  {id:'rrl',name:'RRL Searcher',job:'Searches related literature (RRL), papers, prior work, and citations'},
  {id:'exp',name:'Experimenter',job:'Writes experiment code, runs trials and ablations, and logs metrics'},
  {id:'verify',name:'Verifier',job:'Re-runs checks, verifies numbers, tests edge cases, and catches leaks or bugs'},
  {id:'critic',name:'Peer Reviewer',job:'Critiques methodology, checks claims against evidence, and flags gaps'},
  {id:'viz',name:'Visuals',job:'Creates charts, diagrams, comparison tables, and clean visual summaries'},
  {id:'method',name:'Methodologist',job:'Designs experimental methodology, hypotheses, and evaluation protocols'},
  {id:'data',name:'Data Curator',job:'Prepares datasets, checks splits, and prevents data leakage'},
  {id:'stats',name:'Statistician',job:'Runs statistical tests, confidence intervals, and error analysis'},
  {id:'writer',name:'Paper Writer',job:'Drafts structured reports, RRL sections, and clear summaries'},
  {id:'ops',name:'Lab Ops',job:'Manages environments, dependencies, reproducible scripts, and tooling'},
  {id:'archive',name:'Archivist',job:'Organizes notes, BibTeX citations, and experiment artifacts'}
]
const rosterList=()=>Array.isArray(data.roster)&&data.roster.length?data.roster:defaultRoster
const reservedDesk=d=>!!(d.model||['flash','pro'].includes(d.ag_model)||['job only','read only'].includes(d.scope))
const deskModels=d=>`OpenCode: ${d.model||'Inherit'} · Antigravity: ${{flash:'Flash',pro:'Pro'}[d.ag_model]||'Inherit'}`
const desk=i=>rosterList()[i]||defaultRoster[i]||{id:`desk${i+1}`,name:`Desk ${i+1}`,job:''}
const cast=[
  ['Komaro Michinoku','General affairs','Sleepy, earnest and brilliant at math. Saves half her anpan for Ume.',32,560],
  ['Ume Mizunoe','Secretary','A literary ace. Can proofread a speech in minutes but needs Komaro’s help with algebra.',23,460],
  ['Tan Otori','Public relations','A gifted tech whiz. He can get a prank trending before the council votes on it.',13,245],
  ['Hisako Kotobuki','President','A dependable athlete who can address the entire school more easily than she can ask Ume out.',15,330],
  ['Arisu Terui','Treasurer','Looks after everyone. Her politest smile usually means Tan owes her an explanation.',21,520],
  ['Ms. Hiratsuka','Faculty adviser','A laid-back biology teacher. Often late, but never forgets a promise to a student.',34,650]
]
// ABEMA character profiles. No verified measurement for the adviser.
const heights=[131,175,148,160,167,null]
const midnightCast=[
  ['Bocchi','Hitori Gotoh · Lead guitar','Practices quietly on the sofa. Ask for a solo and she might hide behind her sleeves.',19],
  ['Ryo','Ryo Yamada · Bass','Checks the bass line by ear. She insists the server fan is a little sharp.',23],
  ['Kita','Ikuyo Kita · Vocals and rhythm guitar','Turns mic checks into mini concerts and gets everyone together for photos.',22],
  ['Nijika','Nijika Ijichi · Drums','Keeps rehearsal moving with a pair of sticks and an enthusiastic count-in.',20],
  ['Aoba','Aoba Suzukaze · Character artist','Sketches new characters between rehearsals, always in her favorite blue slippers.',18],
  ['Mei','Vocals · Researcher','Writes lyrics until dawn with a mug of coffee and the club’s black cat.',28]
]
const character=i=>i>=6?midnightCast[i%6]:cast[i%6]
const stature=j=>floor()?[1,.97,.95,1.01,.95,.99][j]:(heights[j]??160)/160
const tasks=['Coordinate the ablation study plan','Search 2024–2026 papers on RAG faithfulness','Run baseline vs proposed benchmark','Verify test split for data leakage','Review methodology for confounders','Plot accuracy vs latency curve','Draft evaluation protocol','Clean and deduplicate corpus','Compute bootstrap confidence intervals','Draft RRL comparison table','Pin Python environment requirements','Export BibTeX citations']
const examples=['Reviewed the current findings.','Checking the next step against the club roster.','Opened the workspace and loaded the task.']
const demo=defaultRoster.map((d,i)=>{
  const status=['working','working','working','blocked','idle','working'][i%6]
  return {status,events:[status==='blocked'?'Waiting for review before continuing.':status==='idle'?'Paused after the last check.':tasks[i],...examples].map((text,j)=>({status:j?'working':status,text,time:Date.now()-1000*(12+i*7+93*j)}))}
})
let sample=false
let data={},online=false,chosen=0,scale=1,x=0,y=0,drag,defaultClubMd=''
const seatNodes=[]
// Seat centers and walking origins in the 520×326 council room.
// Keep desk IDs stable when moving the cast between pieces of furniture.
const seats=[
  [278,145],[336,166],[382,226],
  [174,129],[173,201],[242,230]
]
const floor=()=>Math.floor(chosen/6)
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const trim=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s
const agent=i=>sample?demo[i]:data.office?.[desk(i).id]||{status:'idle',events:[]}
const statusLabels={
  idle:'Idle',working:'Working',blocked:'Blocked',limited:'Usage limit',
  disconnected:'Disconnected',failed:'Failed',interrupted:'Interrupted',done:'Done',note:'Note'
}
const statusLabel=status=>Object.hasOwn(statusLabels,status)?statusLabels[status]:'Unknown'
const name=i=>desk(i).name
const tagName=i=>trim(name(i),18)
const pad=n=>String(n).padStart(2,'0')
const avatar=i=>`<img class="portrait" src="avatar${i%12}.png" alt="">`
for(let k=0;k<6;k++){const img=new Image();img.src=`avatar${k}.png`}
const format=t=>new Date(t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',second:'2-digit'})
const formatShortTime=t=>new Date(t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})
const formatDateTime=t=>{
  const d=new Date(t)
  return d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})+' · '+formatShortTime(t)
}
const dayLabel=t=>{
  const d=new Date(t),nowD=new Date()
  const key=x=>`${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`
  const dateStr=d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
  if(key(d)===key(nowD))return `Today · ${dateStr}`
  const y=new Date(nowD);y.setDate(y.getDate()-1)
  if(key(d)===key(y))return `Yesterday · ${dateStr}`
  return dateStr
}
const isCheckInPost=p=>{
  const dets=Array.isArray(p.details)?p.details:[]
  const imgs=Array.isArray(p.images)?p.images:[]
  if(dets.length||imgs.length)return false
  const b=String(p.body||'').toLowerCase()
  return b.startsWith('joined the club session')
    ||b.startsWith('checked in ')
    ||b.startsWith('connected from ')
    ||b.startsWith('just hopped into the clubroom')
    ||b==='connected via /nightshift'
    ||b==='session disconnected'
    ||b.startsWith('passed the next task over to ')
    ||b.startsWith('asked ')&&b.includes(' to handle the next part')
    ||b.startsWith('handed off a piece of work to ')
    ||b.startsWith('taking over as ')
    ||b.startsWith('picked up the ')&&b.includes(' assignment')
    ||b.startsWith('jumping in as ')
    ||b.startsWith('delegating to ')
    ||b.startsWith('assigned: ')
}
const detailSummaryLabel=dets=>{
  const files=dets.filter(d=>d.startsWith('FILE: ')).length
  const cmds=dets.filter(d=>d.startsWith('CMD: ')).length
  const parts=[]
  if(files)parts.push(`${files} ${files===1?'file':'files'}`)
  if(cmds)parts.push(`${cmds} ${cmds===1?'cmd':'cmds'}`)
  const other=dets.length-files-cmds
  if(other&&!parts.length)parts.push(`${other} ${other===1?'detail':'details'}`)
  return parts.join(' · ')||`${dets.length} details`
}

// Only use displayed task titles and known action labels, never tool arguments.
function workLine(a,facts={}){
  if(a.status!=='working')return ''
  const e=a.events.find(event=>event.text!=='Tool call returned')
  if(!e||e.status!=='working')return ''
  const text=e.text
  const actions=[
    [/^(editing|writing|patching)\b/i,'editing project files'],
    [/^(reading a web|browsing the web)/i,'checking web pages'],
    [/^(searching|finding|reviewing|reading).*\b(papers|literature|rrl|studies)\b/i,'looking through research papers'],
    [/^reading\b/i,'reading project files'],
    [/^searching online/i,'searching the web'],
    [/^(searching|finding files|looking for)/i,'searching the project'],
    [/^(running|terminal:).*\b(tests?|pytest|vitest|testing)\b/i,'running tests'],
    [/^(running|terminal:).*\b(build|compile|compiling)\b/i,'building the project'],
    [/^(running a command|using the terminal|terminal:)/i,'running a command'],
    [/^delegating to /i,'handing off part of the task'],
    [/^messaging a club member/i,'checking in with the team'],
    [/^reporting back/i,'reporting back to the lead']
  ]
  const goal=e.goal||(/^Step: /.test(text)?text.slice(6):'')
  const method=text===goal?'':actions.find(([pattern])=>pattern.test(text))?.[1]
  facts.goal=trim(goal,54)
  facts.method=method||''
  if(goal)return `I’m working on “${facts.goal}”${method?' by '+method:''}.`
  if(method)return `I’m ${method}.`
  if(/^command exited with code -?[1-9]/i.test(text))return 'My command returned an error.'
  return ''
}
const talk=$('work-talk')
const voice=$('local-voice')
voice.checked=localStorage.nightshiftVoice!=='off'
voice.onchange=()=>{localStorage.nightshiftVoice=voice.checked?'on':'off'}
const memory=new Map()
async function phrase(seat,facts,key){
  if(!voice.checked||!data.connections?.local_voice||(!facts.goal&&!facts.method))return ''
  try{
    const response=await fetch('/api/voice',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({seat,...facts,previous:memory.get(key)?.line}),signal:AbortSignal.timeout(9000)})
    return (await response.json()).line||''
  }catch{return ''}
}
$('voice-install').onclick=async()=>{
  const btn=$('voice-install'),out=$('voice-result')
  btn.disabled=true;out.textContent='Starting offline voice download…'
  try{
    const r=await fetch('/api/voice/install',{method:'POST'})
    const j=await r.json().catch(()=>({}))
    if(!r.ok||!j.ok)throw Error(j.error||`HTTP ${r.status}`)
  }catch(e){
    out.textContent=`Download failed: ${e.message}`
    btn.disabled=false
  }
}
$('voice-test').onclick=async()=>{
  const button=$('voice-test'),out=$('voice-result'),j=chosen%6
  button.disabled=true
  out.textContent='Preparing sample…'
  const line=await phrase(j,{goal:'Literature review',method:'looking through research papers'},'sample')
  if(line)memory.set('sample',{line})
  out.textContent=`${line?'SmolLM2':'Template'} · ${name(chosen)}: ${line||'I’m working on “Literature review” by looking through research papers.'}`
  button.disabled=false
}
talk.checked=localStorage.nightshiftTalk!=='off'
const speech=document.createElement('span')
speech.className='reply work-speech'
let speechTimer,lastLine='',lastSpoken=0
talk.onchange=()=>{
  localStorage.nightshiftTalk=talk.checked?'on':'off'
  if(!talk.checked)speech.remove()
}
async function announce(old){
  if(!talk.checked||sample||document.hidden||motionPausedAt!==null||!old.office)return
  const now=Date.now()
  for(let j=0;j<6;j++){
    const i=floor()*6+j,a=agent(i),latest=a.events[0]
    const prior=old.office[desk(i).id]?.events[0]
    if(!latest||now-latest.time>15000||prior?.time===latest.time&&prior.text===latest.text)continue
    const facts={},line=workLine(a,facts),key=desk(i).id
    if(!line||now-lastSpoken<5000||lastLine===j+line&&now-lastSpoken<30000)continue
    lastLine=j+line;lastSpoken=now
    const useModel=now-(memory.get(key)?.time||0)>=30000
    const generated=useModel?await phrase(j,facts,key):''
    if(useModel)memory.set(key,{time:now,line:generated})
    if(!talk.checked||sample||document.hidden||motionPausedAt!==null||!online||lastSpoken!==now||
       Math.floor(i/6)!==floor()||desk(i).id!==key||workLine(agent(i))!==line) return
    speech.textContent=name(i)+': '+(voice.checked&&generated||line)
    speech.dataset.desk=key
    seatNodes[j].node.append(speech)
    clearTimeout(speechTimer)
    speechTimer=setTimeout(()=>speech.remove(),6500)
    return
  }
}

function choose(i,openDetails=false){
  if(floor()!==Math.floor(i/6))zoom(1,true)
  chosen=i
  draw()
  if(openDetails&&!$('agent-dialog').open){
    renderDetails()
    $('agent-dialog').showModal()
  }
}

const activeMode=()=>data.club_mode==='coding'?'coding':'research'
const floorTitle=(f,mode=activeMode())=>f?'Midnight Studio':mode==='coding'?'Code club':'Research club'

function draw(){
  const f=floor(),mode=activeMode()
  if(speech.isConnected&&(sample||!seatNodes.some(({node},j)=>
    node===speech.parentNode&&desk(f*6+j).id===speech.dataset.desk&&agent(f*6+j).status==='working')))speech.remove()
  const floorLabel=floorTitle(f,mode)
  $('mode-research').classList.toggle('on',mode==='research')
  $('mode-coding').classList.toggle('on',mode==='coding')
  $('cm-research').classList.toggle('on',mode==='research')
  $('cm-coding').classList.toggle('on',mode==='coding')
  $('cf-0').textContent=`Floor 1 · ${floorTitle(0,mode)}`
  $('cf-1').textContent=`Floor 2 · ${floorTitle(1,mode)}`
  $('floor-tag').textContent=`Floor ${f+1} → ${2-f}`
  $('recess-tag').textContent=stillOffice()?'Recess paused by display settings':breaks?'Pause recess':'Start recess'
  $('obj-recess').disabled=stillOffice()
  $('world').style.setProperty('--room',f?'url(midnight-studio.png)':'url(studio0.png)')
  $('world').dataset.floor=f
  // Seats are built once and updated in place so CSS animations don't reset.
  if(!seatNodes.length){
    for(let j=0;j<6;j++){
      const node=document.createElement('button')
      const [x,y]=seats[j]
      node.className='seat '+(j<3?'far ':'near ')+'idle'
      node.dataset.place=['meeting','meeting','studio','president','meeting','meeting'][j]
      node.style.left=x/5.2+'%'
      node.style.top=y/3.26+'%'
      node.style.setProperty('--column',`${j*20}%`)
      node.style.setProperty('--stature',stature(j))
      node.style.setProperty('--offset',`${-j*.19}s`)
      node.innerHTML=`<span class="laptop"></span><span class="member"></span><span class="work-pill"><span class="dots"><i></i><i></i><i></i></span><span class="wp-text"></span></span><span class="tag"><i></i><span></span></span>`
      node.onclick=()=>choose(j+6*floor(),true)
      $('world').append(node)
      seatNodes.push({node,name:node.querySelector('.tag span'),wp:node.querySelector('.wp-text')})
    }
  }
  syncRecess()
  let count=0
  for(let j=0;j<6;j++){
    const i=j+6*f,a=agent(i)
    const wandering=resting[j].isConnected||trips.some(t=>t.id===i)
    const state=`${a.status}${chosen===i?' selected':''}${wandering?' wandering':''}`
    const node=seatNodes[j].node
    node.style.setProperty('--stature',stature(j))
    node.className='seat '+(j<3?'far ':'near ')+state
    node.dataset.marker=/approval|input|permission/i.test(a.events[0]?.text||'')?'approval':'blocked'
    node.title=`${name(i)}: ${statusLabel(a.status)}`
    node.setAttribute('aria-label',node.title)
    seatNodes[j].name.textContent=tagName(i)
    if(a.status==='working'){
      const raw=a.events[0]?.text||'Working'
      seatNodes[j].wp.textContent=raw.replace(/^Working on:\s*/i,'').slice(0,32)
    }
    count+=Number(a.status==='working')
  }
  const remote=Array.from({length:6},(_,j)=>agent((1-f)*6+j)).filter(a=>a.status==='blocked').length
  $('count').textContent=`${floorLabel} · F${f+1} ${count}/6 working${remote?` · F${2-f}: ${remote} blocked`:''}`
  const bc=data.board_items??data.board_count??0
  $('board-count').textContent=String(bc)
  $('board-tag').textContent='Club Board'

  if($('agent-dialog').open)renderDetails()
  drawConnections()
  scheduleMotion()
}

let detailsKey
function renderDetails(){
  const a=agent(chosen),ev=a.events,d=desk(chosen),scene=queue[chosen][0]
  const runtime=sample?null:window.nsRuntime?.(d.id)
  const actual=typeof runtime?.model==='string'?runtime.model:''
  const assigned=d.model||''
  // A provider/model ID must be identical; tiers and variants aren't inferred.
  const reported=actual+(runtime?.variant?`#${runtime.variant}`:'')
  const [assignedModel,assignedVariant]=assigned.split('#')
  const match=actual.includes('/')&&actual===assignedModel&&(!assignedVariant||assignedVariant===runtime?.variant)
  const key=JSON.stringify([chosen,sample,a,d,scene,runtime,match,stillOffice()])
  if(key===detailsKey)return
  detailsKey=key
  const sub=!sample&&a.label&&a.label!==d.name?` · ${a.label}`:` · ${d.id}`
  const work=sample?'':workLine(a)
  $('details').innerHTML=`<div class="profile">${avatar(chosen)}<div><h3>${esc(name(chosen))}</h3><div class="row"><span class="badge ${esc(a.status)}"><i></i>${statusLabel(a.status)}</span><span class="meta">Desk ${pad(chosen+1)}${esc(sub)}</span></div></div></div>
  ${d.job?`<h4>CLUB JOB</h4><p class="job-line">${esc(d.job)}</p>`:''}
  ${reservedDesk(d)?`<p class="job-line">${d.scope==='read only'?'Read only':'Job only'}</p>`:''}
  <h4>MODEL</h4>
  <dl class="desk-models">
    <dt>Assigned OpenCode</dt><dd>${esc(assigned||'Inherit lead model')}</dd>
    <dt>Assigned Antigravity</dt><dd>${{flash:'Flash',pro:'Pro'}[d.ag_model]||'Inherit lead tier'}</dd>
    <dt>Reported runtime</dt><dd>${esc(reported||'Not reported')}${match?'<span class="model-match"><span aria-hidden="true">✓</span> Exact match</span>':''}
    ${actual&&Number.isFinite(runtime.time)&&runtime.time>0?`<small>Last seen ${esc(formatDateTime(runtime.time))}</small>`:''}</dd>
  </dl>
  <h4>${sample?'ASSIGNMENT':'LATEST SIGNAL'}</h4><p id="task"></p>
  ${work?`<p class="work-line">${esc(name(chosen))}: ${esc(work)}</p>`:''}
  <div class="bio"><b>${character(chosen)[0]}</b>${heights[chosen]?` · ${heights[chosen]} cm`:''}<br>${character(chosen)[1]}<p>${character(chosen)[2]}</p><button id="scene">▶ Play character scene</button></div>
  <div class="feed"><h2>${icon('camera')} Work snapshots</h2></div>`
  $('scene').disabled=stillOffice()||!sample&&!canRest(chosen)
  if(!sample)window.roomDesk?.(d.id)
  $('scene').textContent=`▶ ${sceneSets[chosen][scene][0]} · Play scene`
  $('scene').onclick=()=>{
    $('agent-dialog').close()
    trips.forEach(stopTrip);trips=[]
    startTrip(performance.now(),chosen%6)
  }
  $('task').textContent=sample?d.name+' · '+tasks[chosen]:ev[0]?.text||'No activity reported yet.'
  if(!ev.length){
    const p=document.createElement('p')
    p.textContent=chosen===0?'Waiting for /nightshift. Invoke /nightshift in Antigravity or OpenCode to connect a session here.':'Delegates matching '+d.name+' ('+d.id+') appear here automatically, or POST to /api/status.'
    $('details').append(p)
  }
  for(const e of ev){
    const item=document.createElement('div')
    item.className='item '+e.status
    item.innerHTML=`<i></i><div class="row">${statusLabel(e.status)}<time>${format(e.time)}</time></div><p></p>`
    item.lastChild.textContent=e.text;$('details').append(item)
  }

}

function drawConnections(){
  const opted=data.connections?.opted_in||0
  const ocActive=!!data.connections?.opencode_active
  const apiActive=!!data.connections?.api_active
  const plugin=!!data.connections?.plugin
  const pluginStatus=data.connections?.plugin_status
  const update=pluginStatus==='outdated'||pluginStatus==='unreadable'
  const reload=pluginStatus==='current'&&data.connections.plugin_last_protocol!==null&&
    data.connections.plugin_last_protocol!==data.connections.plugin_expected_protocol
  const activeNames=[opted?'Antigravity':'',ocActive?'OpenCode':'',apiActive?'API':''].filter(Boolean)
  const connState=sample?'#bba5ff':!online?'#ffb363':activeNames.length?'#63e7bc':'#a894ff'
  $('signal').textContent=sample?'Demo · Connections':!online?'Offline · Connections':data.connections?.storage_error?'Save failed':update?'Connector update available':reload?'Reload OpenCode':activeNames.length?activeNames.join(' + '):'Connect a tool'
  const receipt=data.connections?.last_receipt
  $('receipt').textContent=data.connections?.storage_error||`${data.project==='global'?'Global · opt in each conversation':'Project · matching folders connect automatically'} · ${receipt?'Last receipt '+new Date(receipt).toLocaleTimeString():'No receipt yet'} · ${data.connections?.ignored||0} ignored`
  $('obj-connect').style.setProperty('--state',connState)

  const sk=data.connections?.skills||{}
  renderProjectSelect()
  const hasVoice=!!data.connections?.local_voice
  const vi=data.connections?.voice_install||{state:'idle',message:''}
  voice.disabled=!hasVoice
  $('voice-state').textContent=hasVoice?'Local CPU · SmolLM2 135M':vi.state==='installing'?'Downloading…':'Template fallback · model not installed'
  const viBtn=$('voice-install')
  viBtn.hidden=hasVoice
  viBtn.disabled=vi.state==='installing'
  viBtn.textContent=vi.state==='installing'?'Downloading…':'Download offline voices (~122 MB)'
  if(vi.message&&(vi.state==='installing'||vi.state==='error'||(vi.state==='done'&&!$('voice-result').textContent.includes('SmolLM2')))){
    $('voice-result').textContent=vi.message
  }
  $('skills-status').textContent=(sk.antigravity&&sk.opencode&&sk.hooks)?'Synced · Hooks active':(sk.antigravity&&sk.opencode)?'Synced · Click to add hooks':'Needs sync'
  if($('guide-sync-state')){
    $('guide-sync-state').textContent=(sk.antigravity&&sk.opencode&&sk.hooks)?'✓ Ready (Hooks active)':'Click Sync below'
    const pName=data.project&&data.project!=='global'?(data.projects||[]).find(p=>p.path===data.project)?.name||data.project:'Global club'
    $('guide-proj-state').textContent=`${pName} · ${data.club_mode==='coding'?'Coding':'Research'}`
    $('guide-conn-state').textContent=activeNames.length?`Connected: ${activeNames.join(' + ')}`:'0 connected (waiting for /nightshift)'
  }
  $('h-ag').className='harness-pill '+(opted?'active':data.connections?.folders?'ready':'')
  $('ag').textContent=opted?`Connected (${opted} ${opted===1?'session':'sessions'})`:(data.connections?.folders?'Standby · run /nightshift':'Waiting for /nightshift')
  $('h-oc').className='harness-pill '+(ocActive?'active':plugin?'ready':'')
  $('oc').textContent=update?'Update available · install the bundled connector':reload?'New file installed · run /reload in OpenCode':
    ocActive?'Connected via /nightshift':plugin?'Plugin ready · run /nightshift':'Not installed'
  $('oc-badge').textContent=update?'Update available':reload?'Reload needed':plugin?'Installed':'Not installed'
  $('h-api').className='harness-pill '+(apiActive?'active':'')
  $('h-api-state').textContent=apiActive?'Receiving updates':'Idle'
  const sc=$('session-chips')
  sc.replaceChildren()
  for(const s of (data.connections?.sessions||[])){
    const chip=document.createElement('span')
    chip.className='session-chip'
    chip.innerHTML=`<span>Antigravity · #${esc(s.thread||'General')}</span><button type="button" title="Detach this chat">× Detach</button>`
    chip.querySelector('button').onclick=async()=>{
      await fetch('/api/session/detach',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({harness:'antigravity',session:s.id,project:data.project})})
    }
    sc.append(chip)
  }
  $('oc-connect').textContent=update?'Update plugin':plugin?'Reinstall plugin':'Connect OpenCode'
  $('oc-disconnect').hidden=!plugin
}

function zoom(value,reset=false){
  scale=Math.min(2,Math.max(.75,value))
  if(reset||scale<=1)x=y=0
  const w=$('world')
  const clamp=(a,b)=>Math.max(-b,Math.min(b,a))
  x=clamp(x,w.clientWidth*(scale-1)/2||0);y=clamp(y,w.clientHeight*(scale-1)/2||0)
  if(scale<1)x=y=0
  w.style.transform=`translate(${x}px,${y}px) scale(${scale})`
  $('reset').textContent=Math.round(scale*100)+'%'
  $('plus').disabled=scale>=2;$('minus').disabled=scale<=.75
}

let clubDraft=[],clubFloor=0,clubMode='visual'

function cleanCell(s){return String(s||'').replace(/\|/g,'/').replace(/\r?\n/g,' ').trim()}
function slugId(s,i){
  const v=String(s||'').toLowerCase().replace(/[^a-z0-9_-]+/g,'').slice(0,24)
  return v||`desk${i+1}`
}
function parseClubTable(md){
  const out=[],seen=new Set()
  for(const line of String(md||'').split(/\r?\n/)){
    const t=line.trim()
    if(!t.startsWith('|'))continue
    const cells=t.replace(/^\||\|$/g,'').split('|').map(c=>c.trim())
    if(cells.length<4||cells.every(c=>/^[-:\s]+$/.test(c)))continue
    const [idRaw,nameRaw,kwRaw,jobRaw]=cells.length>=5?[cells[1],cells[2],cells[3],cells[4]]:[cells[0],cells[1],cells[2],cells[3]]
    if(['id','desk id'].includes(idRaw.toLowerCase())||nameRaw.toLowerCase()==='name')continue
    const id=slugId(idRaw.replace(/`/g,''),out.length)
    const name=nameRaw.replace(/^\*+|\*+$/g,'').trim()
    if(!name||seen.has(id))continue
    seen.add(id)
    out.push({id,name,keywords:kwRaw.split(',').map(k=>k.replace(/`/g,'').trim()).filter(Boolean),job:jobRaw.trim(),model:(cells[5]||'').replace(/`/g,''),scope:(cells[6]||'').toLowerCase(),ag_model:(cells[7]||'inherit').replace(/`/g,'').toLowerCase()})
    if(out.length>=12)break
  }
  return out.length?out:defaultRoster.map(d=>({id:d.id,name:d.name,keywords:[d.id],job:d.job}))
}
function buildClubMd(list,baseMd){
  const rows=list.map((d,i)=>`| ${pad(i+1)} | \`${slugId(d.id,i)}\` | ${cleanCell(d.name)||`Desk ${i+1}`} | ${cleanCell((d.keywords||[]).join(', '))} | ${cleanCell(d.job)} | ${cleanCell(d.model)} | ${d.scope==='read only'?'Read only':reservedDesk(d)?'Job only':'Flexible'} | ${cleanCell(d.ag_model)||'inherit'} |`)
  const table=['| Desk | ID | Name | Keywords | Job | OpenCode model | Scope | Antigravity |','| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |',...rows].join('\n')
  const src=String(baseMd||defaultClubMd||'')
  const lines=src.split(/\r?\n/)
  const first=lines.findIndex(l=>l.trim().startsWith('|'))
  if(first!==-1){
    let last=first
    while(last+1<lines.length&&lines[last+1].trim().startsWith('|'))last++
    return [...lines.slice(0,first),table,...lines.slice(last+1)].join('\n')
  }
  return `---\nname: nightshift\ndescription: Connect this session to the Nightshift Research Club and delegate tasks across the club roster.\n---\n\n# Nightshift Research Club\n\n## Club Roster\n\n${table}\n`
}
let rolePresets={},beforePreset
function applyRoles(assignments){
  beforePreset=structuredClone(clubDraft)
  $('club-undo').hidden=false
  for(const [idx,role] of assignments){
    // Desk IDs keep board history and queued assignments attached to the character.
    clubDraft[idx]={...role,keywords:[...role.keywords],id:clubDraft[idx]?.id||role.id}
  }
  renderClubCards()
  $('club-status').textContent=assignments.length===1?`${assignments[0][1].name} applied. Save to sync.`:'Both floors filled. Review the 11 roles before saving.'
}
$('club-team').onclick=()=>applyRoles(rolePresets[activeMode()].slice(0,11).map((role,i)=>[i+1,role]))
$('club-undo').onclick=()=>{
  clubDraft=beforePreset
  $('club-undo').hidden=true
  if(clubMode==='raw')$('club-md').value=buildClubMd(clubDraft,$('club-md').value)
  renderClubCards()
  $('club-status').textContent='Restored previous roster draft.'
}
function renderClubCards(){
  $('cf-0').classList.toggle('on',clubFloor===0)
  $('cf-1').classList.toggle('on',clubFloor===1)
  const box=$('club-cards')
  box.replaceChildren()
  const start=clubFloor*6
  for(let j=0;j<6;j++){
    const idx=start+j
    const d=clubDraft[idx]??={id:`desk${idx+1}`,name:`Desk ${idx+1}`,keywords:[],job:''}
    const card=document.createElement('div')
    card.className='member-card'
    card.innerHTML=`<div class="member-head">${avatar(idx)}<div><div class="desk-num">DESK ${pad(idx+1)}${idx===0?' · MAIN SESSION':''}</div><div class="meta">${esc(character(idx)[0])}</div></div></div>
      <div class="field"><label for="name-${idx}">Role name</label><input id="name-${idx}" class="in-name" type="text" value="${esc(d.name)}" placeholder="e.g. RRL Searcher"></div>
      <div class="field"><label for="job-${idx}">Job / Responsibilities</label><textarea id="job-${idx}" rows="2" class="in-job" placeholder="What this member does">${esc(d.job)}</textarea></div>
      ${idx?`<div class="profile-grid">
        <div class="field"><label for="scope-${idx}">Assignment</label><select id="scope-${idx}" class="in-scope"><option value="flexible">Flexible</option><option value="job only">Job only</option><option value="read only">Read only</option></select></div>
        <div class="field"><label for="ag-${idx}">Antigravity tier</label><select id="ag-${idx}" class="in-ag"><option value="inherit">Inherit</option><option value="flash">Flash</option><option value="pro">Pro</option></select></div>
        <div class="field" style="grid-column:1/-1"><label for="model-${idx}">OpenCode model</label>
          <select id="model-${idx}" class="in-model"></select>
          <input class="custom-model" aria-label="Custom OpenCode model ID" placeholder="provider/model or provider/model#variant" autocomplete="off" spellcheck="false" hidden>
        </div>
      </div>`:'<span class="club-hint">Set the lead model in your main chat.</span>'}
      <details class="adv"><summary>Advanced (ID &amp; keywords)</summary><div class="adv-grid">
        <div class="field"><label for="desk-id-${idx}">Desk ID</label><input id="desk-id-${idx}" class="in-id" type="text" value="${esc(d.id)}"></div>
        <div class="field"><label for="keywords-${idx}">Match keywords</label><input id="keywords-${idx}" class="in-kw" type="text" value="${esc((d.keywords||[]).join(', '))}" placeholder="comma, separated"></div>
      </div></details>`
    card.querySelector('.in-name').oninput=e=>{clubDraft[idx].name=e.target.value}
    card.querySelector('.in-job').oninput=e=>{clubDraft[idx].job=e.target.value.replace(/[\r\n]+/g,' ')}
    if(idx){
      const scope=card.querySelector('.in-scope'),model=card.querySelector('.in-model')
      const custom=card.querySelector('.custom-model')
      model.append($('club-models').content.cloneNode(true))
      const known=new Set([...model.options].map(o=>o.value))
      const extra=(data.connections?.models||[]).filter(id=>!known.has(id))
      if(extra.length){
        const group=document.createElement('optgroup')
        group.label='More from OpenCode'
        for(const id of new Set(extra))group.append(new Option(id,id))
        model.insertBefore(group,model.lastElementChild)
      }
      model.value=d.model||''
      if(model.selectedIndex<0){
        model.value='custom'
        custom.hidden=false
        custom.value=d.model
      }
      const ag=card.querySelector('.in-ag')
      ag.value=d.ag_model||'inherit'
      scope.value=d.scope==='read only'?'read only':reservedDesk(d)?'job only':'flexible'
      ag.onchange=()=>{
        d.ag_model=ag.value
        if(ag.value!=='inherit'&&scope.value==='flexible')scope.value=d.scope='job only'
      }
      scope.onchange=()=>{
        d.scope=scope.value
        if(d.scope==='flexible'){
          model.value=custom.value=d.model=''
          custom.hidden=true
          ag.value=d.ag_model='inherit'
        }
      }
      const updateModel=()=>{
        d.model=model.value==='custom'?custom.value.trim():model.value
        if(d.model&&scope.value==='flexible')scope.value=d.scope='job only'
      }
      model.onchange=()=>{
        custom.hidden=model.value!=='custom'
        if(!custom.hidden)custom.focus()
        updateModel()
      }
      custom.oninput=updateModel
      const preset=document.createElement('select')
      preset.className='role-preset'
      preset.setAttribute('aria-label',`Role preset for ${character(idx)[0]}`)
      preset.add(new Option('Apply preset…',''))
      for(const mode of [activeMode(),activeMode()==='coding'?'research':'coding']){
        const group=document.createElement('optgroup')
        group.label=mode==='coding'?'Coding':'Research'
        for(const role of rolePresets[mode]||[]){
          const option=new Option(role.name,`${mode}:${role.id}`)
          option.title=`${role.scope} · ${deskModels(role)}`
          group.append(option)
        }
        preset.append(group)
      }
      preset.onchange=()=>{
        if(!preset.value)return
        const [mode,id]=preset.value.split(':')
        applyRoles([[idx,rolePresets[mode].find(role=>role.id===id)]])
      }
      card.querySelector('.member-head').append(preset)
    }
    card.querySelector('.in-id').oninput=e=>{clubDraft[idx].id=e.target.value}
    card.querySelector('.in-kw').oninput=e=>{clubDraft[idx].keywords=e.target.value.split(',').map(k=>k.trim()).filter(Boolean)}
    box.append(card)
  }
}
function setClubTab(mode){
  if(mode==='raw'&&clubMode==='visual')$('club-md').value=buildClubMd(clubDraft,$('club-md').value)
  if(mode==='visual'&&clubMode==='raw'){clubDraft=parseClubTable($('club-md').value);renderClubCards()}
  clubMode=mode
  $('tab-visual').classList.toggle('on',mode==='visual')
  $('tab-raw').classList.toggle('on',mode==='raw')
  $('club-visual').hidden=mode!=='visual'
  $('club-raw').hidden=mode!=='raw'
}
$('tab-visual').onclick=()=>setClubTab('visual')
$('tab-raw').onclick=()=>setClubTab('raw')
$('cf-0').onclick=()=>{clubFloor=0;renderClubCards()}
$('cf-1').onclick=()=>{clubFloor=1;renderClubCards()}

async function loadClubDialog(){
  $('club-team').disabled=true
  $('club-undo').hidden=true
  const r=await fetch('/api/club')
  const j=await r.json()
  rolePresets=j.presets
  $('club-team').textContent=`Fill both floors · ${j.mode==='coding'?'Coding':'Research'}`
  $('club-team').disabled=false
  $('club-path').textContent=j.path||''
  $('club-md').value=j.markdown||''
  defaultClubMd=j.default_markdown||''
  clubDraft=(j.roster||[]).map(d=>({...d,keywords:[...(d.keywords||[])]}))
  if(!clubDraft.length)clubDraft=parseClubTable($('club-md').value)
  renderClubCards()
}
async function switchClubMode(mode){
  if(mode===activeMode())return
  for(const id of ['mode-research','mode-coding','cm-research','cm-coding'])$(id).disabled=true
  try{
    const r=await fetch('/api/mode',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode,sync:true})})
    const j=await r.json().catch(()=>({}))
    if(r.ok&&j.ok){
      data.club_mode=j.mode
      if(Array.isArray(j.roster))data.roster=j.roster
      draw()
      if($('club-dialog').open){
        await loadClubDialog()
        $('club-status').textContent=`Switched to ${j.mode==='coding'?'Coding':'Research'} mode and synced /nightshift.`
      }
    }
  }finally{
    for(const id of ['mode-research','mode-coding','cm-research','cm-coding'])$(id).disabled=false
  }
}
$('mode-research').onclick=()=>switchClubMode('research')
$('mode-coding').onclick=()=>switchClubMode('coding')
$('cm-research').onclick=()=>switchClubMode('research')
$('cm-coding').onclick=()=>switchClubMode('coding')

// Room object actions
$('obj-floor').onclick=()=>{playSfx('door');choose((chosen+6)%12)}
$('obj-window').onclick=$('obj-floor').onclick
$('obj-connect').onclick=()=>{playSfx('pop');$('sync-action').textContent='';$('oc-action').textContent='';$('settings').showModal()}
$('obj-club').onclick=async()=>{
  playSfx('paper')
  $('club-status').textContent='Loading…'
  clubMode='visual';clubFloor=floor()
  $('tab-visual').classList.add('on');$('tab-raw').classList.remove('on')
  $('club-visual').hidden=false;$('club-raw').hidden=true
  $('club-dialog').showModal()
  try{
    await loadClubDialog()
    $('club-status').textContent=''
  }catch(e){$('club-status').textContent=`Failed to load: ${e.message}`}
}
$('hints').onclick=()=>{
  const on=$('world').classList.toggle('show-hints')
  $('hints').setAttribute('aria-pressed',String(on))
}

// Dialog controls
$('close').onclick=()=>$('settings').close()
$('club-close').onclick=()=>$('club-dialog').close()
$('agent-close').onclick=()=>$('agent-dialog').close()
$('board-close').onclick=()=>$('board-dialog').close()
$('recap-close').onclick=()=>$('recap-dialog').close()
$('project-close').onclick=()=>$('project-dialog').close()
$('lightbox-close').onclick=()=>$('img-lightbox').close()
$('prev').onclick=()=>choose(6*floor()+(chosen+5)%6,true)
$('next').onclick=()=>choose(6*floor()+(chosen+1)%6,true)
for(const id of ['settings','club-dialog','agent-dialog','board-dialog','recap-dialog','project-dialog','img-lightbox']){
  $(id).onclick=e=>{if(e.target===$(id))$(id).close()}
}

// Project Clubs (1 folder = 1 club)
function renderProjectSelect(){
  const sel=$('project-select')
  const active=data.project||'global'
  const projects=Array.isArray(data.projects)?data.projects:[]
  const key=active+'|'+projects.map(p=>p.path).join('|')
  if(sel.dataset.key===key)return
  sel.dataset.key=key
  sel.replaceChildren()
  const addOpt=(val,label)=>{const o=document.createElement('option');o.value=val;o.textContent=label;sel.append(o)}
  addOpt('global','Global club')
  for(const p of projects)addOpt(p.path,p.name||p.path)
  addOpt('__manage__','+ Manage project folders…')
  sel.value=[...sel.options].some(o=>o.value===active)?active:'global'
}
function renderProjectList(){
  const box=$('proj-list')
  box.replaceChildren()
  const projects=Array.isArray(data.projects)?data.projects:[]
  if(!projects.length){
    box.innerHTML='<div class="meta">No project folders linked yet.</div>'
    return
  }
  for(const p of projects){
    const row=document.createElement('div')
    row.className='proj-item'
    row.innerHTML=`<div><b>${esc(p.name)}</b><small>${esc(p.path)}</small></div><button type="button" class="btn-ghost btn-danger">Remove</button>`
    row.querySelector('button').onclick=async()=>{
      const r=await fetch('/api/projects/remove',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:p.path})})
      const j=await r.json().catch(()=>({}))
      if(r.ok&&j.ok){data.project=j.active;data.projects=j.projects;renderProjectSelect();renderProjectList();$('proj-status').textContent='Removed from list (files kept on disk).'}
    }
    box.append(row)
  }
}
$('project-select').onchange=async()=>{
  const val=$('project-select').value
  if(val==='__manage__'){
    $('project-select').value=data.project||'global'
    $('proj-status').textContent=''
    renderProjectList()
    $('project-dialog').showModal()
    return
  }
  const r=await fetch('/api/projects/select',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:val})})
  const j=await r.json().catch(()=>({}))
  if(r.ok&&j.ok){
    data.project=j.active;data.projects=j.projects
    renderProjectSelect()
    if($('board-dialog').open)loadBoard(false)
  }
}
$('proj-browse').onclick=async()=>{
  const b=$('proj-browse');b.disabled=true;$('proj-status').textContent='Opening folder picker…'
  try{
    const r=await fetch('/api/projects/browse',{method:'POST'})
    const j=await r.json().catch(()=>({}))
    if(j.ok&&j.path){$('proj-path').value=j.path;$('proj-status').textContent=''}
    else $('proj-status').textContent=j.error||''
  }catch(e){$('proj-status').textContent=`Browse failed: ${e.message}`}
  finally{b.disabled=false}
}
$('proj-add').onclick=async()=>{
  const b=$('proj-add');b.disabled=true;$('proj-status').textContent='Setting up project club…'
  try{
    const r=await fetch('/api/projects/add',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:$('proj-path').value,name:$('proj-name').value,gitignore:$('proj-gitignore').checked})})
    const j=await r.json().catch(()=>({}))
    if(!r.ok||!j.ok)throw Error(j.error||`HTTP ${r.status}`)
    data.project=j.active;data.projects=j.projects
    $('proj-path').value='';$('proj-name').value=''
    renderProjectSelect();renderProjectList()
    $('proj-status').textContent='Project club ready & workspace /nightshift synced!'
  }catch(e){$('proj-status').textContent=`Failed: ${e.message}`}
  b.disabled=false
}

// Blocked / Done desktop notifications + cozy Web Audio clubroom SFX
const alertsToggle=$('opt-alerts'),chimeToggle=$('opt-chime'),muteBtn=$('mute-btn')
alertsToggle.checked=localStorage.nightshiftAlerts!=='off'
chimeToggle.checked=localStorage.nightshiftChime!=='off'
function syncMuteUI(){
  const muted=!chimeToggle.checked
  muteBtn.setAttribute('aria-pressed',String(muted))
  muteBtn.innerHTML=icon(muted?'volOff':'volOn')
  muteBtn.title=muted?'Unmute sound effects':'Mute sound effects'
}
syncMuteUI()
alertsToggle.onchange=()=>{
  localStorage.nightshiftAlerts=alertsToggle.checked?'on':'off'
  window.roomAlerts?.(alertsToggle.checked)
}
chimeToggle.onchange=()=>{localStorage.nightshiftChime=chimeToggle.checked?'on':'off';syncMuteUI()}
muteBtn.onclick=()=>{chimeToggle.checked=!chimeToggle.checked;localStorage.nightshiftChime=chimeToggle.checked?'on':'off';syncMuteUI();if(chimeToggle.checked)playSfx('pop')}

let audioCtx=null
function getAudio(){
  if(!chimeToggle.checked)return null
  try{
    audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)()
    if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{})
    return audioCtx
  }catch{return null}
}
function tone(ctx,freq,t0,dur,vol=0.055,type='sine',endFreq=null){
  const osc=ctx.createOscillator(),gain=ctx.createGain()
  osc.type=type;osc.frequency.setValueAtTime(freq,t0)
  if(endFreq)osc.frequency.exponentialRampToValueAtTime(endFreq,t0+dur)
  gain.gain.setValueAtTime(0.0001,t0)
  gain.gain.exponentialRampToValueAtTime(vol,t0+0.014)
  gain.gain.exponentialRampToValueAtTime(0.0001,t0+dur)
  osc.connect(gain);gain.connect(ctx.destination)
  osc.start(t0);osc.stop(t0+dur+0.02)
}
function noiseTap(ctx,t0,dur,bandFreq,q,vol){
  const len=Math.max(1,Math.floor(ctx.sampleRate*dur))
  const buf=ctx.createBuffer(1,len,ctx.sampleRate),arr=buf.getChannelData(0)
  for(let i=0;i<len;i++)arr[i]=(Math.random()*2-1)*(1-i/len)
  const src=ctx.createBufferSource();src.buffer=buf
  const flt=ctx.createBiquadFilter();flt.type='bandpass';flt.frequency.value=bandFreq;flt.Q.value=q
  const gain=ctx.createGain();gain.gain.setValueAtTime(vol,t0);gain.gain.exponentialRampToValueAtTime(0.0001,t0+dur)
  src.connect(flt);flt.connect(gain);gain.connect(ctx.destination)
  src.start(t0)
}
function playSfx(kind){
  const ctx=getAudio()
  if(!ctx)return
  const t=ctx.currentTime
  if(kind==='done'){
    tone(ctx,523.25,t,0.22,0.06,'triangle')
    tone(ctx,783.99,t+0.11,0.32,0.06,'sine')
  }else if(kind==='blocked'){
    tone(ctx,392.0,t,0.14,0.06,'triangle',340)
    tone(ctx,329.63,t+0.13,0.2,0.06,'triangle',290)
  }else if(kind==='join'){
    tone(ctx,523.25,t,0.18,0.05,'triangle')
    tone(ctx,659.25,t+0.09,0.2,0.05,'sine')
    tone(ctx,783.99,t+0.18,0.3,0.055,'sine')
  }else if(kind==='chalk'){
    noiseTap(ctx,t,0.055,2400,2.5,0.055)
    tone(ctx,920,t,0.04,0.018,'sine',760)
  }else if(kind==='paper'){
    noiseTap(ctx,t,0.07,3800,1.6,0.045)
  }else if(kind==='door'){
    noiseTap(ctx,t,0.14,680,1.2,0.05)
    tone(ctx,190,t,0.12,0.03,'triangle',145)
  }else if(kind==='cat'){
    tone(ctx,660,t,0.09,0.04,'sine',980)
    tone(ctx,880,t+0.08,0.11,0.03,'sine',740)
  }else if(kind==='pop'){
    tone(ctx,440,t,0.06,0.035,'sine',620)
  }
}
function checkStatusAlerts(oldData){
  if(!oldData?.connections||!data?.connections||window.roomQuiet?.())return
  const prevOpt=oldData.connections.opted_in||0,curOpt=data.connections.opted_in||0
  const prevOc=!!oldData.connections.opencode_active,curOc=!!data.connections.opencode_active
  if(curOpt>prevOpt||(!prevOc&&curOc))playSfx('join')
  if(!alertsToggle.checked||!oldData?.office||!data?.office)return
  for(const d of rosterList()){
    const prev=oldData.office[d.id]?.status
    const cur=data.office[d.id]?.status
    if(prev==='working'&&(cur==='blocked'||cur==='done')){
      const msg=data.office[d.id]?.events?.[0]?.text||(cur==='blocked'?'Needs your input':'Finished task')
      playSfx(cur)
    }
  }
}

// Club Message Board (progress.md)
let boardPosts=[],boardThreads=[],activeThread='General',selectedThread='General',selectedOrder=null,boardFilter='all',boardQuery='',boardTab='feed',lastBoardCount=-1
const openPosts=new Set()
const openOrders=new Map()
const openFolders=new Map()
const orderId=p=>p.order_id==null||p.order_id===''?null:String(p.order_id)
const postThread=p=>p.thread||'General'
const postCwd=p=>typeof p?.cwd==='string'?p.cwd.trim():''
function folderKey(path){
  const normalized=path.replaceAll('\\','/').replace(/\/+$/,'')||'/'
  return /^(?:[a-z]:|\/\/)/i.test(normalized)?normalized.toLowerCase():normalized
}
const orderCwd=g=>postCwd(g.root)||g.posts.map(postCwd).find(Boolean)||data.project||'global'
const orderTitle=g=>g.root?taskTitle(g.root,g.posts):`Order #${g.id}`
const selectedPosts=()=>selectedOrder!==null?boardPosts.filter(p=>orderId(p)===selectedOrder):
  selectedThread==='__all__'?boardPosts:boardPosts.filter(p=>postThread(p)===selectedThread)
window.nsSelectBoardOrder=(id,thread='General')=>{
  const group=id==null?null:groupOrders(boardPosts).find(g=>g.id===String(id))
  selectedOrder=group?.id??null
  selectedThread=group?postThread(group.root||group.latest):thread
  if(group){
    openFolders.set(folderKey(orderCwd(group)),true)
    openOrders.set(group.key,true)
  }
  resetBoardFilters();renderThreads();renderBoard()
}
function editedFiles(p){
  return [...new Set((p.details||[]).filter(d=>d.startsWith('FILE:')&&!d.startsWith('FILE: Read '))
    .map(d=>d.replace(/^FILE:\s*(?:Edited |Editing |Writing |Generated )?/,'').replaceAll('\\','/').trim()).filter(Boolean))]
}
function groupOrders(posts){
  const groups=new Map()
  for(const p of posts){
    const id=orderId(p)
    const key=id===null?`post:${p.id}`:`order:${id}`
    if(!groups.has(key))groups.set(key,{key,id,posts:[],latest:p})
    const group=groups.get(key)
    group.posts.push(p)
    if(p.time>group.latest.time)group.latest=p
    if(p.kind==='order')group.root=p
    if(p.pinned)group.pinned=true
  }
  return [...groups.values()]
}
let threadPrefs=(()=>{try{return JSON.parse(localStorage.nightshiftThreadPrefs||'{}')}catch{return {}}})()
function saveThreadPrefs(){localStorage.nightshiftThreadPrefs=JSON.stringify(threadPrefs)}
function isMiniThread(t){
  if(!t||t.name==='General')return false
  if(threadPrefs[t.name]==='mini')return true
  if(threadPrefs[t.name]==='project')return false
  if(t.name.toLowerCase().startsWith('general/'))return true
  return false
}
function displayThreadName(name){
  return name.toLowerCase().startsWith('general/')?name.slice(8):name
}
function populatePostAgents(){
  const sel=$('post-agent'),cur=sel.value
  sel.replaceChildren()
  for(const d of rosterList()){
    const opt=document.createElement('option')
    opt.value=d.id;opt.textContent=d.name
    sel.append(opt)
  }
  if(cur&&[...sel.options].some(o=>o.value===cur))sel.value=cur
}
function renderThreads(){
  const list=$('thread-list')
  const focused=list.contains(document.activeElement)?document.activeElement.dataset.navKey:null
  const {scrollTop,scrollLeft}=list
  list.replaceChildren()
  const groups=groupOrders(boardPosts),counts=new Map(),folders=new Map()
  for(const g of groups){
    for(const thread of new Set(g.posts.map(postThread)))counts.set(thread,(counts.get(thread)||0)+1)
    if(g.id===null)continue
    const path=orderCwd(g),key=folderKey(path)
    if(!folders.has(key))folders.set(key,{path,orders:[]})
    folders.get(key).orders.push(g)
  }
  const navigate=(thread,id=null)=>{
    selectedOrder=id;selectedThread=thread
    if(id!==null)openOrders.set(`order:${id}`,true)
    resetBoardFilters();renderThreads();renderBoard()
  }
  const addRow=(key,label,count,isActive,mini=false)=>{
    const b=document.createElement('button')
    const selected=selectedOrder===null&&selectedThread===key
    b.type='button';b.className='thread-item'+(mini?' mini':'')+(selected?' on':'')
    b.dataset.navKey=`thread:${key}`
    if(selected)b.setAttribute('aria-current','true')
    b.innerHTML=`<span class="tname">${isActive?'<i></i>':''}${esc(label)}</span><span class="tcount">${count}</span>`
    b.onclick=()=>navigate(key)
    list.append(b)
  }
  addRow('__all__','All threads',groups.length,false)
  const minis=boardThreads.filter(t=>isMiniThread(t))
  const projects=boardThreads.filter(t=>t.name!=='General'&&!isMiniThread(t))
  addRow('General','# General',counts.get('General')||0,activeThread==='General')
  for(const m of minis){
    addRow(m.name,'↳ '+displayThreadName(m.name),counts.get(m.name)||0,m.name===activeThread,true)
  }
  if(folders.size){
    const heading=document.createElement('div')
    heading.className='board-folder-heading'
    heading.textContent='Orders by folder'
    list.append(heading)
    const active=folderKey(data.project||'global')
    const projects=Array.isArray(data.projects)?data.projects:[]
    for(const [key,{path,orders}] of [...folders].sort((a,b)=>
      Number(b[0]===active)-Number(a[0]===active)||b[1].orders[0].latest.time-a[1].orders[0].latest.time)){
      const label=path==='global'?'Global club':projects.find(p=>folderKey(p.path)===key)?.name||
        path.replace(/[\\/]+$/,'').split(/[\\/]/).pop()||path
      const folder=document.createElement('details')
      folder.className='board-folder'
      folder.open=openFolders.get(key)??(key===active||orders.some(g=>g.id===selectedOrder)||folders.size===1)
      folder.ontoggle=()=>{if(folder.isConnected)openFolders.set(key,folder.open)}
      const summary=document.createElement('summary')
      summary.dataset.navKey=`folder:${key}`
      summary.title=path
      summary.innerHTML=`<span>${esc(label)}</span><span class="tcount">${orders.length}</span>`
      const entries=document.createElement('div')
      entries.className='board-folder-orders'
      for(const g of orders.sort((a,b)=>b.latest.time-a.latest.time)){
        const button=document.createElement('button'),selected=selectedOrder===g.id
        button.type='button';button.className=`thread-item folder-order${selected?' on':''}`
        button.dataset.navKey=`order:${g.id}`
        if(selected)button.setAttribute('aria-current','true')
        const title=orderTitle(g),status=g.root?statusLabel(g.root.status):'Updates'
        button.title=`${title} · #${g.id}`
        button.innerHTML=`<strong>${esc(title)}</strong><small>${esc(status)} · ${esc(dayLabel(g.latest.time))}</small>`
        button.onclick=()=>navigate(postThread(g.root||g.latest),g.id)
        entries.append(button)
      }
      folder.append(summary,entries)
      list.append(folder)
    }
  }
  // Keep the original thread names for bookmarks and notes without listing
  // each order twice in the primary folder navigation.
  let archive
  if(projects.length && folders.size){
    archive=document.createElement('details')
    archive.className='board-folder'
    const key='threads:'+data.project
    archive.open=openFolders.get(key)??false
    archive.ontoggle=()=>{if(archive.isConnected)openFolders.set(key,archive.open)}
    const summary=document.createElement('summary')
    summary.textContent=`Named threads (${projects.length})`
    archive.append(summary);list.append(archive)
  }
  for(const t of projects){
    addRow(t.name,'# '+t.name,counts.get(t.name)||0,t.name===activeThread)
    if(archive)archive.append(list.lastElementChild)
  }
  list.scrollTop=scrollTop;list.scrollLeft=scrollLeft
  if(focused)[...list.querySelectorAll('[data-nav-key]')].find(el=>el.dataset.navKey===focused)?.focus({preventScroll:true})
}
let boardState='all'
function resetBoardFilters(){
  boardState=boardFilter='all'
  boardQuery=$('board-search').value=''
  $('thread-options').open=false
  $('board-feed').scrollTop=0
}
function taskTitle(root,posts){
  if(root.body&&root.body!=='Working on the latest request')return root.body
  // Older hooks often recorded tools but no prompt. Describe evidence, not intent.
  const files=[...new Set(posts.flatMap(editedFiles).map(f=>f.split('/').pop()))]
  if(files.length)return `Edits: ${files.slice(0,2).join(', ')}${files.length>2?` +${files.length-2}`:''}`
  const images=posts.flatMap(p=>p.images||[])
  if(images.length)return `Artwork: ${images[0].split(/[\\/]/).pop()}`
  const commands=posts.flatMap(p=>p.details||[]).filter(d=>d.startsWith('CMD:'))
  const activity=commands.map(d=>d.slice(4).trim()).filter(cmd=>/^(?:\.\\|\.\/)?(?:git|dev\.cmd|cargo|npm|pnpm|yarn|dotnet|go|python3?|pytest|Get-ChildItem|Get-Content|Select-String)\s/i.test(cmd)).join('\n')
  if(/^git push\b/im.test(activity))return 'Push changes to the remote repository'
  if(/^git commit\b/im.test(activity))return 'Commit changes'
  const build=/\b(?:dev\.cmd|cargo|npm run|pnpm|yarn|dotnet) build\b/i.test(activity)
  const tests=/\b(?:dev\.cmd|cargo|npm|pnpm|yarn|dotnet|go) test\b|\bpytest\b|smoke\.py\b/i.test(activity)
  if(build&&tests)return 'Build and test the project'
  if(build)return 'Build the project'
  if(tests)return 'Run project tests'
  if(posts.some(p=>p.body==='Preparing the visuals.'))return 'Work on visuals'
  if(/\bgit (?:diff|status|log|branch|ls-remote)\b/i.test(activity))return 'Check repository changes'
  if(/\b(?:Get-ChildItem|Get-Content|Select-String)\b/i.test(activity))return 'Inspect project files'
  const tools=new Set()
  for(const cmd of commands){
    const m=cmd.match(/^CMD:\s*(?:[^\s$"'=]*[\\/])?([a-z][\w.-]*)(?:\s|$)/i)
    const sub=cmd.match(/^CMD:\s*(git|cargo|npm|pnpm|yarn|go|dotnet|\.\\dev\.cmd)\s+([\w-]+)/i)
    const script=cmd.match(/^CMD:\s*(?:python3?|node)\s+(?:[\w.-]+[\\/])*([\w.-]+\.(?:py|[cm]?js))\b/i)
    const label=script?.[1]||(sub?`${sub[1]} ${sub[2]}`:m?.[1])
    if(label)tools.add(label)
  }
  if(tools.size)return [...tools].slice(-3).join(' · ')
  if(commands.length)return 'Shell commands'
  return posts.find(p=>p.kind==='complete')?.body||'Waiting for task details'
}
const groupState=g=>g.root?g.root.status:'notes'
const incidentStates=new Set(['limited','disconnected','failed','interrupted'])
const matchesBoardState=(g,state)=>state==='all'||groupState(g)===state||
  (!g.root&&incidentStates.has(state)&&g.posts.some(p=>p.status===state))
$('board-state').onchange=e=>{boardState=e.target.value;renderBoard()}
$('board-member').onchange=e=>{boardFilter=e.target.value;renderBoard()}
$('board-dialog').addEventListener('click',e=>{
  if(!e.target.closest('#thread-options summary'))$('thread-options').open=false
})
function renderBoard(){
  const inThread=selectedPosts(),groups=groupOrders(inThread)
  const order=selectedOrder===null?null:groups[0]
  const curObj=boardThreads.find(t=>t.name===selectedThread)
  const curIsMini=curObj?isMiniThread(curObj):false
  const threadDisp=selectedThread==='__all__'?'All threads':curIsMini?`# General ↳ ${displayThreadName(selectedThread)}`:'# '+selectedThread
  $('thread-title').textContent=order?trim(orderTitle(order),90):threadDisp
  $('thread-title').title=order?`${orderTitle(order)} · ${orderCwd(order)} · #${order.id}`:''
  $('board-clear').textContent=selectedThread==='__all__'?'Clear all threads':'Clear thread'
  $('board-clear').hidden=!!order
  $('post-body').placeholder=order?'Write a note on this order…':selectedThread==='__all__'?`Write a note to #${activeThread}…`:`Write a note to ${displayThreadName(selectedThread)}…`
  const isAct=!order&&selectedThread!=='__all__'&&selectedThread===activeThread
  $('active-thread-badge').hidden=!isAct
  $('set-active-thread').hidden=!!order||selectedThread==='__all__'||isAct
  let moveBtn=$('toggle-mini-thread')
  if(!moveBtn){
    moveBtn=document.createElement('button')
    moveBtn.id='toggle-mini-thread';moveBtn.type='button';moveBtn.className='btn-ghost'
    $('copy-thread-md').after(moveBtn)
  }
  if(order||selectedThread==='__all__'||selectedThread==='General'){
    moveBtn.hidden=true
    $('rename-thread').hidden=true
    $('delete-thread').hidden=true
  }else{
    moveBtn.hidden=false
    $('rename-thread').hidden=false
    $('delete-thread').hidden=false
    moveBtn.textContent=curIsMini?'Move out of General':'Move under General'
    moveBtn.onclick=()=>{
      threadPrefs[selectedThread]=curIsMini?'project':'mini'
      saveThreadPrefs();renderThreads();renderBoard()
    }
  }

  const states={all:'All',blocked:'Blocked',working:'In progress',limited:statusLabel('limited'),
    disconnected:statusLabel('disconnected'),failed:'Failed',interrupted:'Interrupted',done:'Done',notes:'Notes'}
  $('board-state').replaceChildren(...Object.entries(states).map(([key,label])=>{
    const count=key==='all'?groups.length:groups.filter(g=>matchesBoardState(g,key)).length
    return new Option(`${label} (${count})`,key,false,key===boardState)
  }))
  const roles=[...new Set(inThread.map(p=>p.role))].sort()
  if(!roles.includes(boardFilter))boardFilter='all'
  $('board-member').replaceChildren(new Option('All members','all'),...roles.map(role=>new Option(role,role,false,role===boardFilter)))

  const feed=$('board-feed')
  feed.replaceChildren()
  const q=boardQuery.trim().toLowerCase()
  const matches=p=>[p.role,p.agent,p.thread,p.body,...(p.details||[]),...(p.images||[])].join(' ').toLowerCase().includes(q)
  const list=groups.filter(g=>matchesBoardState(g,boardState)&&
    (!q||g.posts.some(matches)||(g.root&&(`#${g.id} #${g.root.id} ${orderTitle(g)}`).toLowerCase().includes(q)))&&
    (boardFilter==='all'||g.posts.some(p=>p.role===boardFilter)))
  if(!list.length){
    feed.innerHTML=q||boardFilter!=='all'||boardState!=='all'?'<div class="post-empty">No matches. <button class="btn-ghost">Reset filters</button></div>':'<div class="post-empty">No activity yet. Post a note below or start a connected session.</div>'
    const reset=feed.querySelector('button')
    if(reset)reset.onclick=()=>{resetBoardFilters();renderBoard()}
    return
  }
  const latestByAgent=new Map()
  for(const p of inThread){if(!latestByAgent.has(p.agent))latestByAgent.set(p.agent,p.id)}
  const makePostCard=p=>{
    const el=document.createElement('div')
    el.dataset.post=p.id
    const dets=(p.details||[]).filter(d=>!d.startsWith('FILE:')&&!d.startsWith('WARN:'))
    const imgs=Array.isArray(p.images)?p.images:[]
    const hasDets=dets.length>0
    const isOpen=hasDets&&(openPosts.has(p.id)||(q&&dets.some(d=>d.toLowerCase().includes(q))))
    const liveDesk=data.office?.[p.agent]
    const dispStatus=(!p.order_id&&p.status==='working'&&(latestByAgent.get(p.agent)!==p.id||liveDesk?.status!=='working'))?'done':p.status
    el.className='post'+(hasDets?' has-details':'')+(isOpen?' open':'')
    if(hasDets)el.tabIndex=0
    const tbadge=selectedThread==='__all__'?`<span class="meta">#${esc(p.thread||'General')}</span>`:''
    const detLabel=hasDets?detailSummaryLabel(dets):''
    const detHtml=hasDets
      ?dets.map(d=>{
        let cls='info',tag='INFO',txt=d
        if(d.startsWith('FILE: ')){cls='file';tag='FILE';txt=d.slice(6)}
        else if(d.startsWith('CMD: ')){cls='cmd';tag='CMD';txt=d.slice(5)}
        return `<div class="detail-row"><span class="dtag ${cls}">${tag}</span><span>${esc(txt)}</span></div>`
      }).join('')
      :''
    const mediaHtml=imgs.length?`<div class="post-media">${imgs.map(m=>`<img src="/api/media/${encodeURIComponent(m)}" alt="${esc(m)}" loading="lazy">`).join('')}</div>`:''
    const footHtml=hasDets?`<div class="post-foot"><span class="post-toggle">${esc(detLabel)} ${isOpen?'▴':'▾'}</span></div><div class="post-details">${detHtml}</div>`:''
    el.innerHTML=`<div class="post-head">${avatar(p.desk_index)}<div class="post-author"><b>${esc(p.role)}</b>${tbadge}</div><div class="post-right"><button type="button" class="pin-btn${p.pinned?' on':''}" title="${p.pinned?'Unpin':'Pin to top'}">${p.pinned?'★ Pinned':'☆ Pin'}</button><span class="badge ${esc(dispStatus)}"><i></i>${statusLabel(dispStatus)}</span><time title="${esc(formatDateTime(p.time))}">${formatShortTime(p.time)}</time></div></div><div class="post-body"></div>${mediaHtml}${footHtml}`
    el.querySelector('.post-body').textContent=p.body
    if(p.status==='blocked')window.roomReply?.(el,p)
    if(boardFilter===p.role)el.classList.add('member-match')
    const chips=document.createElement('div')
    chips.className='step-chips'
    for(const file of editedFiles(p)){
      const chip=document.createElement('span')
      chip.title=file
      chip.textContent='📄 '+file.split('/').pop()
      chips.append(chip)
    }
    for(const d of (p.details||[]).filter(d=>d.startsWith('WARN:'))){
      const warning=document.createElement('span')
      warning.className='step-warning'
      warning.textContent='⚠ '+d.slice(5).trim()
      chips.append(warning)
    }
    if(chips.childElementCount)el.querySelector('.post-body').after(chips)
    el.querySelector('.pin-btn').onclick=async e=>{
      e.stopPropagation()
      const r=await fetch('/api/board/pin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:p.id})})
      if(r.ok)await loadBoard(true)
      else $('board-status').textContent='Pin not saved. Check project write access.'
    }
    el.querySelectorAll('.post-media img').forEach(img=>{
      img.tabIndex=0
      img.setAttribute('role','button')
      img.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();img.click()}}
      img.onclick=e=>{
        e.stopPropagation()
        $('lightbox-img').src=img.src
        $('img-lightbox').showModal()
      }
    })
    if(hasDets){
      const toggle=()=>{
        if(openPosts.has(p.id))openPosts.delete(p.id)
        else openPosts.add(p.id)
        const nowOpen=openPosts.has(p.id)
        el.classList.toggle('open',nowOpen)
        el.querySelector('.post-toggle').textContent=`${detLabel} ${nowOpen?'▴':'▾'}`
      }
      el.onclick=toggle
      el.onkeydown=e=>{if(e.target===el&&(e.key==='Enter'||e.key===' ')){e.preventDefault();toggle()}}
    }
    return el
  }

  function makeOrder({key,id,root,posts,latest,pinned}){
    const el=document.createElement('section')
    el.className='order-card'
    if(id!==null)el.dataset.order=id
    const steps=posts.filter(p=>p!==root)
    const files=new Set(posts.flatMap(editedFiles)).size
    const visuals=new Set(posts.flatMap(p=>p.images||[])).size
    const count=(n,label)=>`${n} ${label}${n===1?'':'s'}`
    const status=states[root.status]||'Unknown'
    const title=taskTitle(root,posts)
    const commands=posts.flatMap(p=>p.details||[]).filter(d=>d.startsWith('CMD:')).length
    const summary=[steps.length&&count(steps.length,'update'),files&&count(files,'file'),visuals&&count(visuals,'visual'),commands&&count(commands,'command')].filter(Boolean).join(' · ')
    const thread=selectedThread==='__all__'?` · #${esc(root.thread)}`:''
    el.innerHTML=`<button type="button" class="order-head">
      <span class="chevron" aria-hidden="true">▸</span>${avatar(root.desk_index)}
      <span class="order-title"><small>${pinned?'★ ':''}#${esc(id??root.id)} · ${esc(root.role)}${thread}</small>
      <strong>${esc(title)}</strong>
      ${summary?`<small>${summary}</small>`:''}</span>
      <span class="order-meta"><span class="badge ${esc(root.status)}"><i></i>${status}</span>
      <time title="${esc(formatDateTime(latest.time))}">${formatShortTime(latest.time)}</time></span>
      </button><div class="order-steps"></div>`
    const head=el.querySelector('.order-head'),body=el.querySelector('.order-steps')
    if(boardFilter===root.role)head.classList.add('member-match')
    function expand(open){
      head.setAttribute('aria-expanded',String(open))
      body.hidden=!open
      if(!open||body.childElementCount)return
      if(order||root.details?.length||root.images?.length||root.pinned)body.append(makePostCard(root))
      for(const step of steps)body.append(makePostCard(step))
      if(!body.childElementCount)body.textContent='Waiting for the first update…'
    }
    const showUpdates=order!==null||status==='Blocked'||(status!=='Done'&&list.length===1)
    expand(Boolean(q||boardFilter!=='all'||(openOrders.get(key)??openOrders.get(JSON.stringify([postThread(root),id]))??showUpdates)))
    head.onclick=()=>{openOrders.set(key,body.hidden);expand(body.hidden)}
    return el
  }
  let lastDay=''
  const sections=['Blocked','In progress','★ Pinned']
  const priority=g=>groupState(g)==='blocked'?0:groupState(g)==='working'?1:g.pinned?2:3
  for(const group of list.sort((a,b)=>priority(a)-priority(b))){
    const p=group.latest
    const dl=sections[priority(group)]||dayLabel(p.time)
    if(dl!==lastDay){
      lastDay=dl
      const sep=document.createElement('div')
      sep.className='day-sep';sep.textContent=dl
      feed.append(sep)
    }
    if(group.root){
      feed.append(makeOrder(group))
      continue
    }
    if(group.id===null&&isCheckInPost(p)&&!p.pinned){
      const slim=document.createElement('div')
      slim.className='post-slim'
      slim.innerHTML=`<img src="avatar${p.desk_index%12}.png" alt=""><span><b>${esc(p.role)}</b> ${esc(p.body)}</span><time title="${esc(formatDateTime(p.time))}">${formatShortTime(p.time)}</time>`
      feed.append(slim)
      continue
    }
    for(const post of group.posts)feed.append(makePostCard(post))
  }
}
let boardLoad=0
async function loadBoard(keepSelection=false,signal){
  const request=++boardLoad
  try{
    const r=await fetch('/api/board',{signal})
    if(!r.ok)return
    const j=await r.json()
    if(request!==boardLoad||signal?.aborted)return
    boardPosts=j.posts||[]
    boardThreads=j.threads||[{name:'General',count:boardPosts.length}]
    activeThread=j.active_thread||'General'
    if(!keepSelection||!boardPosts.some(p=>orderId(p)!==null&&orderId(p)===selectedOrder))selectedOrder=null
    if(!keepSelection||(selectedOrder===null&&selectedThread!=='__all__'&&!boardThreads.some(t=>t.name===selectedThread))){
      selectedThread=activeThread
    }
    $('board-path').textContent=j.path||''
    $('board-md').value=j.markdown||''
    populatePostAgents()
    renderThreads()
    renderBoard()
  }catch{}
}
let notesFiles=[],selectedNote='',notesQuery='',noteMode='preview'
function renderMdInline(raw){
  const tokens=[]
  const stash=html=>{const idx=tokens.length;tokens.push(html);return `\x00TOK${idx}\x00`}
  // Strip inline HTML comments and normalize simple <br> tags before escaping
  let cleaned=raw.replace(/<!--[\s\S]*?-->/g,'').replace(/<br\s*\/?>/gi,'\n')
  let s=esc(cleaned).replace(/`([^`]+)`/g,(_,c)=>stash(`<code>${c}</code>`))
  s=s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,(_,label,href)=>{
    const safe=/^(https?:\/\/|#)/i.test(href)?href:'#'
    const ext=/^https?:\/\//i.test(safe)?' ↗':''
    return stash(`<a href="${safe}" target="_blank" rel="noopener noreferrer">${label}${ext}</a>`)
  })
  s=s.replace(/\bhttps?:\/\/[^\s<)]+/g,url=>stash(`<a href="${url}" target="_blank" rel="noopener noreferrer">${url} ↗</a>`))
  s=s.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')
     .replace(/__([^_]+)__/g,'<strong>$1</strong>')
     .replace(/~~([^~]+)~~/g,'<del>$1</del>')
     .replace(/(^|[^\w*])\*([^*\n]+)\*(?!\*)/g,'$1<em>$2</em>')
     .replace(/(^|[^\w_])_([^_\n]+)_(?!_)/g,'$1<em>$2</em>')
     .replace(/\n/g,'<br>')
  return s.replace(/\x00TOK(\d+)\x00/g,(_,i)=>tokens[+i]||'')
}
function splitMdRow(line){
  return line.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(c=>c.trim())
}
function isMdTableSep(line){
  const t=line.trim()
  return t.includes('|')&&/^\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?$/.test(t)
}
function stripHtmlCommentsOutsideFences(src){
  const parts=src.split(/(```[\s\S]*?```)/g)
  return parts.map((p,idx)=>idx%2===1?p:p.replace(/<!--[\s\S]*?-->/g,'')).join('')
}
function renderMarkdown(src){
  const cleanSrc=stripHtmlCommentsOutsideFences((src||'').replace(/\r\n?/g,'\n'))
  const lines=cleanSrc.split('\n')
  const out=[]
  let i=0
  while(i<lines.length){
    const line=lines[i]
    if(!line.trim()){i++;continue}
    // Skip standalone <details> / </details> wrapper lines cleanly and turn <summary> into a subheading
    if(/^\s*<\/?details>\s*$/i.test(line)){i++;continue}
    const sumM=line.match(/^\s*<summary>([\s\S]*?)<\/summary>\s*$/i)
    if(sumM){
      const label=sumM[1].replace(/<\/?[^>]+>/g,'').trim()
      if(label)out.push(`<h3>${renderMdInline(label)}</h3>`)
      i++;continue
    }
    // Fenced code block
    const fence=line.match(/^```(\S*)/)
    if(fence){
      const code=[]
      i++
      while(i<lines.length&&!/^```/.test(lines[i])){code.push(lines[i]);i++}
      if(i<lines.length)i++
      out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`)
      continue
    }
    // Headings
    const hm=line.match(/^(#{1,6})\s+(.*)$/)
    if(hm){
      const lvl=hm[1].length
      out.push(`<h${lvl}>${renderMdInline(hm[2].trim())}</h${lvl}>`)
      i++;continue
    }
    // Horizontal rule
    if(/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)){
      out.push('<hr>')
      i++;continue
    }
    // Table (header + separator + body rows)
    if(line.includes('|')&&i+1<lines.length&&isMdTableSep(lines[i+1])){
      const headers=splitMdRow(line)
      const aligns=splitMdRow(lines[i+1]).map(c=>{
        const l=c.startsWith(':'),r=c.endsWith(':')
        return l&&r?'center':r?'right':'left'
      })
      i+=2
      const rows=[]
      while(i<lines.length&&lines[i].trim()&&lines[i].includes('|')){
        rows.push(splitMdRow(lines[i]));i++
      }
      const th=headers.map((h,idx)=>`<th style="text-align:${aligns[idx]||'left'}">${renderMdInline(h)}</th>`).join('')
      const tb=rows.map(r=>`<tr>${headers.map((_,idx)=>`<td style="text-align:${aligns[idx]||'left'}">${renderMdInline(r[idx]||'')}</td>`).join('')}</tr>`).join('')
      out.push(`<div class="md-table-wrap"><table><thead><tr>${th}</tr></thead><tbody>${tb}</tbody></table></div>`)
      continue
    }
    // Blockquote
    if(/^\s*>\s?/.test(line)){
      const bq=[]
      while(i<lines.length&&/^\s*>\s?/.test(lines[i])){bq.push(lines[i].replace(/^\s*>\s?/,''));i++}
      out.push(`<blockquote><p>${bq.map(renderMdInline).join('<br>')}</p></blockquote>`)
      continue
    }
    // Unordered / task list
    if(/^\s*[-*+]\s+/.test(line)){
      const items=[]
      while(i<lines.length&&/^\s*[-*+]\s+/.test(lines[i])){
        const body=lines[i].replace(/^\s*[-*+]\s+/,'')
        const task=body.match(/^\[([ xX])\]\s+(.*)$/)
        if(task)items.push(`<li class="md-task"><input type="checkbox"${task[1]!==' '?' checked':''} disabled>${renderMdInline(task[2])}</li>`)
        else items.push(`<li>${renderMdInline(body)}</li>`)
        i++
      }
      out.push(`<ul>${items.join('')}</ul>`)
      continue
    }
    // Ordered list
    if(/^\s*\d+\.\s+/.test(line)){
      const items=[]
      while(i<lines.length&&/^\s*\d+\.\s+/.test(lines[i])){
        items.push(`<li>${renderMdInline(lines[i].replace(/^\s*\d+\.\s+/,''))}</li>`);i++
      }
      out.push(`<ol>${items.join('')}</ol>`)
      continue
    }
    // Paragraph
    const para=[]
    while(i<lines.length&&lines[i].trim()&&!/^(```|#{1,6}\s|\s*>\s?|\s*[-*+]\s+|\s*\d+\.\s+|\s*([-*_])(\s*\1){2,}\s*$)/.test(lines[i])){
      if(lines[i].includes('|')&&i+1<lines.length&&isMdTableSep(lines[i+1]))break
      para.push(lines[i]);i++
    }
    out.push(`<p>${para.map(renderMdInline).join('<br>')}</p>`)
  }
  return out.join('')||'<p class="post-empty">This markdown file is empty.</p>'
}
function setNoteMode(mode){
  noteMode=mode
  $('note-mode-preview').classList.toggle('on',mode==='preview')
  $('note-mode-edit').classList.toggle('on',mode==='edit')
  $('note-preview').hidden=mode!=='preview'
  $('note-editor').hidden=mode!=='edit'
  $('note-save').hidden=!selectedNote||mode!=='edit'
  if(mode==='preview'&&selectedNote){
    $('note-preview').innerHTML=renderMarkdown($('note-editor').value)
  }
}
$('note-mode-preview').onclick=()=>setNoteMode('preview')
$('note-mode-edit').onclick=()=>setNoteMode('edit')
function renderNotesList(){
  const box=$('notes-list')
  box.replaceChildren()
  const q=notesQuery.trim().toLowerCase()
  const list=q?notesFiles.filter(f=>f.rel.toLowerCase().includes(q)||f.name.toLowerCase().includes(q)):notesFiles
  if(!list.length){
    box.innerHTML='<div class="meta" style="padding:8px">No .md files found.</div>'
    return
  }
  for(const f of list){
    const b=document.createElement('button')
    b.type='button';b.className='thread-item'+(selectedNote===f.rel?' on':'')
    const dir=f.rel.includes('/')?f.rel.slice(0,f.rel.lastIndexOf('/')):''
    b.innerHTML=`<span class="tname" style="flex-direction:column;align-items:flex-start;gap:1px"><span>${esc(f.name)}</span>${dir?`<span class="note-sub">${esc(dir)}</span>`:''}</span>`
    b.onclick=()=>openNoteFile(f.rel)
    box.append(b)
  }
}
async function loadNotes(){
  try{
    const r=await fetch('/api/notes')
    const j=await r.json()
    notesFiles=j.files||[]
    $('notes-root').textContent=j.root||''
    renderNotesList()
  }catch{}
}
async function openNoteFile(rel,initialMode='preview'){
  selectedNote=rel
  renderNotesList()
  $('note-title').textContent=rel
  $('note-status').textContent='Loading…'
  $('note-mode-switch').hidden=false
  $('note-open').hidden=false
  try{
    const r=await fetch('/api/notes/read?path='+encodeURIComponent(rel))
    const j=await r.json()
    if(!r.ok||!j.ok)throw Error(j.error||`HTTP ${r.status}`)
    $('note-editor').value=j.content||''
    setNoteMode(initialMode)
    $('note-status').textContent=''
  }catch(e){$('note-status').textContent=`Read failed: ${e.message}`}
}
$('notes-search').oninput=e=>{notesQuery=e.target.value;renderNotesList()}
$('notes-new').onclick=async()=>{
  const raw=prompt('New markdown filename (e.g. notes/ideas.md):','notes.md')
  if(!raw||!raw.trim())return
  const rel=raw.trim().endsWith('.md')?raw.trim():raw.trim()+'.md'
  const r=await fetch('/api/notes/save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:rel,content:`# ${rel.replace(/\.md$/i,'')}\n\n`})})
  const j=await r.json().catch(()=>({}))
  if(r.ok&&j.ok){await loadNotes();await openNoteFile(rel,'edit')}
  else $('note-status').textContent=j.error||'Could not create note.'
}
$('note-save').onclick=async()=>{
  if(!selectedNote)return
  const b=$('note-save');b.disabled=true;$('note-status').textContent='Saving…'
  try{
    const r=await fetch('/api/notes/save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:selectedNote,content:$('note-editor').value})})
    const j=await r.json().catch(()=>({}))
    if(!r.ok||!j.ok)throw Error(j.error||`HTTP ${r.status}`)
    $('note-preview').innerHTML=renderMarkdown($('note-editor').value)
    $('note-status').textContent='Saved!'
  }catch(e){$('note-status').textContent=`Save failed: ${e.message}`}
  b.disabled=false
}
$('note-open').onclick=async()=>{
  if(!selectedNote)return
  await fetch('/api/notes/open',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:selectedNote})})
}
function setBoardTab(tab){
  boardTab=tab
  $('btab-feed').classList.toggle('on',tab==='feed')
  $('btab-raw').classList.toggle('on',tab==='raw')
  $('board-view').hidden=tab!=='feed'
  $('board-raw').hidden=tab!=='raw'
}
$('btab-feed').onclick=()=>setBoardTab('feed')
$('btab-raw').onclick=()=>setBoardTab('raw')
async function openLibrary(){
  playSfx('paper')
  $('notes-dialog').showModal()
  await loadNotes()
}
$('obj-library').onclick=openLibrary
$('notes-close').onclick=()=>$('notes-dialog').close()
$('notes-dialog').onclick=e=>{if(e.target===$('notes-dialog'))$('notes-dialog').close()}
function setGuideTab(tab){
  $('gtab-start').classList.toggle('on',tab==='start')
  $('gtab-room').classList.toggle('on',tab==='room')
  $('gtab-cmds').classList.toggle('on',tab==='cmds')
  $('guide-start').hidden=tab!=='start'
  $('guide-room').hidden=tab!=='room'
  $('guide-cmds').hidden=tab!=='cmds'
}
$('gtab-start').onclick=()=>setGuideTab('start')
$('gtab-room').onclick=()=>setGuideTab('room')
$('gtab-cmds').onclick=()=>setGuideTab('cmds')
$('guide-btn').onclick=()=>{playSfx('paper');setGuideTab('start');$('guide-sync-msg').textContent='';$('guide-dialog').showModal()}
$('guide-close').onclick=()=>$('guide-dialog').close()
$('guide-dialog').onclick=e=>{if(e.target===$('guide-dialog'))$('guide-dialog').close()}
$('guide-sync-btn').onclick=async()=>{
  const b=$('guide-sync-btn');b.disabled=true;$('guide-sync-msg').textContent='Syncing…'
  try{
    const r=await fetch('/api/club/sync',{method:'POST'})
    const j=await r.json().catch(()=>({}))
    if(!r.ok||!j.ok)throw Error('Sync failed')
    $('guide-sync-msg').textContent=j.hooks_ok?'Synced /nightshift & Antigravity hooks!':'Synced /nightshift!'
  }catch(e){$('guide-sync-msg').textContent=e.message}
  b.disabled=false
}
$('guide-proj-btn').onclick=()=>{$('guide-dialog').close();$('proj-status').textContent='';renderProjectList();$('project-dialog').showModal()}
$('guide-labels-btn').onclick=()=>{$('hints').click();$('guide-dialog').close()}
document.querySelectorAll('#guide-room .guide-card').forEach(card=>{
  card.onclick=()=>{
    const t=card.dataset.jump
    $('guide-dialog').close()
    if(t==='board')openBoard()
    else if(t==='library')openLibrary()
    else if(t==='club')$('obj-club').click()
    else if(t==='floor')$('obj-floor').click()
    else if(t==='recess')$('obj-recess').click()
    else if(t==='connect')$('obj-connect').click()
  }
})
async function openBoard(){
  resetBoardFilters()
  playSfx('chalk')
  setBoardTab('feed')
  $('board-status').textContent=''
  $('board-dialog').showModal()
  await loadBoard(false)
}
$('obj-board').onclick=openBoard
$('hud-board').onclick=openBoard
$('thread-form').onsubmit=async e=>{
  e.preventDefault()
  const inp=$('new-thread'),name=inp.value.trim()
  if(!name)return
  inp.disabled=true
  try{
    const r=await fetch('/api/board/thread',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({thread:name})})
    const j=await r.json().catch(()=>({}))
    if(r.ok&&j.ok){inp.value='';resetBoardFilters();selectedOrder=null;selectedThread=j.active_thread;await loadBoard(true)}
  }finally{inp.disabled=false;inp.focus()}
}
$('set-active-thread').onclick=async()=>{
  if(selectedOrder!==null||selectedThread==='__all__')return
  const r=await fetch('/api/board/thread',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({thread:selectedThread})})
  if(r.ok)await loadBoard(true)
}
$('rename-thread').onclick=async()=>{
  if(selectedOrder!==null||selectedThread==='__all__'||selectedThread==='General')return
  const next=prompt('Rename thread:',selectedThread)
  if(!next||!next.trim()||next.trim()===selectedThread)return
  const r=await fetch('/api/board/thread/rename',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({from:selectedThread,to:next.trim()})})
  const j=await r.json().catch(()=>({}))
  if(r.ok&&j.ok){selectedThread=j.thread;await loadBoard(true)}
  else $('board-status').textContent=j.error||'Rename failed.'
}
$('delete-thread').onclick=async()=>{
  if(selectedOrder!==null||selectedThread==='__all__'||selectedThread==='General')return
  if(!confirm(`Delete thread "#${selectedThread}" and its posts?`))return
  const r=await fetch('/api/board/thread/delete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({thread:selectedThread})})
  if(r.ok){selectedThread='General';await loadBoard(false)}
  else $('board-status').textContent='Thread deletion failed.'
}

// Floating Read-Only Live Chat Drawer
let lastChatRev=-1
const showChatToggle=$('show-chat')
showChatToggle.checked=localStorage.nightshiftChat!=='off'
function applyChatPref(){
  const on=showChatToggle.checked
  $('hud-chat').hidden=!on
  $('chat-sep').hidden=!on
  if(!on)$('chat-drawer').hidden=true
}
showChatToggle.onchange=()=>{localStorage.nightshiftChat=showChatToggle.checked?'on':'off';applyChatPref()}
applyChatPref()
async function loadChat(signal){
  try{
    const r=await fetch('/api/chat',{signal})
    const j=await r.json()
    if(signal?.aborted)return
    $('chat-thread').textContent=j.active_thread?`#${j.active_thread}`:''
    const feed=$('chat-feed')
    feed.replaceChildren()
    const msgs=j.messages||[]
    if(!msgs.length){
      feed.innerHTML='<div class="post-empty">No live chat messages yet. Invoke <b>/nightshift</b> in Antigravity and start chatting — messages appear here live.</div>'
      return
    }
    for(const m of msgs){
      const el=document.createElement('div')
      el.className='cmsg '+(m.sender==='user'?'user':'agent')
      const meta=m.sender==='user'
        ?`<span>You</span><time>${formatShortTime(m.time)}</time>`
        :`<img src="avatar${m.desk_index%12}.png" alt=""><span>${esc(m.role)}</span><time>${formatShortTime(m.time)}</time>`
      el.innerHTML=`<div class="cmsg-meta">${meta}</div><div class="cmsg-bubble"></div>`
      el.querySelector('.cmsg-bubble').textContent=m.text
      feed.append(el)
    }
    feed.scrollTop=feed.scrollHeight
  }catch{}
}
$('hud-chat').onclick=async()=>{
  const d=$('chat-drawer')
  d.hidden=!d.hidden
  if(!d.hidden)await loadChat()
}
$('chat-close').onclick=()=>{$('chat-drawer').hidden=true}
$('copy-thread-md').onclick=async()=>{
  const list=selectedPosts()
  const heading=selectedOrder!==null?`# Order #${selectedOrder} — Nightshift Progress`:
    selectedThread==='__all__'?'# Nightshift Club Progress Log':`# ${selectedThread} — Nightshift Progress`
  const md=[heading,'',...[...list].reverse().map(p=>`### ${p.role} (\`${p.agent}\` · Desk ${pad(p.desk_index+1)} · ${p.status}) — ${format(p.time)}\n\n${p.body}\n`)].join('\n')
  const btn=$('copy-thread-md')
  try{
    await navigator.clipboard.writeText(md)
    btn.textContent='Copied!'
    setTimeout(()=>{btn.textContent='Copy Markdown'},1600)
  }catch{
    setBoardTab('raw')
    $('board-status').textContent='Select and copy from the box above.'
  }
}
$('board-search').oninput=e=>{boardQuery=e.target.value;renderBoard()}
$('recap-thread').onclick=()=>{
  const inThread=selectedPosts()
  const todayKey=d=>{const x=new Date(d);return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`}
  const today=todayKey(Date.now())
  const todayPosts=inThread.filter(p=>todayKey(p.time)===today&&!isCheckInPost(p))
  const src=todayPosts.length?todayPosts:inThread.filter(p=>!isCheckInPost(p)).slice(0,15)
  const pinned=inThread.filter(p=>p.pinned)
  const files=new Set(),cmds=new Set()
  for(const p of src){
    for(const d of (p.details||[])){
      if(d.startsWith('FILE: '))files.add(d.slice(6))
      else if(d.startsWith('CMD: '))cmds.add(d.slice(5))
    }
  }
  const label=selectedOrder!==null?`Order #${selectedOrder}`:selectedThread==='__all__'?'All Threads':`#${selectedThread}`
  const dateStr=new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
  const lines=[`# ${label} — Daily Recap (${dateStr})`,'']
  if(pinned.length){
    lines.push('## Pinned Highlights')
    for(const p of pinned)lines.push(`- **${p.role}:** ${p.body}`)
    lines.push('')
  }
  lines.push(todayPosts.length?'## Updates Today':'## Recent Updates')
  if(!src.length)lines.push('- No completed updates yet.')
  for(const p of [...src].reverse())lines.push(`- **${p.role}** (${formatShortTime(p.time)}): ${p.body}`)
  if(files.size){
    lines.push('','## Files Touched')
    for(const f of files)lines.push(`- \`${f}\``)
  }
  if(cmds.size){
    lines.push('','## Commands Run')
    for(const c of cmds)lines.push(`- \`${c}\``)
  }
  $('recap-title').textContent=`Daily Recap · ${label}`
  $('recap-text').value=lines.join('\n')
  $('recap-status').textContent=''
  $('recap-dialog').showModal()
}
$('recap-copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('recap-text').value);$('recap-status').textContent='Copied recap to clipboard!'}
  catch{$('recap-status').textContent='Select and copy from the box above.'}
}
$('board-form').onsubmit=async e=>{
  e.preventDefault()
  const input=$('post-body'),body=input.value.trim()
  if(!body)return
  input.disabled=true
  try{
    const order=selectedOrder===null?null:groupOrders(selectedPosts())[0]
    const thread=order?postThread(order.root||order.latest):selectedThread==='__all__'?activeThread:selectedThread
    const payload={agent:$('post-agent').value,status:$('post-status').value,thread,source:'user',body}
    if(order){
      payload.order_id=order.id
      const cwd=orderCwd(order)
      if(cwd!=='global')payload.cwd=cwd
    }
    const r=await fetch('/api/board',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
    if(r.ok){input.value='';resetBoardFilters();await loadBoard(true)}
    else $('board-status').textContent=(await r.json().catch(()=>({}))).error||'Could not save post.'
  }catch{$('board-status').textContent='No save confirmation. Check the board before retrying.'}
  finally{input.disabled=false;input.focus()}
}
$('board-copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('board-md').value);$('board-status').textContent='Copied progress.md to clipboard.'}
  catch{$('board-status').textContent='Select and copy from the box above.'}
}
$('board-clear').onclick=async()=>{
  if(selectedOrder!==null)return
  const thread=selectedThread,all=thread==='__all__'
  if(!confirm(`${all?'Clear all threads':`Clear this thread (#${thread})`}? This removes all its orders and notes from progress.md.`))return
  try{
    const r=await fetch('/api/board/clear',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(all?{}:{thread})})
    if(!r.ok)throw Error()
    for(const group of groupOrders(boardPosts))if(all||group.posts.every(p=>postThread(p)===thread))openOrders.delete(group.key)
    resetBoardFilters()
    await loadBoard(true)
  }catch{alert('Could not clear the board. Please try again.')}
}

// Zoom & pan
$('plus').onclick=()=>zoom(scale+.25)
$('minus').onclick=()=>zoom(scale-.25)
$('reset').onclick=()=>zoom(1,true)
$('viewport').onwheel=e=>{e.preventDefault();zoom(scale+(e.deltaY<0?.15:-.15))}
$('viewport').onpointerdown=e=>{if(scale>1&&!e.target.closest('button')){drag=[e.clientX-x,e.clientY-y];$('viewport').setPointerCapture(e.pointerId)}}
$('viewport').onpointermove=e=>{if(drag){x=e.clientX-drag[0];y=e.clientY-drag[1];zoom(scale)}}
$('viewport').onlostpointercapture=()=>drag=null

$('club-reset').onclick=()=>{
  if(!defaultClubMd)return
  $('club-undo').hidden=true
  $('club-md').value=defaultClubMd
  clubDraft=parseClubTable(defaultClubMd)
  renderClubCards()
  $('club-status').textContent='Loaded defaults (click Save & Sync to apply).'
}
$('club-save').onclick=async()=>{
  const b=$('club-save');b.disabled=true;$('club-status').textContent='Saving…'
  try{
    const markdown=clubMode==='visual'?buildClubMd(clubDraft,$('club-md').value):$('club-md').value
    $('club-md').value=markdown
    const r=await fetch('/api/club',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({markdown,sync:true})})
    const j=await r.json().catch(()=>({}))
    if(!r.ok||!j.ok)throw Error(j.error||`HTTP ${r.status}`)
    data.roster=j.roster
    draw()
    $('club-undo').hidden=true
    $('club-status').textContent=j.synced?.ok?'Saved and synced. Run /nightshift for new assignments.':`Saved, sync failed: ${j.synced?.opencode?.error||j.synced?.antigravity?.error||'Check settings.'}`
  }catch(e){$('club-status').textContent=`Save failed: ${e.message}`}
  b.disabled=false
}
$('sync-skills').onclick=async()=>{
  const b=$('sync-skills');b.disabled=true;$('sync-action').textContent='Syncing…'
  try{
    const r=await fetch('/api/club/sync',{method:'POST'})
    const j=await r.json().catch(()=>({}))
    if(!r.ok||!j.ok)throw Error(j.antigravity?.error||j.opencode?.error||`HTTP ${r.status}`)
    $('sync-action').textContent='Synced /nightshift to Antigravity & OpenCode.'
  }catch(e){$('sync-action').textContent=`Sync failed: ${e.message}`}
  b.disabled=false
}
$('disconnect-sessions').onclick=async()=>{
  const b=$('disconnect-sessions');b.disabled=true;$('sync-action').textContent='Disconnecting…'
  try{
    const r=await fetch('/api/session/disconnect',{method:'POST'})
    if(!r.ok)throw Error(`HTTP ${r.status}`)
    $('sync-action').textContent='Disconnected active sessions. Run /nightshift to reconnect.'
  }catch(e){$('sync-action').textContent=`Failed: ${e.message}`}
  b.disabled=false
}
async function connector(endpoint,button){
  const b=$(button);b.disabled=true;$('oc-action').textContent='Working…'
  try{
    const r=await fetch(endpoint,{method:'POST'})
    const j=await r.json().catch(()=>({}))
    if(!r.ok||!j.ok)throw Error(j.error||`HTTP ${r.status}`)
    $('oc-action').textContent=endpoint==='/api/connect'?'Plugin installed. Run /reload in OpenCode, then /nightshift when ready to connect.':'Disconnected. Run /reload in OpenCode to apply.'
  }catch(e){$('oc-action').textContent=`Connector failed: ${e.message}`}
  b.disabled=false
}
$('oc-connect').onclick=()=>connector('/api/connect','oc-connect')
$('oc-disconnect').onclick=()=>connector('/api/disconnect','oc-disconnect')
document.onkeydown=e=>{
  if($('station').open||sample)return
  if($('settings').open||$('club-dialog').open||$('board-dialog').open)return
  if(e.key==='ArrowRight')choose(6*floor()+(chosen+1)%6,$('agent-dialog').open)
  if(e.key==='ArrowLeft')choose(6*floor()+(chosen+5)%6,$('agent-dialog').open)
}

// Recess is cosmetic: it never writes to the server or the signal history.
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const stillOffice=()=>!!(window.nsPrefs?.static||window.nsPrefs?.text||reduced.matches)
let breaks=localStorage.nightshiftBreaks!=='off'&&!reduced.matches
// Feet on the two separate sofa cushions, library aisle, window, and front aisle.
const quietSpots=[[340,150],[377,165],[412,221],[104,185],[201,254],[278,291]]
const stages=[[321,150],[390,169],[416,228],[123,195],[213,261],[263,284]]
const quietNames=['Napping','Reading','Scrolling','Stretching','Checking sums','Coffee break']
const nightIdle=['Tuning the guitar','Listening for the bass line','Checking the microphone','Tapping drumsticks','Sketching on her tablet','Sipping coffee']
// Keep decoded sprite sheets in the page. The local server can go away
// mid-scene, and its no-store responses cannot be fetched again offline.
const sheets=new Map()
function loadSheet(path){
  if(sheets.has(path))return sheets.get(path)
  const image=new Image()
  sheets.set(path,image)
  image.onerror=()=>sheets.delete(path)
  image.src=path
  return image
}
function preloadRecess(){
  loadSheet('recess.png')
  loadSheet('midnight-walk.png')
  loadSheet('midnight-antics.png')
  scenes.forEach((_,j)=>loadSheet(`antics${j}.png`))
}
const resting=quietSpots.map(([x,y],j)=>{
  const node=document.createElement('button')
  node.className='walker quiet idle'
  node.dataset.member=j
  node.style.cssText=`left:${x/5.2}%;top:${y/3.26}%;width:${8.4*stature(j)}%;--column:${20*j}%;--delay:${-j*.83}s;--tempo:${4.8+j*.26}s`
  node.innerHTML='<span class="pose"></span><span class="tag"><i></i><span></span></span>'
  node.onclick=()=>choose(floor()*6+j,true)
  return node
})
function refill(rows,last){
  const order=rows.map((_,i)=>i)
  for(let i=order.length-1;i>0;i--){
    const k=Math.floor(Math.random()*(i+1))
    ;[order[i],order[k]]=[order[k],order[i]]
  }
  if(order[0]===last)order.reverse()
  return order
}
// Each member has three scenes, each spanning two 12-frame strips.
const midnightScenes=[
  [['Guitar solo','C-can you hear me?',3,'Perfect! Keep going!'],['Stage fright','Too many eyes…',2,'It’s just the cat!'],['Shy peace sign','Like this…?',2,'That’s the one!']],
  [['Bass check','Hear that bass?',0,'Is that the server?'],['Setlist roulette','Let the dice decide.',3,'We only have four songs.'],['Deadpan pose','This is my smile.',2,'I can tell!']],
  [['Rhythm guitar','From the chorus!',0,'I’m right behind you.'],['Fan service','For the front row!',1,'The cat approves.'],['Band photo','Everyone say cheese!',3,'Wait for Bocchi!']],
  [['Drum roll','Count me in!',2,'One, two, three, four!'],['Count-in','Ready, Ryo?',1,'Since yesterday.'],['Victory pose','One more photo!',0,'I just un-froze…']],
  [['Morning wave','Good morning!',0,'H-hi, Aoba!'],['Sketch break','Hold that pose!',5,'Can I keep my mug?'],['Color study','A little more pink?',3,'Perfect for the poster!']],
  [['Mic check','Is this thing on?',1,'Ask the neighbors.'],['Cat supervisor','Meet our reviewer.',3,'Paw print approved.'],['Lost chapter','Found the manual!',2,'Is it illustrated?']]
]
const sceneSets=[...scenes,...midnightScenes]
const queue=sceneSets.map((rows,i)=>i<6?refill(rows):[0,1,2])
const cooldown=()=>45000+Math.random()*45000
let trips=[],nextBreak=performance.now()+cooldown(),rotation=[],lastActor
// Keep the completion signal in history while freeing the character for recess.
const canRest=id=>['idle','done'].includes(agent(id).status)
let completionTimer
function completionDelay(id){
  const a=agent(id)
  if(a.status!=='done')return 0
  const age=Date.now()-(a.events[0]?.time||0)
  return age>=0?Math.max(0,4000-age):0
}
function nextIdle(){
  const available=j=>canRest(6*floor()+j)&&!completionDelay(6*floor()+j)
  if(!rotation.some(available))rotation=refill(scenes,lastActor).filter(available)
  const index=rotation.findIndex(available)
  if(index<0)return
  return rotation.splice(index,1)[0]
}
function syncRecess(){
  const trip=trips[0]
  if(trip&&(Math.floor(trip.id/6)!==floor()||trip.sample!==sample||
      (!sample&&!canRest(trip.id)))){
    stopTrip(trip);trips=[]
  }
  clearTimeout(completionTimer)
  let wake=Infinity
  resting.forEach((node,j)=>{
    const id=6*floor()+j
    const delay=completionDelay(id)
    if(delay&&breaks&&!stillOffice())wake=Math.min(wake,delay)
    if(stillOffice()||!breaks||!canRest(id)||delay){
      node.remove()
      return
    }
    node.classList.toggle('wandering',trips[0]?.id===id)
    node.style.width=`${8.4*stature(j)}%`
    node.title=`${name(id)} · ${floor()?nightIdle[j]:quietNames[j]}`
    node.setAttribute('aria-label',node.title)
    node.querySelector('.tag span').textContent=tagName(id)
    node.classList.toggle('selected',chosen===id)
    if(!node.isConnected)$('world').append(node)
  })
  if(Number.isFinite(wake))completionTimer=setTimeout(draw,wake)
}
function stopTrip(t){
  nextBreak=performance.now()+cooldown()
  t.node.remove()
  t.reply.remove()
  seatNodes[t.j]?.node.classList.remove('wandering')
}
function showBreaks(){
  if(!breaks){trips.forEach(stopTrip);trips=[]}
  nextBreak=performance.now()+cooldown()
  draw()
}
$('obj-recess').onclick=()=>{playSfx('cat');breaks=!breaks;localStorage.nightshiftBreaks=breaks?'on':'off';showBreaks()}
function startTrip(now,requested){
  if(trips.length||stillOffice()||document.hidden)return
    const j=requested??nextIdle()
    if(j===undefined)return
    const id=floor()*6+j,far=j<3
    if(!canRest(id)&&!(sample&&requested!==undefined))return
    const walk=loadSheet(floor()?'midnight-walk.png':'recess.png')
    if(!walk.complete||!walk.naturalWidth)return
    const sheet=loadSheet(floor()?'midnight-antics.png':`antics${j}.png`)
    lastActor=j
    const start=resting[j].isConnected?quietSpots[j]:[seats[j][0],seats[j][1]+23]
    const end=stages[j],row=queue[id].shift()
    if(!queue[id].length)queue[id]=refill(sceneSets[id],row)
    const [title,line,partner,answer]=sceneSets[id][row]
    const reply=document.createElement('span')
    reply.className='reply';reply.textContent=name(6*floor()+partner)+': '+answer
    const node=document.createElement('button')
    node.className='walker idle '+(far?'far':'near')
    // Komaro's standing art spans 65 pixels, the others span 64.
    const ratio=stature(j)*(j===0?64/65:1)
    node.style.width=`${8.4*ratio}%`
    node.innerHTML=`<canvas class="pose" width="96" height="96"></canvas><span class="tag"><i></i>${esc(tagName(id))}</span><span class="joke">${esc(name(id))}: ${esc(line)}</span>`
    node.title=title
    const ctx=node.firstChild.getContext('2d')
    ctx.drawImage(walk,j*56,0,56,72,20,20,56,72)
    node.style.left=`${start[0]/5.2}%`
    node.style.top=`${start[1]/3.26}%`
    $('world').append(node)
    node.setAttribute('aria-label',name(id)+' on recess')
    node.onclick=()=>choose(id,true)
    trips.push({id,j,node,ctx,walk,sheet,start,end,far,row:floor()?3*j+row:row,partner,reply,ratio,at:now,duration:Math.hypot(end[0]-start[0],end[1]-start[1])*character(id)[3]+400,sample})
    draw()
}
function animate(now){
  const hadTrip=trips.length>0
  trips=trips.filter(t=>{
    const {id,j,node,start,end,far,row,duration,partner,reply}=t
    const elapsed=now-t.at,hold=5400
    if((!sample&&!canRest(id))||Math.floor(id/6)!==floor()||sample!==t.sample||elapsed>=2*duration+hold){
      stopTrip(t);return false
    }
    const home=elapsed>duration+hold,play=elapsed>=duration&&!home
    const progress=Math.min(1,home?(2*duration+hold-elapsed)/duration:elapsed/duration)
    const px=start[0]+(end[0]-start[0])*progress
    const py=start[1]+(end[1]-start[1])*progress+(far||j===3?-5:6)*Math.sin(Math.PI*progress)
    const phase=Math.floor(play?(elapsed-duration)*(id>=6?72:36)/hold:elapsed/(id>=6?75:135))
    const pose=play?[7,7,0,3][Math.floor(phase/4)%4]:[0,1,0,2][phase%4]
    const listener=resting[partner].isConnected?resting[partner]:seatNodes[partner].node
    const flip=play?(parseFloat(listener.style.left)*5.2>px?1:-1):((end[0]<start[0])!==home?-1:1)
    const answering=play&&elapsed-duration>2600
    node.classList.toggle('play',play&&!answering);node.classList.toggle('selected',chosen===id)
    if(answering&&canRest(6*floor()+partner)){
      if(reply.parentNode!==listener)listener.append(reply)
    }else reply.remove()
    node.style.left=`${px/5.2}%`;node.style.top=`${py/3.26}%`
    const art=node.firstChild
    art.classList.toggle('antic',play)
    const full=play&&t.sheet.complete&&t.sheet.naturalWidth>0
    const frame=full?phase%(id>=6?24:12):24+(id>=6?phase%8:pose)
    if(frame!==t.frame){
      t.ctx.clearRect(0,0,96,96)
      if(full)t.ctx.drawImage(t.sheet,frame%12*96,(id>=6?2*row+Math.floor(frame/12):row)*96,96,96,0,0,96,96)
      else t.ctx.drawImage(t.walk,j*56,(id>=6?phase%8:pose)*72,56,72,20,20,56,72)
      t.frame=frame
    }
    art.style.transform=`scaleX(${flip})`
    if(!play&&j<2&&px>=245&&px<=353){
      const y=100*(92/96)+(41.5+.43*px-py)/(.749*t.ratio)
      art.style.clipPath=`polygon(0 0,100% 0,100% ${y+flip*16}%,0 ${y-flip*16}%)`
    }else art.style.clipPath=''
    return true
  })
  if(hadTrip&&!trips.length)draw()
}

// No frame timer between scenes. Pause the scene clock, not just its draws,
// so opening a dialog or switching tabs does not jump past the animation.
let motionTimer,motionFrame,lastMotionFrame=-Infinity,motionPausedAt=null
function scheduleMotion(){
  clearTimeout(motionTimer)
  cancelAnimationFrame(motionFrame)
  if(motionPausedAt!==null||stillOffice()||document.hidden)return
  if(trips.length){
    const cap=Number(window.nsPrefs?.fps??20)
    const interval=Number.isFinite(cap)&&cap>=0?(cap===0?0:1000/cap):50
    const frame=now=>{
      if(now-lastMotionFrame+.5<interval){
        motionFrame=requestAnimationFrame(frame)
        return
      }
      lastMotionFrame=now
      animate(now)
      scheduleMotion()
    }
    const wait=interval-(performance.now()-lastMotionFrame)-17
    // Don't wake on every RAF tick for a low cap; align the actual paint to RAF.
    if(wait>0)motionTimer=setTimeout(()=>{motionFrame=requestAnimationFrame(frame)},wait)
    else motionFrame=requestAnimationFrame(frame)
  }else if(breaks&&resting.some(node=>node.isConnected)){
    motionTimer=setTimeout(()=>{
      const now=performance.now()
      nextBreak=now+cooldown()
      startTrip(now)
      scheduleMotion()
    },Math.max(0,nextBreak-performance.now()))
  }
}
function updateMotion(){
  const now=performance.now()
  const paused=document.hidden||stillOffice()||!!document.querySelector('dialog[open]')
  document.documentElement.classList.toggle('room-motion-paused',paused)
  if(paused){
    if(motionPausedAt===null)motionPausedAt=now
  }else if(motionPausedAt!==null){
    for(const trip of trips)trip.at+=now-Math.max(motionPausedAt,trip.at)
    motionPausedAt=null
    lastMotionFrame=-Infinity
  }
  scheduleMotion()
}
const dialogObserver=new MutationObserver(updateMotion)
for(const dialog of document.querySelectorAll('dialog')){
  dialogObserver.observe(dialog,{attributes:true,attributeFilter:['open']})
}
showBreaks()
updateMotion()

let previous='',syncFails=0,syncTimer,syncing=false,statusRequest
let backgroundViews=new AbortController()
let slowOffice=!!window.nsPrefs?.slow
function scheduleSync(immediate=false){
  clearTimeout(syncTimer)
  if(syncing||document.hidden)return
  syncTimer=setTimeout(sync,immediate?0:slowOffice?5000:1100)
}
async function sync(){
  if(document.hidden||syncing)return
  syncing=true
  const request=new AbortController()
  const views=backgroundViews.signal
  statusRequest=request
  try{
    const res=await fetch('/api/status',{signal:AbortSignal.any([request.signal,AbortSignal.timeout(4000)])})
    if(!res.ok)throw Error()
    const text=await res.text()
    if(request.signal.aborted)return
    syncFails=0
    if(text!==previous||!online){
      const old=data
      if(!online&&!stillOffice())preloadRecess()
      data=JSON.parse(text);previous=text;online=true;draw()
      if(!sample)checkStatusAlerts(old)
      if(typeof announce==='function')announce(old)
    }else if($('agent-dialog').open){
      renderDetails()
    }
    const rev=JSON.stringify([data.project,data.board_count,data.board_rev])
    if($('board-dialog').open&&rev!==lastBoardCount){lastBoardCount=rev;loadBoard(true,views)}
    if(!$('chat-drawer').hidden&&(data.chat_rev||0)!==lastChatRev){lastChatRev=data.chat_rev||0;loadChat(views)}
  }catch{
    if(!request.signal.aborted){
      syncFails++
      if(online&&syncFails>=3){online=false;draw()}
    }
  }finally{
    statusRequest=null
    syncing=false
    scheduleSync(request.signal.aborted)
  }
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    statusRequest?.abort()
    backgroundViews.abort()
    lastBoardCount=lastChatRev=-1
  }else backgroundViews=new AbortController()
  updateMotion()
  scheduleSync(!document.hidden)
})
function refreshOfficeMotion(){
  if(stillOffice()){
    trips.forEach(stopTrip);trips=[]
    speech.remove()
  }else preloadRecess()
  updateMotion()
  draw()
}
reduced.addEventListener('change',refreshOfficeMotion)
window.addEventListener('ns-prefs-change',()=>{
  refreshOfficeMotion()
  const slow=!!window.nsPrefs?.slow
  if(slow!==slowOffice){
    slowOffice=slow
    scheduleSync()
  }
})
document.addEventListener('DOMContentLoaded',()=>{
  slowOffice=!!window.nsPrefs?.slow
  refreshOfficeMotion()
  scheduleSync()
},{once:true})
async function resizeRoom(mode){
  playSfx('pop')
  try{
    const result=await fetch('/api/window/'+mode,{method:'POST'}).then(r=>r.json())
    if(!result.docked&&!result.restored)throw Error()
  }catch{alert('Could not resize the clubroom. Open the desktop window from the Nightshift tray icon.')}
}
$('mini-btn').onclick=()=>resizeRoom('mini')
$('mini-expand').onclick=()=>resizeRoom('full')
sync()
