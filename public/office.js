const $=id=>document.getElementById(id)
const icons={building:'M3 21h18M5 21V4h10v17m0-12h5v12M8 8h1m2 0h1M8 12h1m2 0h1M9 21v-5h2v5',team:'M3 20v-2a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v2M9 10a4 4 0 1 1 0-8 4 4 0 0 1 0 8M16 3q6 3 0 7m2 4q4 1 3 6',plug:'M7 3v6m10-6v6M4 9h16M6 9v3a6 6 0 0 0 12 0V9m-6 9v4',camera:'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0'}
const icon=name=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" width="17" height="17" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon))
document.querySelector('.crumb').textContent='/　 Agent clubroom'
const roles=['opencode','antigravity','dev','qa','res','designer','pm','arch','ops','gate','codex','claude']
const titles=['OpenCode','Antigravity','Developer','QA','Research','Designer','Manager','Architect','DevOps','Review','Codex','Claude']
const names=['Momo','Ren','Mika','Yui','Rin','Sora','Leo','Ava','Rae','Finn','Kai','Oli']
const tasks=['Implement the map comparison view','Review the new office layout','Build the data import pipeline','Check desktop and mobile layouts','Compare cluster stability scores','Design the new map legend','Plan the next release','Review the event stream design','Prepare a local release build','Audit the release checklist','Refactor the sidebar','Check the latest notes']
const examples=['Reviewed the current implementation.','Checking the next step against the project requirements.','Opened the workspace and loaded the task.']
const demo=roles.map((id,i)=>{
  const status=['working','working','working','blocked','idle','working'][i%6]
  return {status,events:[status==='blocked'?'Waiting for review before continuing.':status==='idle'?'Paused after the last check.':tasks[i],...examples].map((text,j)=>({status:j?'working':status,text,time:Date.now()-1000*(12+i*7+93*j)}))}
})
let sample=localStorage.nightshiftMode==='demo',data={},online=false,chosen=0,scale=1,x=0,y=0,drag
const floor=()=>Math.floor(chosen/6)
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const trim=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s
const agent=i=>sample?demo[i]:data.office?.[roles[i]]||{status:'idle',events:[]}
const name=i=>sample?names[i]:(agent(i).label||titles[i])
const tagName=i=>trim(name(i),18)
const pad=n=>String(n).padStart(2,'0')
const avatar=i=>`<img class="portrait" src="avatar${i%6}.png" alt="">`
const format=t=>new Date(t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',second:'2-digit'})
function choose(i){if(floor()!==Math.floor(i/6))zoom(1,true);chosen=i;draw()}
function draw(){
  const f=floor()
  $('demo').classList.toggle('on',sample);$('live').classList.toggle('on',!sample)
  $('floor').textContent=`Floor ${f+1} / 2`
  $('floorName').textContent=f?'Art club':'Code club'
  $('world').style.backgroundImage=`url(room${f}.png)`
  $('world').replaceChildren();$('roster').replaceChildren()
  let count=0
  for(let j=0;j<6;j++){
    const i=j+6*f,a=agent(i),state=`${a.status}${chosen===i?' selected':''}`
    const node=document.createElement('button')
    const u=(j%3-1)*85,v=j<3?-59:59
    node.className='seat '+(j<3?'far ':'near ')+state
    node.style.left=(260+u-v)/5.2+'%'
    node.style.top=(172+.43*(u+v))/3.26+'%'
    node.style.setProperty('--column',`${j*20}%`)
    node.style.setProperty('--offset',`${-j*.19}s`)
    node.setAttribute('aria-label',`${name(i)}: ${a.status}`)
    node.title=name(i)
    node.innerHTML=`<span class="laptop"></span><span class="member"></span><span class="tag"><i></i>${esc(tagName(i))}</span>`
    node.onclick=()=>choose(i)
    $('world').append(node)
    const card=document.createElement('button')
    card.className='card '+state
    card.title=name(i)
    card.innerHTML=`${avatar(i)}<span><b>${esc(name(i))}</b><small><i></i>${a.status}</small></span>`
    card.onclick=()=>choose(i);$('roster').append(card)
    count+=Number(a.status==='working')
  }
  $('count').textContent=`${count} working · 6 desks`
  const a=agent(chosen),ev=a.events
  const sub=!sample&&a.label?` · ${titles[chosen]}`:''
  $('details').innerHTML=`<div class="profile">${avatar(chosen)}<div><h3>${esc(name(chosen))}</h3><div class="row"><span class="badge ${a.status}"><i></i>${a.status}</span><span class="meta">Desk ${pad(chosen+1)}${sub}</span></div></div></div>
  <h4>${sample?'ASSIGNMENT':'LATEST SIGNAL'}</h4><p id="task"></p><div class="feed"><h2>${icon('camera')} Work snapshots</h2></div>`
  $('task').textContent=sample?titles[chosen]+' · '+tasks[chosen]:ev[0]?.text||'No activity reported yet.'
  if(!ev.length){
    const p=document.createElement('p')
    p.textContent=chosen===0?(data.connections?.plugin?'Waiting for a new tool call. Use /reload in OpenCode after installation.':'Connect OpenCode to see tool calls here. Open Connections for setup.'):chosen===1?'Listening for new Antigravity activity. Start a task in the IDE.':'Send a status update for '+roles[chosen]+' via the local API.'
    $('details').append(p)
  }
  for(const e of ev){
    const item=document.createElement('div')
    item.className='item '+e.status
    item.innerHTML=`<i></i><div class="row">${e.status}<time>${format(e.time)}</time></div><p></p>`
    item.lastChild.textContent=e.text;$('details').append(item)
  }
  $('signal').textContent=sample?'Demo · Sample activity':online?'Local server connected':'Server disconnected'
  $('signal').parentElement.style.setProperty('--state',sample?'#bba5ff':online?'#63e7bc':'#ffb363')
  $('ag').textContent=data.connections?.folders?`Watching ${data.connections.folders} local transcript files`:'Waiting for a compatible local log'
  $('oc').textContent=data.connections?.plugin?'Connector file detected':'Connector not installed'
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
for(const k of ['demo','live'])$(k).onclick=()=>{sample=k==='demo';localStorage.nightshiftMode=k;choose(0)}
$('down').onclick=$('up').onclick=()=>choose((chosen+6)%12)
$('prev').onclick=()=>choose(6*floor()+(chosen+5)%6)
$('next').onclick=()=>choose(6*floor()+(chosen+1)%6)
$('plus').onclick=()=>zoom(scale+.25);$('minus').onclick=()=>zoom(scale-.25);$('reset').onclick=()=>zoom(1)
$('viewport').onpointerdown=e=>{if(scale>1&&!e.target.closest('button')){drag=[e.clientX-x,e.clientY-y];$('viewport').setPointerCapture(e.pointerId)}}
$('viewport').onpointermove=e=>{if(drag){x=e.clientX-drag[0];y=e.clientY-drag[1];zoom(scale)}}
$('viewport').onlostpointercapture=()=>drag=null
$('connect').onclick=()=>$('settings').showModal();$('close').onclick=()=>$('settings').close()
async function connector(endpoint,button){
  const b=$(button);b.disabled=true;$('oc-action').textContent='Working…'
  try{
    const r=await fetch(endpoint,{method:'POST'})
    const j=await r.json().catch(()=>({}))
    if(!r.ok||!j.ok)throw Error(j.error||`HTTP ${r.status}`)
    $('oc-action').textContent=endpoint==='/api/connect'?'Connected. Now run /reload in OpenCode, then run a tool.':'Disconnected. Run /reload in OpenCode to apply.'
  }catch(e){$('oc-action').textContent=`Connector failed: ${e.message}`}
  b.disabled=false
}
$('oc-connect').onclick=()=>connector('/api/connect','oc-connect')
$('oc-disconnect').onclick=()=>connector('/api/disconnect','oc-disconnect')
document.onkeydown=e=>{if(!$('settings').open){if(e.key==='ArrowRight')$('next').click();if(e.key==='ArrowLeft')$('prev').click()}}
function clock(){$('clock').textContent=format(Date.now())+'   ·   Local time'}
// Recess is cosmetic: it never writes to the server or the signal history.
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let breaks=localStorage.nightshiftBreaks!=='off'&&!reduced.matches
const actions=[
  {text:'pspsps…',frames:[5,5,0,5,5],near:[180,266],far:[316,162]},
  {text:'I can fly!',frames:[6,6,4,6],near:[157,244],far:[361,179]},
  {text:'Snack tax!',frames:[7,7,0,7],near:[244,282],far:[274,135]},
  {text:'1, 2… 87!',frames:[0,4,0,4],near:[159,246],far:[276,144]},
  {text:'No bugs here.',frames:[0,5,5,3],near:[76,213],far:[361,173]},
  {text:'Notice me!',frames:[3,0,3,3],near:[244,278],far:[277,144]},
  {text:'Loading…',frames:[0,5,4,0],near:[158,241],far:[360,177]},
]
let trips=[],nextBreak=0,cursor=0
const shuffle=[4,1,3,2,5,0]
function stopTrip(t){
  t.node.remove()
  $('world').children[t.j]?.classList.remove('wandering')
}
function showBreaks(){
  $('breaks').textContent=breaks?'Recess on':'Recess off'
  $('breaks').setAttribute('aria-pressed',String(breaks))
  if(!breaks){trips.forEach(stopTrip);trips=[]}
}
$('breaks').onclick=()=>{breaks=!breaks;localStorage.nightshiftBreaks=breaks?'on':'off';nextBreak=0;showBreaks()}
function startTrip(now){
  for(let tries=0;tries<6;tries++){
    const j=shuffle[cursor++%6],id=floor()*6+j,far=j<3
    if(agent(id).status!=='idle'||trips.some(t=>t.far===far))continue
    const u=(j%3-1)*85,v=far?-59:59
    const start=[260+u-v,192+.43*(u+v)]
    const possible=actions.filter(a=>(a!==actions[0]||j===4)&&Math.abs(a[far?'far':'near'][0]-start[0])>18)
    const act=possible[Math.floor(Math.random()*possible.length)]
    const end=act[far?'far':'near']
    const node=document.createElement('button')
    node.className='walker idle '+(far?'far':'near')
    node.innerHTML=`<span class="pose"></span><span class="tag"><i></i>${esc(tagName(id))}</span><span class="joke">${act.text}</span>`
    node.setAttribute('aria-label',name(id)+' on recess')
    node.onclick=()=>choose(id)
    trips.push({id,j,node,start,end,far,act,at:now,duration:Math.hypot(end[0]-start[0],end[1]-start[1])*22+450,sample})
    return
  }
}
function animate(){
  if(!breaks||document.hidden)return
  const now=performance.now()
  trips=trips.filter(t=>{
    const {id,j,node,start,end,far,act,duration}=t
    const elapsed=now-t.at,hold=3100
    if(agent(id).status!=='idle'||Math.floor(id/6)!==floor()||sample!==t.sample||elapsed>=2*duration+hold){
      stopTrip(t);return false
    }
    const home=elapsed>duration+hold,play=elapsed>=duration&&!home
    const progress=Math.min(1,home?(2*duration+hold-elapsed)/duration:elapsed/duration)
    const px=start[0]+(end[0]-start[0])*progress
    const py=start[1]+(end[1]-start[1])*progress+(far?-7:10)*Math.sin(Math.PI*progress)
    const phase=Math.floor(elapsed/(play?260:130))
    const pose=play?act.frames[phase%act.frames.length]:[0,1,0,2][phase%4]
    const flip=play?(act===actions[0]?1:Math.floor(phase/4)%2?1:-1):((end[0]<start[0])!==home?-1:1)
    if(!node.isConnected)$('world').append(node)
    $('world').children[j].classList.add('wandering')
    node.classList.toggle('play',play);node.classList.toggle('selected',chosen===id)
    node.style.left=`${px/5.2}%`;node.style.top=`${py/3.26}%`
    const art=node.firstChild
    art.style.backgroundPosition=`${j*20}% ${pose*100/7}%`
    art.style.transform=`translateY(${pose===4?'-13%':pose===6?'-5%':'0%'}) scaleX(${flip})`
    if(far){
      const y=(15+.43*px-py+65)/.65
      art.style.clipPath=`polygon(0 0,100% 0,100% ${y+flip*16}%,0 ${y-flip*16}%)`
    }
    return true
  })
  if(now>=nextBreak&&trips.length<2){
    startTrip(now)
    nextBreak=now+2600+Math.random()*2400
  }
}
clock();setInterval(clock,1000);draw();showBreaks();setInterval(animate,50)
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
