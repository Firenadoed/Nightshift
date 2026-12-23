const $=id=>document.getElementById(id)
const icons={camera:'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0'}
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
const stature=j=>(heights[j]??160)/160
const tasks=['Coordinate the ablation study plan','Search 2024–2026 papers on RAG faithfulness','Run baseline vs proposed benchmark','Verify test split for data leakage','Review methodology for confounders','Plot accuracy vs latency curve','Draft evaluation protocol','Clean and deduplicate corpus','Compute bootstrap confidence intervals','Draft RRL comparison table','Pin Python environment requirements','Export BibTeX citations']
const examples=['Reviewed the current findings.','Checking the next step against the club roster.','Opened the workspace and loaded the task.']
const demo=defaultRoster.map((d,i)=>{
  const status=['working','working','working','blocked','idle','working'][i%6]
  return {status,events:[status==='blocked'?'Waiting for review before continuing.':status==='idle'?'Paused after the last check.':tasks[i],...examples].map((text,j)=>({status:j?'working':status,text,time:Date.now()-1000*(12+i*7+93*j)}))}
})
let sample=localStorage.nightshiftMode==='demo',data={},online=false,chosen=0,scale=1,x=0,y=0,drag,defaultClubMd=''
const seatNodes=[]
const floor=()=>Math.floor(chosen/6)
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const trim=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s
const agent=i=>sample?demo[i]:data.office?.[desk(i).id]||{status:'idle',events:[]}
const shortName=i=>cast[i%6][0].split(' ')[i%6===5?1:0]
const name=i=>sample?shortName(i):(agent(i).label||desk(i).name)
const tagName=i=>trim(name(i),18)
const pad=n=>String(n).padStart(2,'0')
const avatar=i=>`<img class="portrait" src="avatar${i%6}.png" alt="">`
const format=t=>new Date(t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',second:'2-digit'})

function choose(i,openDetails=false){
  if(floor()!==Math.floor(i/6))zoom(1,true)
  chosen=i
  draw()
  if(openDetails&&!$('agent-dialog').open)$('agent-dialog').showModal()
}

function draw(){
  const f=floor()
  const floorLabel=f?'Lab annex':'Research club'
  $('floor-tag').textContent=`Floor ${f+1}/2 · ${floorLabel} (click to switch)`
  $('mode-tag').textContent=sample?'Demo mode (click for Live)':'Live mode (click for Demo)'
  $('recess-tag').textContent=breaks?'Recess on (click to pause)':'Recess off (click to resume)'
  $('world').style.backgroundImage=`url(room${f}.png)`
  // Seats are built once and updated in place so CSS animations don't reset.
  if(!seatNodes.length){
    for(let j=0;j<6;j++){
      const node=document.createElement('button')
      const u=(j%3-1)*85,v=j<3?-59:59
      node.className='seat '+(j<3?'far ':'near ')+'idle'
      node.style.left=(260+u-v)/5.2+'%'
      node.style.top=(172+.43*(u+v))/3.26+'%'
      node.style.setProperty('--column',`${j*20}%`)
      node.style.setProperty('--stature',stature(j))
      node.style.setProperty('--offset',`${-j*.19}s`)
      node.innerHTML=`<span class="laptop"></span><span class="member"></span><span class="tag"><i></i><span></span></span>`
      node.onclick=()=>choose(j+6*floor(),true)
      $('world').append(node)
      seatNodes.push({node,name:node.querySelector('.tag span')})
    }
  }
  let count=0
  for(let j=0;j<6;j++){
    const i=j+6*f,a=agent(i)
    const trip=trips.find(t=>t.j===j)
    const wandering=!!trip&&Math.floor(trip.id/6)===f
    if(trip&&!wandering)trip.node.remove()
    const state=`${a.status}${chosen===i?' selected':''}${wandering?' wandering':''}`
    const node=seatNodes[j].node
    node.className='seat '+(j<3?'far ':'near ')+state
    node.setAttribute('aria-label',`${name(i)}: ${a.status}`)
    node.title=name(i)
    seatNodes[j].name.textContent=tagName(i)
    count+=Number(a.status==='working')
  }
  $('count').textContent=`${floorLabel} · ${count}/6 working`

  const a=agent(chosen),ev=a.events,d=desk(chosen)
  const sub=!sample&&a.label&&a.label!==d.name?` · ${d.name}`:` · ${d.id}`
  $('details').innerHTML=`<div class="profile">${avatar(chosen)}<div><h3>${esc(name(chosen))}</h3><div class="row"><span class="badge ${a.status}"><i></i>${a.status}</span><span class="meta">Desk ${pad(chosen+1)}${esc(sub)}</span></div></div></div>
  ${d.job?`<h4>CLUB JOB</h4><p class="job-line">${esc(d.job)}</p>`:''}
  <h4>${sample?'ASSIGNMENT':'LATEST SIGNAL'}</h4><p id="task"></p>
  <div class="bio"><b>${cast[chosen%6][0]}</b>${heights[chosen%6]?` · ${heights[chosen%6]} cm`:''}<br>${cast[chosen%6][1]}<p>${cast[chosen%6][2]}</p><button id="scene">▶ Play character scene</button></div>
  <div class="feed"><h2>${icon('camera')} Work snapshots</h2></div>`
  $('scene').disabled=!sample&&a.status!=='idle'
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
    item.innerHTML=`<i></i><div class="row">${e.status}<time>${format(e.time)}</time></div><p></p>`
    item.lastChild.textContent=e.text;$('details').append(item)
  }

  const connState=sample?'#bba5ff':online?'#63e7bc':'#ffb363'
  $('signal').textContent=sample?'Demo':online?'Live':'Offline'
  $('signal').parentElement.style.setProperty('--state',connState)
  $('obj-connect').style.setProperty('--state',connState)

  const sk=data.connections?.skills||{}
  $('skills-status').textContent=`Antigravity skill: ${sk.antigravity?'synced':'not synced'} · OpenCode command: ${sk.opencode?'synced':'not synced'}`
  const opted=data.connections?.opted_in||0
  $('ag').textContent=opted?`${opted} session${opted===1?'':'s'} connected via /nightshift`:(data.connections?.folders?`Standby (${data.connections.folders} local transcripts; waiting for /nightshift)`:'Waiting for /nightshift in Antigravity')
  $('oc').textContent=data.connections?.plugin?(data.connections?.opencode_active?'Plugin installed · session connected via /nightshift':'Plugin installed · waiting for /nightshift'):'Connector not installed'
  const plugin=!!data.connections?.plugin
  $('oc-connect').textContent=plugin?'Reinstall connector':'Connect OpenCode'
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

// Room object actions
$('obj-floor').onclick=()=>choose((chosen+6)%12)
$('obj-connect').onclick=()=>$('settings').showModal()
$('obj-mode').onclick=()=>{sample=!sample;localStorage.nightshiftMode=sample?'demo':'live';draw()}
$('obj-club').onclick=async()=>{
  $('club-status').textContent='Loading…'
  $('club-dialog').showModal()
  try{
    const r=await fetch('/api/club')
    const j=await r.json()
    $('club-path').textContent=j.path||''
    $('club-md').value=j.markdown||''
    defaultClubMd=j.default_markdown||''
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
$('prev').onclick=()=>choose(6*floor()+(chosen+5)%6,true)
$('next').onclick=()=>choose(6*floor()+(chosen+1)%6,true)
for(const id of ['settings','club-dialog','agent-dialog']){
  $(id).onclick=e=>{if(e.target===$(id))$(id).close()}
}

// Zoom & pan
$('plus').onclick=()=>zoom(scale+.25)
$('minus').onclick=()=>zoom(scale-.25)
$('reset').onclick=()=>zoom(1,true)
$('viewport').onwheel=e=>{e.preventDefault();zoom(scale+(e.deltaY<0?.15:-.15))}
$('viewport').onpointerdown=e=>{if(scale>1&&!e.target.closest('button')){drag=[e.clientX-x,e.clientY-y];$('viewport').setPointerCapture(e.pointerId)}}
$('viewport').onpointermove=e=>{if(drag){x=e.clientX-drag[0];y=e.clientY-drag[1];zoom(scale)}}
$('viewport').onlostpointercapture=()=>drag=null

$('club-reset').onclick=()=>{if(defaultClubMd){$('club-md').value=defaultClubMd;$('club-status').textContent='Loaded default template (click Save & Sync to apply).'}}
$('club-save').onclick=async()=>{
  const b=$('club-save');b.disabled=true;$('club-status').textContent='Saving…'
  try{
    const r=await fetch('/api/club',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({markdown:$('club-md').value,sync:true})})
    const j=await r.json().catch(()=>({}))
    if(!r.ok||!j.ok)throw Error(j.error||`HTTP ${r.status}`)
    $('club-status').textContent=j.synced?.ok?'Saved club.md and synced /nightshift to Antigravity & OpenCode.':'Saved club.md (some skill sync failed).'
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
  if($('settings').open||$('club-dialog').open)return
  if(e.key==='ArrowRight')choose(6*floor()+(chosen+1)%6,$('agent-dialog').open)
  if(e.key==='ArrowLeft')choose(6*floor()+(chosen+5)%6,$('agent-dialog').open)
}

// Recess is cosmetic: it never writes to the server or the signal history.
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let breaks=localStorage.nightshiftBreaks!=='off'&&!reduced.matches
const scenes=[
  [
    [[276,143],[7,7,5,7],'…Half an anpan?',1,'You keep the bigger half.'],
    [[276,138],[0,5,0,3],'…It’s 42.',1,'I’m still writing the question.'],
    [[273,146],[3,0,5,5],'…Dropped the forms.',3,'I’ve got the other end!']
  ],[
    [[277,137],[7,7,7,0],'“A quiet afternoon…”',2,'Want me to fix that?'],
    [[360,179],[7,0,3,0],'Who edited my minutes?',2,'Now they rhyme!'],
    [[276,145],[7,7,0,5],'Why are there letters in math?',0,'…Move x to the left.']
  ],[
    [[360,179],[7,7,3,7],'New poster. Mostly me.',4,'And who paid for it?'],
    [[360,175],[7,3,6,7],'Smile! We’re live!',1,'We’re in a meeting!'],
    [[274,143],[7,7,6,3],'I automated roll call.',4,'It marked you late.']
  ],[
    [[158,242],[7,3,7,3],'I’ll take both shifts!',1,'You already took three.'],
    [[158,237],[0,4,0,4],'Warm-up lap, everyone!',5,'I’ll time you. From here.'],
    [[244,271],[7,3,0,5],'Ume, are you free…?',1,'To proofread? Of course.']
  ],[
    [[244,277],[7,7,7,0],'Tan. One tiny question.',2,'I can explain the drone.'],
    [[158,242],[7,7,3,7],'Your lunch is covered.',0,'…Thank you.'],
    [[244,276],[7,7,0,7],'No receipt, no refund.',2,'What about a selfie?']
  ],[
    [[244,277],[7,7,5,7],'Five more minutes…',3,'That was the whole meeting.'],
    [[244,274],[7,0,3,0],'I promised you a seedling.',0,'…You remembered.'],
    [[158,241],[7,7,0,7],'That’s a beetle, Tan.',2,'Then why is it in my code?']
  ]
]
const turns=Array(6).fill(0)
let trips=[],nextBreak=0,cursor=0
const shuffle=[2,4,1,0,3,5]
function stopTrip(t){
  t.node.remove()
  t.reply.remove()
  seatNodes[t.j]?.node.classList.remove('wandering')
}
function showBreaks(){
  if(!breaks){trips.forEach(stopTrip);trips=[]}
  draw()
}
$('obj-recess').onclick=()=>{breaks=!breaks;localStorage.nightshiftBreaks=breaks?'on':'off';nextBreak=0;showBreaks()}
function startTrip(now,requested){
  for(let tries=0;tries<6;tries++){
    const j=requested??shuffle[cursor++%6],id=floor()*6+j,far=j<3
    if(agent(id).status!=='idle'&&!(sample&&requested!==undefined))continue
    const u=(j%3-1)*85,v=far?-59:59
    const start=[260+u-v,192+.43*(u+v)]
    const [end,frames,line,partner,answer]=scenes[j][turns[j]++%scenes[j].length]
    const reply=document.createElement('span')
    reply.className='reply';reply.textContent=shortName(partner)+': '+answer
    const node=document.createElement('button')
    node.className='walker idle '+(far?'far':'near')
    // Komaro's standing art spans 65 pixels, the others span 64.
    const ratio=stature(j)*(j===0?64/65:1)
    node.style.width=`${9.7*ratio}%`
    node.innerHTML=`<span class="pose"></span><span class="tag"><i></i>${esc(tagName(id))}</span><span class="joke">${shortName(j)}: ${line}</span>`
    node.setAttribute('aria-label',name(id)+' on recess')
    node.onclick=()=>choose(id,true)
    trips.push({id,j,node,start,end,far,frames,partner,reply,ratio,at:now,duration:Math.hypot(end[0]-start[0],end[1]-start[1])*cast[j][3]+400,sample})
    return
  }
}
function animate(){
  if((!breaks&&!trips.length)||document.hidden)return
  const now=performance.now()
  trips=trips.filter(t=>{
    const {id,j,node,start,end,far,frames,duration,partner,reply}=t
    const elapsed=now-t.at,hold=5400
    if((!sample&&agent(id).status!=='idle')||Math.floor(id/6)!==floor()||sample!==t.sample||elapsed>=2*duration+hold){
      nextBreak=now+1600
      stopTrip(t);return false
    }
    const home=elapsed>duration+hold,play=elapsed>=duration&&!home
    const progress=Math.min(1,home?(2*duration+hold-elapsed)/duration:elapsed/duration)
    const px=start[0]+(end[0]-start[0])*progress
    const py=start[1]+(end[1]-start[1])*progress+(far?-7:10)*Math.sin(Math.PI*progress)
    const phase=Math.floor(play?(elapsed-duration)/cast[j][4]:elapsed/135)
    const pose=play?frames[phase%frames.length]:[0,1,0,2][phase%4]
    const flip=play?(partner%3*85+(partner<3?234:116)>px?1:-1):((end[0]<start[0])!==home?-1:1)
    if(!node.isConnected)$('world').append(node)
    seatNodes[j].node.classList.add('wandering')
    const answering=play&&elapsed-duration>2600
    node.classList.toggle('play',play&&!answering);node.classList.toggle('selected',chosen===id)
    if(answering&&!reply.isConnected)seatNodes[partner].node.append(reply)
    if(!answering)reply.remove()
    node.style.left=`${px/5.2}%`;node.style.top=`${py/3.26}%`
    const art=node.firstChild
    art.style.backgroundPosition=`${j*20}% ${pose*100/7}%`
    art.style.transform=`translateY(${pose===4?'-13%':pose===6?'-5%':'0%'}) scaleX(${flip})`
    if(far){
      const y=100+(15+.43*px-py)/(.65*t.ratio)
      art.style.clipPath=`polygon(0 0,100% 0,100% ${y+flip*16}%,0 ${y-flip*16}%)`
    }
    return true
  })
  if(breaks&&now>=nextBreak&&!trips.length){
    startTrip(now)
    nextBreak=now+2600+Math.random()*2400
  }
}
draw();showBreaks();setInterval(animate,50)
let previous=''
async function sync(){
  try{
    const res=await fetch('/api/status',{signal:AbortSignal.timeout(3500)})
    if(!res.ok)throw Error()
    const text=await res.text()
    if(text!==previous||!online){data=JSON.parse(text);previous=text;online=true;draw()}
  }catch{if(online){online=false;draw()}}
  setTimeout(sync,1100)
}
sync()
