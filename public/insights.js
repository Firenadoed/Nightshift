// Derive summaries from retained evidence. Never treat a turn ending as a passed test.
;(() => {
  const key = (...parts) => JSON.stringify(parts)
  const pathKey = s => String(s||'').replaceAll('\\','/').replace(/^\/\/\?\/UNC\//i,'//')
    .replace(/^\/\/\?\//,'').replace(/^\.\//,'').replace(/\/+$/,'')
  const windowsPath = s => /^(?:[a-z]:|\/\/)/i.test(s)
  const folder = s => {
    const p=pathKey(s)||'global'
    return windowsPath(p)?p.toLowerCase():p
  }
  const fileKey=(s,root)=>{
    const path=pathKey(s)
    const f=windowsPath(root)||windowsPath(path)?path.toLowerCase():path
    return f.startsWith(root+'/')?f.slice(root.length+1):f
  }
  const desk = a => ['build', 'plan'].includes(a) ? 'lead' : String(a || '').replace(/^nightshift-/, '')
  const who = e => desk(e.runtime?.agent || e.agent) || e.session || 'Unknown'
  const testTarget = (e,project) => key(project,e.thread,e.order||e.session,e.target||e.name)
  const time = n => new Date(n).toLocaleString()
  function dailyActivity(room,now=Date.now()){
    const days=Array.from({length:7},(_,i)=>{
      const date=new Date(now)
      date.setHours(0,0,0,0);date.setDate(date.getDate()+i-6)
      const end=new Date(date);end.setDate(date.getDate()+1)
      return {start:+date,end:+end,completed:0,passed:0,failed:0}
    })
    const seen=new Set()
    for(const e of room.events){
      const type=e.kind==='complete'?'completed':e.type==='check'&&['passed','failed'].includes(e.status)?e.status:null
      if(!type)continue
      const day=days.find(d=>e.time>=d.start&&e.time<d.end)
      if(!day)continue
      const id=type==='completed'?e.order:e.run
      const identity=key(folder(e.cwd||room.project),e.thread,e.order,type==='completed'?'order':'check',id)
      if(id&&seen.has(identity))continue
      if(id)seen.add(identity)
      day[type]++
    }
    return days
  }
  const words = line => new Set(line.toLowerCase().match(/[\p{L}\d_.-]{4,}/gu) || [])
  const negate = /\b(?:not|no|never|fails?|failed|false|cannot|doesn't|unsupported|decreases?|rejects?)\b/i
  function claim(line) {
    const text = line.replace(/^(?:[-*# ]+|(?:decision|finding|result):\s*)+/i,'').trim()
    const terms = [...words(text)].filter(w => !negate.test(w) && !/^(true|supports?|supported|increases?|passes|passed|confirms?|this|that|with|will|should|from|have|been|findings?)$/.test(w))
    return {text, terms, negative:negate.test(text)}
  }
  function conflicts(a,b) {
    if (a.negative === b.negative || Math.min(a.terms.length,b.terms.length)<2) return false
    const common = a.terms.filter(w=>b.terms.includes(w))
    return common.length >= 2 && common.length/Math.min(a.terms.length,b.terms.length)>=0.6
  }
  function summarize(room,since,now=Date.now()) {
    const rows=room.events, orders=room.orders || []
    const completed=new Set(), changed=new Map(), runs=new Map(), waits=new Map(), failures=new Map()
    const findings=[], alerts=new Set(), costs=new Map(), usage=new Set(), editors=new Map()
    const unfinished=orders.filter(o=>['blocked','working','disconnected','interrupted','limited'].includes(o.status))
    const tests=new Map(), repeated=new Map()
    let waiting=0, attempts=0, recovered=0
    const noteChange=(p,f)=>{
      const path=fileKey(f,p)
      if(!path)return
      if(!changed.has(p))changed.set(p,new Set())
      changed.get(p).add(path)
    }
    for(const e of rows){
      const project=folder(e.cwd||room.project), recent=e.time>since
      const id=key(project,e.harness,e.session||e.agent)
      if(e.type==='signal'||e.type==='telemetry'){
        if(e.type==='signal'){
        if(waits.has(id) && e.status!=='blocked'){
          waiting+=Math.max(0,e.time-waits.get(id));waits.delete(id)
        }
        if(e.status==='blocked' && /input|approv|decision|reply|question|permission|user/i.test(e.message) && !waits.has(id)) waits.set(id,e.time)
        }
        const actor=e.actor_session||e.session
        const attempt=e.attempt&&key(project,actor||who(e),e.attempt)
        if(e.recovered && attempt)repeated.delete(attempt)
        if(recent && (e.error || e.retry || e.status==='failed')){
          const what=e.failure || e.tool || e.message
          if(what){
            const k=attempt||key(project,actor||who(e),what)
            const summary=repeated.get(k)||{count:0,agent:who(e),what}
            summary.count++
            repeated.set(k,summary)
          }
        }
        if(recent)for(const file of e.edits||[])noteChange(project,file)
        if(now-e.time<120000 && (e.edits?.length || (e.status==='working' &&
          (/edit|patch|write|replace/i.test(e.tool||'') || /^Editing /.test(e.message))))){
          for(const path of (e.edits||[e.file,...(e.files||[])]).filter(Boolean)){
            if(!actor)continue
            const k=key(project,fileKey(path,project))
            if(!editors.has(k)) editors.set(k,{path,agents:new Map()})
            editors.get(k).agents.set(actor,{session:e.session,agent:who(e)})
          }
        }
        if(['done','failed','idle','disconnected','interrupted'].includes(e.status))
          for(const group of editors.values())for(const [k,entry] of group.agents)if(entry.session===e.session)group.agents.delete(k)
      }
      if(e.type==='check' && ['passed','failed'].includes(e.status)){
        const suite=testTarget(e,project)
        const run=key(project,e.session,e.run||e.journal_seq||e.time)
        if(tests.has(run))continue
        tests.set(run,e)
        if(e.status==='failed'){
          attempts++
          const count=(failures.get(suite)||0)+1
          failures.set(suite,count)
          if(count>=2)runs.set(suite,`${e.name} failed ${count} times in the same order. Review the last change.`)
        } else if(failures.delete(suite)){
          recovered++;runs.delete(suite)
        }
      }
      const rt=e.runtime
      if(rt?.model && rt.run && (Number.isFinite(rt.input)||Number.isFinite(rt.output))){
        const unique=key(project,e.session,rt.agent,rt.run)
        if(!usage.has(unique)){
          usage.add(unique)
          const k=key(project,rt.agent,rt.model)
          const row=costs.get(k)||{project,agent:who(e),model:rt.model,input:0,output:0}
          row.input+=rt.input||0;row.output+=rt.output||0;costs.set(k,row)
        }
      }
      if(e.type==='post' && e.message && (e.kind==='step'||e.kind==='complete') &&
        (/\b(finding|result|evidence|conclusion)\s*:/i.test(e.message) ||
        (e.status==='done' && /^(rrl|verify|exp|critic|stats|method|data)$/.test(e.agent))))
        findings.push({...claim(e.message),agent:who(e),project,time:e.time})
      if(!recent)continue
      if(e.kind==='complete')completed.add(key(project,e.order||e.journal_seq))
      if(e.type==='post')for(const file of e.files||[])noteChange(project,file)
    }
    let changedCount=0
    for(const paths of changed.values()){
      const known=new Set([...paths].filter(p=>p.includes('/')).map(p=>p.split('/').pop()))
      changedCount += [...paths].filter(p=>p.includes('/')||!known.has(p)).length
    }
    for(const group of editors.values())if(group.agents.size>1)
      alerts.add(`Possible overlapping edits · ${group.path} · ${[...group.agents.values()].map(a=>a.agent).join(' and ')}`)
    for(const item of repeated.values())if(item.count>=3)
      alerts.add(`${item.agent} · ${item.count} unresolved errors on ${item.what}. Compare the attempts.`)
    for(const value of runs.values())alerts.add(value)
    const recent=findings.slice(-100)
    for(const [i,a] of recent.entries())for(const b of recent.slice(i+1)){
      if(a.project===b.project && a.agent!==b.agent && conflicts(a,b))
        alerts.add(`Compare findings · ${a.agent}: ${a.text} ↔ ${b.agent}: ${b.text}`)
    }
    const decisions=(room.decisions||'').split('\n').filter(Boolean).slice(-100).map(claim)
    for(const [i,a] of decisions.entries()){
      const other=decisions.slice(i+1).find(b=>conflicts(a,b)) || recent.find(b=>conflicts(a,b))
      if(other)alerts.add(`Decision may be outdated · ${a.text} ↔ ${other.text}`)
    }
    for(const start of waits.values())waiting+=Math.min(300000,Math.max(0,now-start))
    const failed=[...tests.values()].filter(e=>e.time>since && e.status==='failed')
    const blocked=unfinished.filter(o=>o.status==='blocked')
    const unresolved=failed.reverse().find(e=>failures.has(testTarget(e,folder(e.cwd||room.project))))
    const next=blocked.length?`Respond to: ${blocked[0].body}`:unresolved?`Review the failed check: ${unresolved.name}`:
      unfinished.length?`Resume: ${unfinished[0].body}`:alerts.size?'Review the flagged evidence.':'No outstanding action detected.'
    return {completed:completed.size,changed:changedCount,failed:failed.length,blocked:blocked.length,
      findings:findings.filter(e=>e.time>since).length,unfinished,next,alerts:[...alerts],
      costs:[...costs.values()],waiting,attempts,recovered}
  }
  if(typeof window==='undefined'){module.exports={summarize,dailyActivity};return}

  let room, models=new Map(), health, dialog, lastProject, lastSeen=0
  const read=(k,fallback)=>{try{return JSON.parse(localStorage.getItem(k))??fallback}catch{return fallback}}
  const store=(k,v)=>localStorage.setItem(k,JSON.stringify(v))
  const pref=name=>`ns.insights.${room.project}.${name}`
  const since=()=>Math.max(read(pref('read'),0),room.prefs.ack||0)||Date.now()-86400000
  window.nsRuntime=id=>models.get(desk(id))||null
  window.nsHealth=()=>health
  window.nsUpdate=info=>{
    if(lastProject && lastProject!==info.project)dialog?.close()
    room=info;models=new Map();health=null
    for(const e of info.events){
      if(e.runtime?.model)models.set(desk(e.runtime.agent),{...e.runtime,time:e.time})
      if(e.delivery)health={...e.delivery,time:e.time}
    }
    const now=Date.now(), resumed=lastProject===info.project && now-lastSeen>300000
    if(lastProject!==info.project || resumed){
      lastProject=info.project
      const left=resumed?lastSeen:read(pref('left'),0)
      if(left && now-left>300000 && !document.querySelector('dialog[open]') &&
        info.events.some(e=>e.time>Math.max(left,since()) && (e.kind==='complete'||e.status==='failed'||e.status==='blocked')))
        show('briefing')
    }
    lastSeen=now
  }
  window.addEventListener('pagehide',()=>{if(room)store(pref('left'),Date.now())})
  function el(parent,tag,text,cls){
    const n=document.createElement(tag)
    if(text!=null)n.textContent=text
    if(cls)n.className=cls
    parent.append(n);return n
  }
  function btn(p,text,action){
    const b=el(p,'button',text);b.type='button';b.onclick=action;return b
  }
  function section(p,title){
    const box=el(p,'section',null,'ns-card');el(box,'h3',title);return box
  }
  function bar(p,parts,max){
    const track=el(p,'div',null,'ns-meter')
    track.setAttribute('aria-hidden','true')
    for(const [color,value] of parts){
      if(!value)continue
      el(track,'span',null,`ns-${color}`).style.flexBasis=`${100*value/max}%`
    }
  }
  function legend(p,parts){
    const row=el(p,'div',null,'ns-key')
    for(const [color,label] of parts){
      const item=el(row,'span',label)
      item.className=`ns-${color}`
    }
  }
  function activityChart(p){
    const box=section(p,'Activity · last 7 days')
    const days=dailyActivity(room), keys=['completed','passed','failed']
    const max=Math.max(...days.map(d=>keys.reduce((n,k)=>n+d[k],0)))
    if(!max){el(box,'p','No completed orders or test results recorded this week.');return}
    legend(box,[['completed','Orders complete'],['passed','Tests passed'],['failed','Tests failed']])
    const list=el(box,'ul',null,'ns-columns')
    for(const day of days){
      const item=el(list,'li')
      const label=new Date(day.start).toLocaleDateString(undefined,{month:'short',day:'numeric'})
      const text=`${label}: ${day.completed} orders completed, ${day.passed} tests passed, ${day.failed} tests failed`
      item.title=text
      const total=keys.reduce((n,k)=>n+day[k],0)
      const column=el(item,'div',null,'ns-column')
      for(const k of keys){
        if(day[k])el(column,'span',null,`ns-${k}`).style.flexBasis=`${100*day[k]/max}%`
      }
      el(item,'span',`${total} · ${label}`, 'ns-day')
      el(item,'span',text,'ns-sr-only')
      column.setAttribute('aria-hidden','true')
      item.querySelector('.ns-day').setAttribute('aria-hidden','true')
    }
    const details=el(box,'details')
    el(details,'summary','Daily counts')
    for(const item of list.children)el(details,'p',item.title)
  }
  function briefing(p,s,cutoff){
    el(p,'p',`Since ${time(cutoff)} · ${room.project}`, 'ns-muted')
    if(!room.events.some(e=>e.time>cutoff && e.type!=='telemetry')){
      el(p,'p','No work signals recorded in this period. Check Connections if you expected activity.','ns-muted')
    }
    const action=section(p,'Recommended next action')
    el(action,'p',s.next)
    const through=Math.max(cutoff,room.events.at(-1)?.time || 0)
    btn(action,'Mark as read',()=>{store(pref('read'),through);dialog.close()})
    const stats=el(p,'div',null,'ns-grid')
    for(const [label,n] of [['Need input',s.blocked],['Failed test runs',s.failed],['Tasks completed',s.completed],
      ['Changed files reported',s.changed],['Research findings',s.findings],['Unfinished orders',s.unfinished.length]]){
      const box=el(stats,'div',null,'ns-card');el(box,'strong',n);el(box,'span',label)
    }
    if(s.unfinished.length){
      const list=section(p,'Unfinished work · including previous sessions')
      for(const o of s.unfinished){
        const row=el(list,'div',null,'ns-line')
        el(row,'span',`${o.status} · ${o.body} · ${time(o.time)}`)
        btn(row,'Open order',async()=>{
          dialog.close()
          if(!document.querySelector('#board-dialog').open)await openBoard()
          window.nsSelectBoardOrder(o.order_id,o.thread)
        })
      }
    }
    const done=room.events.filter(e=>e.time>cutoff && (e.kind==='complete'||(e.type==='check'&&e.status==='failed')))
    if(done.length){
      const list=section(p,'Outcomes')
      for(const e of done.reverse())el(list,'p',`${time(e.time)} · ${e.title?e.title+': ':''}${e.message||e.name} · ${e.status}`)
    }
    window.nsBriefSettings?.(p,room)
  }
  function milestones(p){
    const box=section(p,'Milestones'),list=read(pref('goals'),[])
    const done=list.filter(g=>g.done).length
    el(box,'p',`${done} / ${list.length} completed`)
    if(list.length){const bar=el(box,'progress');bar.max=list.length;bar.value=done}
    const save=()=>{store(pref('goals'),list);box.replaceChildren();const tmp=document.createDocumentFragment();milestones(tmp);box.replaceWith(tmp)}
    for(const [i,g] of list.entries()){
      const row=el(box,'div',null,'ns-line'),label=el(row,'label')
      const toggle=el(label,'input');toggle.type='checkbox';toggle.checked=g.done
      toggle.onchange=()=>{g.done=toggle.checked;save()};label.append(g.name)
      btn(row,'Remove',()=>{list.splice(i,1);save()})
    }
    const form=el(box,'form',null,'ns-line'),input=el(form,'input')
    input.placeholder='New milestone';input.ariaLabel='New milestone';input.maxLength=160;input.required=true
    el(form,'button','Add')
    form.onsubmit=e=>{e.preventDefault();if(input.value.trim()){list.push({name:input.value.trim(),done:false});save()}}
  }
  function analytics(p,s){
    const box=section(p,'Productivity · retained history')
    el(box,'p',`${s.attempts} failed test runs · ${s.recovered} successful retries · ${Math.round(s.waiting/60000)} min estimated input wait`)
    el(box,'small','Wait is summed by session from explicit input blocks. Open waits count up to 5 min. Retries use the same suite and order.')
    if(!s.costs.length){el(box,'p','No token counts reported by the connector yet.');return}
    const prices=read('ns.prices',{}),result=el(box,'div',null,'ns-token-chart')
    const settings=el(box,'details');el(settings,'summary','Set cost estimate rates')
    const form=el(settings,'form')
    el(form,'h4','USD per million tokens · input / output')
    const fields=new Map()
    for(const model of new Set(s.costs.map(r=>r.model))){
      const line=el(form,'div',null,'ns-line');el(line,'span',model)
      fields.set(model,['input','output'].map(k=>{
        const n=el(line,'input');n.type='number';n.min='0';n.step='any';n.placeholder=k;n.ariaLabel=`${model} ${k} price`
        n.value=prices[model]?.[k]??'';return n
      }))
    }
    el(form,'button','Save pricing')
    function totals(){
      result.replaceChildren()
      el(result,'h4','Tokens by agent and model')
      legend(result,[['input','Input'],['output','Output']])
      const sums=new Map()
      const rows=[...s.costs].sort((a,b)=>(b.input+b.output)-(a.input+a.output))
      const max=Math.max(1,...rows.map(r=>r.input+r.output))
      for(const r of rows){
        const price=prices[r.model],cost=price?(r.input*price.input+r.output*price.output)/1e6:null
        const sum=sums.get(r.project)||{tokens:0,usd:0,partial:false}
        sum.tokens+=r.input+r.output;sum.usd+=cost||0;sum.partial ||= cost===null
        sums.set(r.project,sum)
        const row=el(result,'div',null,'ns-token-row')
        el(row,'strong',`${r.agent} · ${r.model}`)
        el(row,'small',`${r.input.toLocaleString()} in / ${r.output.toLocaleString()} out · ${cost===null?'Unpriced':`~$${cost.toFixed(5)}`} · ${r.project}`)
        bar(row,[['input',r.input],['output',r.output]],max)
      }
      for(const [project,total] of sums)el(result,'h4',`${project} · ${total.tokens.toLocaleString()} tokens · ${total.partial?'Incomplete pricing':`~$${total.usd.toFixed(5)}`}`)
      el(result,'small','Estimates use reported input/output only. Provider discounts and cached-token rates are not applied.')
    }
    form.onsubmit=e=>{
      e.preventDefault()
      for(const [m,[i,o]] of fields){
        if(i.value!=='' && o.value!=='')prices[m]={input:i.valueAsNumber,output:o.valueAsNumber}
        else delete prices[m]
      }
      store('ns.prices',prices);totals()
    }
    totals()
  }
  function insights(p,s){
    activityChart(p)
    analytics(p,s)
    const risks=section(p,'Review suggestions')
    el(risks,'small','Heuristics, not verdicts. Compares opposite wording, repeated failures, and recent edit signals within two minutes.')
    if(!s.alerts.length)el(risks,'p','No matching patterns in retained events.')
    for(const a of s.alerts.slice(0,50))el(risks,'p',a)
    milestones(p)
    const box=section(p,'Project timeline')
    const events=room.events.filter(e=>e.type!=='telemetry').slice().sort((a,b)=>a.time-b.time)
    let start=Math.max(0,events.length-80)
    const earlier=btn(box,'Load earlier events',()=>{start=Math.max(0,start-80);render()})
    const list=el(box,'ol')
    function render(){
      earlier.hidden=!start;list.replaceChildren()
      for(const e of events.slice(start))el(list,'li',`${time(e.time)} · ${who(e)} · ${e.message||e.name||e.kind||e.type} · ${e.status||''}`)
    }
    render()
  }
  function show(page){
    if(!dialog){
      dialog=el(document.body,'dialog',null,'ns-dialog')
      dialog.setAttribute('aria-label','Project tools')
    }
    dialog.replaceChildren()
    const nav=el(dialog,'nav',null,'ns-line')
    for(const [k,name] of [['briefing','Briefing'],['insights','Insights'],['data','Data']]){
      const b=btn(nav,name,()=>show(k));b.setAttribute('aria-pressed',String(k===page))
    }
    btn(nav,'Refresh',()=>window.nsOpen(page))
    btn(nav,'Close',()=>dialog.close())
    const panel=el(dialog,'div',null,'ns-panel')
    el(panel,'h2',({briefing:'While you were away',insights:'Project insights',data:'Project data'})[page])
    if(!dialog.open)dialog.showModal()
    if(page==='data')return window.nsData(panel)
    const cutoff=since(),s=summarize(room,cutoff)
    if(page==='briefing')briefing(panel,s,cutoff)
    else insights(panel,s)
    el(panel,'p','Snapshot · counts reflect retained evidence. Milestones, pricing and read time are local to this browser.', 'ns-muted')
  }
  window.nsOpen=async page=>{
    try{
      const res=await fetch('/api/room/overview',{cache:'no-store'})
      if(!res.ok)throw Error('Project overview unavailable.')
      window.nsUpdate(await res.json());show(page)
    }catch(e){window.alert(`Could not open project tools: ${e.message}`)}
  }
})()
