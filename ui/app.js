'use strict'
// Names, paths, trackers and errors come from strangers: they only ever go in as text.
const $ = id => document.getElementById(id)
const STATES = { fetching: 'Getting details', checking: 'Checking files', downloading: 'Downloading', seeding: 'Seeding', done: 'Done', paused: 'Paused', failed: 'Failed', removing: 'Removing' }
let csrf = '', torrents = [], dhtNodes = 0, picked = '', events = null, settings = null, detailTimer = 0, detailTurn = 0

const make = (tag, cls, text) => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text !== undefined) e.textContent = text
  return e
}
const set = (e, text) => { if (e.textContent !== text) e.textContent = text }
const size = n => {
  if (n < 1000) return n + ' B'
  const units = ['kB', 'MB', 'GB', 'TB']
  let i = 0
  for (n /= 1000; n >= 1000 && i < 3; i++) n /= 1000
  return (i && n < 100 ? n.toFixed(1) : Math.round(n)) + ' ' + units[i]
}
const rate = n => size(n) + '/s'
const stateOf = t => t.state === 'downloading' && !t.peers ? 'Looking for peers' : STATES[t.state] || t.state
// Rounded down, so that 100% always means everything.
const percent = t => t.total ? Math.floor((t.total - t.left) * 1000 / t.total) / 10 : 0
// Known only by a magnet link. No real torrent is empty.
const isLink = t => !t.total
const timeLeft = t => {
  if (t.state !== 'downloading' || !t.down_rate) return ''
  const s = t.left / t.down_rate
  if (s < 90) return Math.ceil(s) + ' s left'
  if (s < 5400) return Math.round(s / 60) + ' min left'
  return s < 172800 ? Math.round(s / 3600) + ' h left' : Math.round(s / 86400) + ' days left'
}

async function api(method, path, body) {
  let res
  try {
    res = await fetch(path, { method, body, headers: { 'X-CSRF-Token': csrf } })
  } catch { throw new Error("Can't reach torrentd.") }
  if (res.status === 401 && path !== '/api/login') { showLogin(); throw new Error('Signed out.') }
  const text = await res.text()
  let data = null
  try { data = JSON.parse(text) } catch { /* not every answer has a body */ }
  if (!res.ok) throw new Error(data?.message || `torrentd answered ${res.status}.`)
  return data
}

function showLogin() {
  events?.close()
  events = null
  clearTimeout(detailTimer)
  document.querySelectorAll('dialog[open]').forEach(d => d.close())
  $('app').hidden = true
  $('login').hidden = false
  $('password').focus()
}

function showApp() {
  $('login').hidden = true
  $('app').hidden = false
  events?.close()
  events = new EventSource('/api/events')
  events.onmessage = e => { $('offline').hidden = true; const s = JSON.parse(e.data); torrents = s.torrents; dhtNodes = s.dht_nodes; render() }
  events.onerror = () => {
    $('offline').hidden = false
    // The browser gives up for good on an error answer, such as after a restart ended the session.
    if (events?.readyState === EventSource.CLOSED) setTimeout(start, 3000)
  }
}

async function start() {
  try { csrf = (await api('GET', '/api/session')).csrf; showApp() } catch (e) {
    if ($('login').hidden) { $('offline').hidden = false; $('app').hidden = false; setTimeout(start, 3000) }
  }
}

$('login').onsubmit = async e => {
  e.preventDefault()
  const button = $('login').querySelector('button')
  button.disabled = true
  set($('login-error'), '')
  try {
    csrf = (await api('POST', '/api/login', JSON.stringify({ password: $('password').value }))).csrf
    $('password').value = ''
    showApp()
  } catch (err) { set($('login-error'), err.message) }
  button.disabled = false
}

