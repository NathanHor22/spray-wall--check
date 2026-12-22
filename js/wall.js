import { WALL, ERASER_INK, dot, stamp } from './spray.js'
import { canSprite } from './can-model.js'
import { writeInvitation } from './lettering.js'

const WIDTH = 1920
const HEIGHT = 1080
const MAX_PAINTERS = 16
const STROKE_TIMEOUT = 400 // stop painting if a phone goes quiet mid-stroke
const CURSOR_TIMEOUT = 2400
const GONE_AFTER = 60000 // open phones check in every 750 ms; free the slot of one that vanished
const IDLE_AFTER = 4000

const $ = id => document.getElementById(id)
const paint = $('paint').getContext('2d')
const invitation = $('invitation').getContext('2d')
const marks = $('marks').getContext('2d')

const painters = new Map()
const drips = []
let online = false
let painted = false

// ---------------------------------------------------------------- wall

function reset() {
  paint.fillStyle = WALL
  paint.fillRect(0, 0, WIDTH, HEIGHT)
  drips.length = 0
  painted = false
}

// Transparent relief drawn over the paint, so every stroke sits on brick.
function layBricks(ctx) {
  const brickWidth = 128
  const brickHeight = 45
  for (let row = 0; row * brickHeight < HEIGHT; row++) {
    const y = row * brickHeight
    for (let x = row % 2 ? -brickWidth / 2 : 0; x < WIDTH; x += brickWidth) {
      ctx.fillStyle = Math.random() < 0.5 ? `rgb(0 0 0 / ${Math.random() * 0.16})` : `rgb(255 255 255 / ${Math.random() * 0.035})`
      ctx.fillRect(x, y, brickWidth, brickHeight)
      ctx.fillStyle = 'rgb(0 0 0 / .34)'
      ctx.fillRect(x, y, brickWidth, 3)
      ctx.fillRect(x, y, 3, brickHeight)
      ctx.fillStyle = 'rgb(255 255 255 / .07)'
      ctx.fillRect(x + 3, y + 3, brickWidth - 3, 1)
    }
  }
  for (let i = 0; i < 9000; i++) {
    dot(ctx, Math.random() * WIDTH, Math.random() * HEIGHT, Math.random() * 1.3, i % 3 ? 'rgb(0 0 0 / .2)' : 'rgb(255 255 255 / .06)')
  }
}

function drip(ctx, x, y, colour, radius) {
  drips.push({ ctx, x, y, colour, radius, speed: 1 + Math.random() * 3, life: 18 + Math.random() * 50 })
}

function runDrips() {
  for (let i = drips.length - 1; i >= 0; i--) {
    const d = drips[i]
    d.ctx.fillStyle = d.colour
    d.ctx.fillRect(d.x - d.radius / 2, d.y, d.radius, d.speed + 1)
    d.y += d.speed
    dot(d.ctx, d.x, d.y, d.radius, d.colour)
    d.speed *= 0.98
    if (--d.life < 0) drips.splice(i, 1)
  }
}

// Fill the gap between a painter's last position and the current one.
function paintStroke(o, now) {
  const x = o.x * WIDTH
  const y = o.y * HEIGHT
  if (o.painting && o.visible && now - o.last < STROKE_TIMEOUT) {
    const width = o.radius * (0.45 + 0.55 * o.power)
    if (!o.wasPainting) { o.drawnX = x; o.drawnY = y }
    const distance = Math.hypot(x - o.drawnX, y - o.drawnY)
    const steps = o.wasPainting ? Math.max(1, Math.ceil(distance / Math.max(2, width * 0.22))) : 1
    paint.globalAlpha = o.power ** 1.6
    for (let i = 1; i <= steps; i++) {
      const left = 1 - i / steps
      stamp(paint, x + (o.drawnX - x) * left, y + (o.drawnY - y) * left, width, o.colour, o.nozzle)
    }
    paint.globalAlpha = 1
    if (o.power > 0.55 && o.wasPainting && distance < 4 && Math.random() < 0.045) {
      drip(paint, x + (Math.random() - 0.5) * o.radius, y, o.colour, Math.min(5, o.radius * 0.06))
    }
    o.wasPainting = true
    painted = true
  } else {
    o.wasPainting = false
  }
  o.drawnX = x
  o.drawnY = y
}

function drawCursor(o) {
  const colour = o.colour === WALL ? '#ffffff' : o.colour
  marks.strokeStyle = colour
  marks.lineWidth = 3
  marks.beginPath()
  marks.arc(o.drawnX, o.drawnY, o.radius, 0, Math.PI * 2)
  marks.stroke()
  dot(marks, o.drawnX, o.drawnY, 4, colour)
  marks.font = '800 26px "Barlow Semi Condensed", Arial'
  marks.fillStyle = colour
  marks.fillText('#' + o.id, o.drawnX + o.radius + 8, o.drawnY - 10)
}

function frame() {
  const now = performance.now()
  for (const o of painters.values()) paintStroke(o, now)
  if (document.body.classList.contains('inviting')) writeNext()
  runDrips()
  marks.clearRect(0, 0, WIDTH, HEIGHT)
  for (const o of painters.values()) if (o.visible && now - o.last < CURSOR_TIMEOUT) drawCursor(o)
  requestAnimationFrame(frame)
}

// ---------------------------------------------------------------- join card

