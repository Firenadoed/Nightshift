(() => {
  const files = ['usage.json', 'usage.jsonl', 'progress.md', 'memory.md', 'decisions.md', 'instructions.md', 'research.md']
  const maxBytes = 64 * 1024 * 1024
  const historyDescription = 'the board, activity journals, memory, decisions, instructions, and research notes'

  function validateBackup(backup) {
    const contents = backup?.files
    if (backup?.version !== 1 || typeof backup.cwd !== 'string' ||
        !contents || typeof contents !== 'object' || Array.isArray(contents) ||
        Object.keys(contents).length !== files.length ||
        !files.every(name => Object.hasOwn(contents, name) && typeof contents[name] === 'string')) {
      throw new Error('Choose a complete Nightshift v1 history backup.')
    }
    return backup
  }

  async function request(action, payload = {}) {
    const response = await fetch(`/api/history/${action}`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload)
    })
    const result = await response.json().catch(() => null)
    if (!response.ok || !result || (action !== 'export' && result.ok !== true)) {
      throw new Error(result?.error || `History request failed (${response.status}).`)
    }
    return result
  }

  const snapshot = async (scope='history') => validateBackup(await request('export',{scope}))
  const projectName = cwd => cwd && cwd !== 'global' ? cwd : 'Global club'

  function download(backup) {
    const project = projectName(backup.cwd).replace(/[\\/]+$/, '').split(/[\\/]/).pop()
      .replace(/[^a-z0-9_-]+/gi, '-').slice(0, 48) || 'project'
    const time = new Date().toISOString().slice(0, 19).replaceAll(':', '-')
    const link = document.createElement('a')
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], {type: 'application/json'}))
    link.href = url
    link.download = `nightshift-history-${project}-${time}.json`
    document.body.append(link)
    try { link.click() } finally {
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 30000)
    }
  }

  window.nsData = container => {
    function add(parent, tag, text) {
      const element = document.createElement(tag)
      if (text) element.textContent = text
      parent.append(element)
      return element
    }
    const panel = document.createElement('div')
    const controls = []
    const card = title => {
      const section = add(panel, 'section')
      section.className = 'ns-card'
      add(section, 'h3', title)
      return section
    }
    const button = (parent, label, action) => {
      const element = add(parent, 'button', label)
      element.type = 'button'
      element.addEventListener('click', action)
      controls.push(element)
      return element
    }
    function statusLine(section) {
      const message = add(section, 'p')
      message.setAttribute('role', 'status')
      return message
    }

    let pending = null
    let busy = false
    async function run(message, progress, action) {
      if (busy) return
      busy = true
      controls.forEach(control => {control.disabled = true})
      message.textContent = progress
      try { await action() }
      catch (error) {message.textContent = error instanceof Error ? error.message : 'The operation failed.'}
      finally {
        busy = false
        controls.forEach(control => {control.disabled = false})
      }
    }

    const backups = card('Export and restore')
    add(backups, 'p', `Export a JSON backup of ${historyDescription} for the active project. Backups may contain private content; store them somewhere safe.`)
    button(backups, 'Download backup', () => run(backupStatus, 'Preparing backup…', async () => {
      const backup = await snapshot()
      if (!panel.isConnected) return
      download(backup)
      backupStatus.textContent = `Download requested for ${projectName(backup.cwd)}. Check your downloads.`
    }))
    add(backups, 'p', 'Restore replaces these files rather than merging them. Export a backup of your current data first if you want to keep it.')
    const label = add(backups, 'label', 'Choose a Nightshift backup file ')
    const input = add(label, 'input')
    input.type = 'file'
    input.accept = '.json,application/json'
    controls.push(input)
    button(backups, 'Restore from backup', () => run(backupStatus, 'Checking backup…', async () => {
      const file = input.files?.[0]
      if (!file) throw new Error('Choose a backup file first.')
      if (file.size > maxBytes) throw new Error('This backup exceeds the 64 MiB limit.')
      const text = await file.text()
      let parsed
      try {parsed = JSON.parse(text)} catch {throw new Error('This file is not valid JSON.')}
      const backup = validateBackup(parsed)
      const current = await fetch('/api/room/overview').then(r=>r.json()).then(r=>({cwd:r.project}))
      if (!panel.isConnected) return
      if (backup.cwd !== current.cwd) {
        throw new Error(`This backup belongs to ${projectName(backup.cwd)}. Switch to that project before restoring.`)
      }
      const replaces=backup.scope==='activity'?'activity journals only':historyDescription
      if (!window.confirm(`Restore this backup to ${projectName(current.cwd)}?\n\nThis overwrites ${replaces}. It cannot be undone without another backup.`)) {
        backupStatus.textContent = 'Restore cancelled. No files were changed.'
        return
      }
      backupStatus.textContent = 'Restoring history…'
      await request('restore', {backup, cwd: current.cwd})
      window.location.reload()
    }))
    const backupStatus = statusLine(backups)

    const clearing = card('Clear local data')
    add(clearing, 'p', 'Clear activity only removes activity journals. It keeps the board, memory, decisions, instructions, and research notes.')
    button(clearing, 'Back up before clearing activity', () => prepareClear('activity'))
    add(clearing, 'p', `Clear project history removes ${historyDescription}.`)
    button(clearing, 'Back up before clearing history', () => prepareClear('history'))
    const clearStatus = statusLine(clearing)
    const confirmation = add(clearing, 'div')
    confirmation.hidden = true
    const confirmClear = button(confirmation, 'Clear now', () => {
      if (!pending) return
      const {cwd, scope, description} = pending
      if (!window.confirm(`Permanently clear ${description} for ${projectName(cwd)}?\n\nContinue only once your backup has downloaded.`)) return
      return run(clearStatus, 'Clearing data…', async () => {
        await request('clear', {cwd, scope})
        window.location.reload()
      })
    })
    confirmClear.classList.add('btn-danger')
    button(confirmation, 'Cancel', () => {
      pending = null
      confirmation.hidden = true
      clearStatus.textContent = 'Clear cancelled. No files were changed.'
    })

    function prepareClear(scope) {
      return run(clearStatus, 'Preparing a backup before clearing…', async () => {
        pending = null
        confirmation.hidden = true
        const backup = await snapshot(scope)
        if (!panel.isConnected) return
        download(backup)
        const description = scope === 'activity' ? 'activity journals only' : historyDescription
        pending = {cwd: backup.cwd, scope, description}
        confirmClear.textContent = scope === 'activity' ? 'Clear activity now' : 'Clear history now'
        clearStatus.textContent = `Backup download requested for ${projectName(backup.cwd)}. Verify it finished before clearing ${description}.`
        confirmation.hidden = false
      })
    }

    const summary = document.createElement('section')
    summary.className = 'ns-card'
    add(summary,'h3','Local data footprint')
    const status = statusLine(summary)
    status.textContent = 'Measuring history files…'
    container.replaceChildren(summary,panel)
    request('summary').then(info=>{
      if(!summary.isConnected)return
      const format = bytes => bytes<1024?`${bytes} B`:bytes<1048576?`${(bytes/1024).toFixed(1)} KiB`:`${(bytes/1048576).toFixed(1)} MiB`
      const total=info.sections.reduce((sum,s)=>sum+s.bytes,0)
      status.textContent=`${format(total)} · ${projectName(info.cwd)}`
      add(summary,'small','Local history files only. Excludes media, backups, and settings.')
      for(const {label,bytes} of info.sections){
        const row=add(summary,'div');row.className='ns-token-row'
        add(row,'strong',label)
        add(row,'small',`${format(bytes)} · ${total?Math.round(100*bytes/total):0}% of total`)
        const track=add(row,'div');track.className='ns-meter';track.setAttribute('aria-hidden','true')
        const fill=add(track,'span');fill.className='ns-output';fill.style.flexBasis=`${total?100*bytes/total:0}%`
      }
    }).catch(error=>{status.textContent=error.message || 'Data footprint unavailable.'})
  }
})()