// The list. Rows are kept and changed in place, so focus and scrolling survive updates.
const rows = new Map()
function row(t) {
  let r = rows.get(t.hash)
  if (!r) {
    const li = make('li'), button = make('button')
    r = { li, button, title: make('span', 'title'), state: make('span', 'state'), fill: make('i'), left: make('span', 'numbers'), right: make('span', 'numbers') }
    const bar = make('span', 'bar')
    bar.append(r.fill)
    button.append(r.title, r.state, bar, r.left, r.right)
    button.onclick = () => pick(t.hash)
    li.append(button)
    rows.set(t.hash, r)
  }
  const done = percent(t)
  r.button.className = t.state
  r.button.setAttribute('aria-current', String(t.hash === picked))
  set(r.title, t.name)
  set(r.state, stateOf(t))
  if (r.done !== done) { r.fill.style.width = done + '%'; r.done = done }
  set(r.left, isLink(t) ? 'Size not known yet' : t.left ? `${done}% of ${size(t.total)}` : size(t.total))
  set(r.right, [t.down_rate && `down ${rate(t.down_rate)}`, t.up_rate && `up ${rate(t.up_rate)}`, timeLeft(t)].filter(Boolean).join(', '))
  return r.li
}

function render() {
  set($('down'), rate(torrents.reduce((n, t) => n + t.down_rate, 0)))
  set($('up'), rate(torrents.reduce((n, t) => n + t.up_rate, 0)))
  set($('dht'), `${dhtNodes} ${dhtNodes === 1 ? 'node' : 'nodes'}`)
  const word = $('filter').value.trim().toLowerCase(), only = $('only').value
  const shown = torrents.filter(t => t.name.toLowerCase().includes(word) && (!only || t.state === only))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }) || (a.hash < b.hash ? -1 : 1))
  const items = shown.map(row), list = $('rows')
  items.forEach((li, i) => { if (list.children[i] !== li) list.insertBefore(li, list.children[i] || null) })
  while (list.children.length > items.length) list.lastChild.remove()
  const here = new Set(torrents.map(t => t.hash))
  for (const hash of rows.keys()) if (!here.has(hash)) rows.delete(hash)
  $('empty').hidden = shown.length > 0
  set($('empty'), torrents.length ? 'No torrent matches.' : 'No torrents yet. Drop a .torrent file or paste a magnet link anywhere on this page to add one.')
  if (picked && !here.has(picked)) pick('')
  renderOne()
}

function pick(hash) {
  const before = picked
  picked = hash
  $('app').classList.toggle('picked', !!hash)
  clearTimeout(detailTimer)
  if (hash !== before) {
    for (const id of ['files', 'peers', 'facts']) $(id).replaceChildren()
    $('map').hidden = false
    drawMap(null)
    $('detail').scrollTop = 0
  }
  for (const [h, r] of rows) r.button.setAttribute('aria-current', String(h === hash))
  renderOne()
  if (hash) { loadDetail(); $('name').focus({ preventScroll: true }) } else rows.get(before)?.button.focus()
}

function renderOne() {
  const t = torrents.find(t => t.hash === picked)
  $('none').hidden = !!t
  $('one').hidden = !t
  if (!t) return
  $('one').className = t.state
  set($('name'), t.name)
  set($('status'), [stateOf(t), isLink(t) ? '' : `${percent(t)}%`, timeLeft(t)].filter(Boolean).join(', '))
  $('why').hidden = !t.error
  set($('why'), t.error)
  const stopped = t.state === 'paused' || t.state === 'failed'
  set($('toggle'), t.state === 'failed' ? 'Try again' : stopped ? 'Start' : 'Pause')
  $('toggle').value = stopped ? 'start' : 'pause'
  for (const id of ['toggle', 'recheck', 'open-remove']) $(id).disabled = t.state === 'removing'
  if (isLink(t)) $('recheck').disabled = true
}

async function loadDetail() {
  const hash = picked, turn = ++detailTurn
  try {
    const d = await api('GET', `/api/torrents/${hash}`)
    if (turn !== detailTurn || hash !== picked) return
    const t = torrents.find(t => t.hash === hash)
    if (t) renderDetail(d, t)
  } catch { /* the next try or the live updates will tell */ }
  if (turn === detailTurn && picked && events) detailTimer = setTimeout(loadDetail, 1500)
}