function refreshPanel() {
  document.body.classList.toggle('inviting', !painters.size && !painted)
  $('pair').textContent = online ? 'Scan to join' : 'Reconnecting…'
  $('players').hidden = !painters.size
  $('players').replaceChildren(...[...painters.values()].map(o => {
    const item = document.createElement('li')
    item.append(document.createElement('canvas'), '#' + o.id)
    return item
  }))
  const canvases = $('players').querySelectorAll('canvas')
  ;[...painters.values()].forEach((o, i) => canSprite(canvases[i], o.colour === WALL ? ERASER_INK : o.colour, o.nozzle))
}

function showJoinCode(id) {
  const url = new URL('can.html#' + id, location.href).href
  const qr = qrcode(0, 'M')
  qr.addData(url)
  qr.make()
  $('code').src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(qr.createSvgTag({ cellSize: 8, margin: 32 }))
  $('code').hidden = false
  $('copyLink').hidden = false
  $('copyLink').dataset.url = url
}

// ---------------------------------------------------------------- phones

// Phone messages use short keys: position x/y, colour c, radius r, nozzle b, painting p.
function isValid(m) {
  return m
    && [m.x, m.y, m.r].every(Number.isFinite)
    && m.x >= 0 && m.x <= 1 && m.y >= 0 && m.y <= 1
    && m.r >= 4 && m.r <= 155
    && typeof m.c === 'string' && /^#[a-f0-9]{6}$/i.test(m.c)
    && [0, 1, 2].includes(m.b)
}

function receive(o, m) {
  const now = performance.now()
  const newCan = o.colour !== m.c || o.nozzle !== m.b
  const power = Number.isFinite(m.power) ? Math.min(1, Math.max(0, m.power)) : 1
  Object.assign(o, {
    x: m.x, y: m.y, colour: m.c, radius: m.r, nozzle: m.b,
    painting: !!m.p && power > 0, visible: m.visible !== false, power, last: now
  })
  // Paint presses and releases straight away; the frame loop handles the rest.
  if (!o.painting || !o.wasPainting) paintStroke(o, now)
  if (newCan) refreshPanel()
}

let lastId = 0
function welcome(link) {
  let id
  const leave = () => { if (painters.delete(id)) refreshPanel() }
  link.on('open', () => {
    if (painters.size >= MAX_PAINTERS) return link.close()
    id = ++lastId
    painters.set(id, { id, link, x: 0.5, y: 0.5, drawnX: WIDTH / 2, drawnY: HEIGHT / 2, colour: '#cdff38', radius: 20, nozzle: 0, power: 1, painting: false, visible: true, last: performance.now() })
    link.send({ id })
    refreshPanel()
  })
  link.on('data', m => { if (painters.has(id) && isValid(m)) receive(painters.get(id), m) })
  link.on('close', leave)
  link.on('error', leave)
}

setInterval(() => {
  const now = performance.now()
  for (const o of [...painters.values()]) if (now - o.last > GONE_AFTER) o.link.close()
}, 5000)

// ---------------------------------------------------------------- controls

function toggleQr() {
  $('panel').hidden = !$('panel').hidden
  $('join').firstChild.textContent = $('panel').hidden ? 'Show QR ' : 'Hide QR '
}

function savePng() {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  ctx.drawImage($('paint'), 0, 0)
  ctx.drawImage($('bricks'), 0, 0)
  const link = document.createElement('a')
  link.download = `spray-wall-${Date.now()}.png`
  link.href = canvas.toDataURL()
  link.click()
}

async function copyLink() {
  const button = $('copyLink')
  try {
    await navigator.clipboard.writeText(button.dataset.url)
    button.textContent = 'Copied'
  } catch {
    button.textContent = 'Scan the QR instead'
  }
  setTimeout(() => { button.textContent = 'Copy phone link' }, 1500)
}

const toggleControls = () => document.body.classList.toggle('clean')

$('join').onclick = toggleQr
$('qrSize').oninput = e => $('panel').style.setProperty('--qr', e.target.value + 'vw')
$('copyLink').onclick = copyLink
$('save').onclick = savePng
$('wipe').onclick = () => { $('confirmWipe').returnValue = ''; $('confirmWipe').showModal() }
$('confirmWipe').onclose = () => {
  if ($('confirmWipe').returnValue !== 'clear') return
  reset()
  refreshPanel()
}
$('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
document.onfullscreenchange = () => { $('full').textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen' }
$('hide').onclick = $('exit').onclick = toggleControls

addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || $('confirmWipe').open) return
  const key = e.key.toLowerCase()
  if (key === 'h') toggleControls()
  if (key === 'q') toggleQr()
})

let idleTimer
function wake() {
  document.body.classList.remove('idle')
  clearTimeout(idleTimer)
  idleTimer = setTimeout(() => { if (!$('confirmWipe').open) document.body.classList.add('idle') }, IDLE_AFTER)
}
for (const type of ['pointermove', 'pointerdown', 'keydown']) addEventListener(type, wake)

// ---------------------------------------------------------------- start

reset()
layBricks($('bricks').getContext('2d'))
const writeNext = writeInvitation(invitation, {
  instant: matchMedia('(prefers-reduced-motion: reduce)').matches,
  onDrip: (x, y, colour) => drip(invitation, x, y, colour, 4)
})
wake()
frame()

const peer = new Peer('spray-' + crypto.randomUUID())
peer.on('open', id => { online = true; refreshPanel(); showJoinCode(id) })
peer.on('connection', welcome)
peer.on('disconnected', () => {
  online = false
  refreshPanel()
  setTimeout(() => { if (!peer.destroyed && peer.disconnected) peer.reconnect() }, 1700)
})
peer.on('error', () => { $('pair').textContent = 'Pairing unavailable. Reload to retry.' })