function renderDetail(d, t) {
  $('map').hidden = isLink(t)
  drawMap(d.map)
  set($('legend'), isLink(t) ? 'Peers are asked what this link holds. The download starts once one of them answers.' : `${d.held.toLocaleString()} of ${d.pieces.toLocaleString()} pieces, ${size(d.piece_len)} each`)
  $('map').setAttribute('aria-label', $('legend').textContent)
  const facts = [['Size', isLink(t) ? 'Not known yet' : size(t.total)], ['Downloaded', size(t.downloaded)], ['Uploaded', size(t.uploaded)], ['Folder', d.folder],
    ['Tracker', t.tracker !== 'none' ? t.tracker : d.private ? 'None' : 'None: peers come from the DHT'], ['Privacy', d.private ? 'Private: peers come from its tracker only' : 'Public'], ['Hash', t.hash]]
  $('facts').replaceChildren(...facts.flatMap(([k, v]) => [make('dt', '', k), make('dd', '', v)]))
  const files = d.files.slice(0, 500).map(f => {
    const li = make('li')
    li.append(make('span', '', f.path), make('span', 'numbers', f.done === f.len ? size(f.len) : `${Math.floor(f.done * 100 / f.len)}% of ${size(f.len)}`))
    return li
  })
  if (d.files.length > 500) files.push(make('li', 'hint', `and ${d.files.length - 500} more`))
  $('files').replaceChildren(...(files.length ? files : [make('li', 'hint', 'Not known yet.')]))
  const peers = d.peers.map(p => {
    const li = make('li')
    li.append(make('span', '', p.address), make('span', '', p.client), make('span', 'numbers', `has ${p.has}%, received ${size(p.received)}, sent ${size(p.sent)}`))
    return li
  })
  $('peers').replaceChildren(...(peers.length ? peers : [make('li', 'hint', 'Not connected to anyone.')]))
}

// Each cell is an equal share of the torrent, as dark as the part of it we hold.
let lastMap = null
function drawMap(map) {
  lastMap = map
  const c = $('map'), scale = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight
  if (!w) return
  c.width = w * scale
  c.height = h * scale
  const g = c.getContext('2d')
  g.scale(scale, scale)
  const lines = 6, n = map ? map.length : 240, across = Math.ceil(n / lines), cw = w / across, ch = h / lines
  const tone = getComputedStyle($('one')).getPropertyValue('--tone').trim() || '#23714a'
  for (let i = 0; i < n; i++) {
    const x = (i % across) * cw, y = Math.floor(i / across) * ch
    g.globalAlpha = 1
    g.fillStyle = '#dde0d4'
    g.fillRect(x, y, cw - 1, ch - 1)
    if (map && map[i]) { g.globalAlpha = .25 + .75 * map[i] / 100; g.fillStyle = tone; g.fillRect(x, y, cw - 1, ch - 1) }
  }
}
addEventListener('resize', () => drawMap(lastMap))

const act = async (path, method = 'POST') => {
  try { await api(method, path) } catch (e) { $('why').hidden = false; set($('why'), e.message) }
}
$('toggle').onclick = () => act(`/api/torrents/${picked}/${$('toggle').value}`)
$('recheck').onclick = () => act(`/api/torrents/${picked}/recheck`)
$('back').onclick = () => pick('')
$('filter').oninput = $('only').onchange = render

// Dialogs. Closing any of them changes nothing.
document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => b.closest('dialog').close() })

$('open-remove').onclick = () => {
  set($('remove-name'), $('name').textContent)
  $('remove-data').checked = false
  set($('remove-error'), '')
  $('remove').dataset.hash = picked
  $('remove').showModal()
}
$('remove').querySelector('form').onsubmit = async e => {
  e.preventDefault()
  try {
    await api('DELETE', `/api/torrents/${$('remove').dataset.hash}?data=${$('remove-data').checked ? 1 : 0}`)
    $('remove').close()
  } catch (err) { set($('remove-error'), err.message) }
}

let chosen = []
const choose = files => {
  chosen = [...files]
  set($('picked'), chosen.length ? chosen.map(f => f.name).join(', ') : 'Choose .torrent files, or drop them anywhere on the page')
  ready()
}
const links = () => $('links').value.split(/\s+/).filter(Boolean)
const ready = () => { $('add-go').disabled = !chosen.length && !links().length }
async function openAdd(files, text = '') {
  if (!$('add').open || text) $('links').value = text
  choose(files)
  $('files-in').value = ''
  $('add-error').replaceChildren()
  $('paused').checked = false
  if (!$('add').open) $('add').showModal()
  try { settings = await api('GET', '/api/settings'); set($('base'), settings.folder) } catch (e) { $('add-error').replaceChildren(make('li', '', e.message)) }
}
$('open-add').onclick = () => openAdd([])
$('links').oninput = ready
$('files-in').onchange = () => choose($('files-in').files)
$('add').querySelector('form').onsubmit = async e => {
  e.preventDefault()
  $('add-go').disabled = true
  const query = `?paused=${$('paused').checked ? 1 : 0}&folder=${encodeURIComponent($('folder').value.trim())}`
  const failed = [], why = []
  for (const f of chosen) {
    try { await api('POST', '/api/torrents' + query, f) } catch (err) { failed.push(f); why.push(make('li', '', `${f.name}: ${err.message}`)) }
  }
  const left = []
  for (const link of links()) {
    try { await api('POST', '/api/torrents' + query, link) } catch (err) { left.push(link); why.push(make('li', '', `${link.slice(0, 60)}: ${err.message}`)) }
  }
  $('links').value = left.join('\n')
  // Those that went in must not be sent again.
  choose(failed)
  $('add-error').replaceChildren(...why)
  if (!why.length) $('add').close()
}
addEventListener('paste', e => {
  const text = e.clipboardData?.getData('text').trim() || ''
  if ($('app').hidden || !text.startsWith('magnet:') || e.target.closest('input, textarea')) return
  e.preventDefault()
  openAdd([], text)
})

const carriesFiles = e => !$('app').hidden && [...(e.dataTransfer?.types || [])].includes('Files')
let depth = 0
addEventListener('dragenter', e => { if (carriesFiles(e)) { depth++; document.body.classList.add('dropping') } })
addEventListener('dragleave', e => { if (carriesFiles(e) && --depth <= 0) { depth = 0; document.body.classList.remove('dropping') } })
addEventListener('dragover', e => { if (carriesFiles(e)) e.preventDefault() })
addEventListener('drop', e => {
  if (!carriesFiles(e)) return
  e.preventDefault()
  depth = 0
  document.body.classList.remove('dropping')
  document.querySelectorAll('dialog[open]').forEach(d => { if (d.id !== 'add') d.close() })
  openAdd(e.dataTransfer.files)
})

$('open-settings').onclick = async () => {
  set($('settings-error'), '')
  try { settings = await api('GET', '/api/settings') } catch { return }
  for (const id of ['max_down', 'max_up', 'max_peers']) $(id).value = settings[id]
  $('private_trackers').value = settings.private_trackers.join('\n')
  set($('fixed'), `Downloads go to ${settings.folder}. The DHT, which finds peers for public torrents, is ${settings.dht ? 'on' : 'off'}. Change these with torrentd settings folder and torrentd settings dht, on the machine itself.`)
  $('settings').showModal()
}
$('settings').querySelector('form').onsubmit = async e => {
  e.preventDefault()
  const next = { ...settings, private_trackers: $('private_trackers').value.split(/[\s,]+/).filter(Boolean) }
  for (const id of ['max_down', 'max_up', 'max_peers']) next[id] = Number($(id).value)
  try { await api('PUT', '/api/settings', JSON.stringify(next)); $('settings').close() } catch (err) { set($('settings-error'), err.message) }
}
$('logout').onclick = async () => { try { await api('POST', '/api/logout'); showLogin() } catch (e) { set($('settings-error'), e.message) } }

start()
