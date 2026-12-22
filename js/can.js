import { WALL, ERASER_INK, stamp } from './spray.js'
import { drawCan, canSprite } from './can-model.js'
import { createSound } from './sound.js'

const SPRAY_TIME = 9000 // ms of paint in a full can
const SHAKE_COOLDOWN = 330
const SHAKE_FORCE = 9
const PAIRING_TIMEOUT = 9000
const COLOURS = [
  ['#cdff38', 'Lime'], ['#ff495d', 'Red'], ['#ff952d', 'Orange'], ['#ff4cc4', 'Pink'],
  ['#955bff', 'Purple'], ['#24caff', 'Blue'], ['#ffffff', 'White'], [WALL, 'Wall colour, paints over mistakes']
]

const $ = id => document.getElementById(id)
const pad = $('pad')
const sound = createSound()
const clamp = n => Math.min(1, Math.max(0, n))

// What the wall needs to know. Keys are short because this is sent on every move.
const spray = { x: 0.5, y: 0.5, c: COLOURS[0][0], r: 20, b: 0, p: false }
// What the drawn can needs to know.
const can = { slot: 0, colour: spray.c, nozzle: 0, pressure: 0, spraying: false, shakenAt: -1000, tilt: 0 }

let started = false
let active = !document.hidden
let emptyAt = 0
let pointer = null
let motionAim = false
let motionOrigin = null

// ---------------------------------------------------------------- connection

const room = location.hash.slice(1)
let link
let pairing = false
let retry

function setState(text, live = false) {
  $('state').textContent = text
  $('state').classList.toggle('live', live)
}

function send() {
  $('cursor').style.width = $('cursor').style.height = Math.max(8, spray.r * 2 * pad.clientWidth / 1920) + 'px'
  $('cursor').style.left = spray.x * 100 + '%'
  $('cursor').style.top = spray.y * 100 + '%'
  if (!link?.open || link.bufferSize >= 4) return
  link.send({ ...spray, visible: active && !document.hidden && started, power: can.pressure })
}

function reconnect() {
  clearTimeout(retry)
  retry = setTimeout(connect, 3000)
}

function connect() {
  if (link?.open || pairing) return
  if (peer.disconnected) { peer.reconnect(); return }
  link?.close()
  const current = link = peer.connect(room, { reliable: true })
  pairing = true
  setState('Pairing…')
  current.on('open', () => { if (current === link) pairing = false })
  current.on('data', message => {
    if (current !== link) return
    setState(`Painter #${message.id}`, true)
    send()
  })
  current.on('close', () => {
    if (current !== link) return
    pairing = false
    stop()
    setState('Reconnecting…')
    reconnect()
  })
  current.on('error', () => {
    if (current !== link) return
    pairing = false
    reconnect()
  })
  setTimeout(() => {
    if (current !== link || current.open) return
    pairing = false
    setState('Retrying. Check the wall is open')
    reconnect()
  }, PAIRING_TIMEOUT)
}

let peer
if (room.startsWith('spray-')) {
  peer = new Peer()
  peer.on('open', connect)
  peer.on('error', () => {
    if (link?.open) return
    pairing = false
    setState('Wall not found. Scan its QR again')
    reconnect()
  })
  peer.on('disconnected', () => {
    if (!peer.destroyed) setTimeout(() => { if (peer.disconnected) peer.reconnect() }, 1500)
  })
  setInterval(() => { if (active && !document.hidden) send() }, 750)
} else {
  setState('No wall yet')
  $('gateTitle').textContent = 'Find a wall first'
  $('gateText').textContent = 'Scan the QR code on a spray wall to pick up a can. No wall nearby? Open one on a laptop or TV.'
  $('gateNote').hidden = $('start').hidden = true
  $('openWall').hidden = false
}

function presence(isActive) {
  active = isActive
  if (!active) return stop()
  motionOrigin = null
  send()
  if (peer && !link?.open && !peer.destroyed) reconnect()
}
addEventListener('blur', () => presence(false))
addEventListener('focus', () => presence(true))
addEventListener('pagehide', () => presence(false))
addEventListener('pageshow', () => presence(true))
document.addEventListener('visibilitychange', () => presence(!document.hidden))

// ---------------------------------------------------------------- pressure

function refresh() {
  const percent = Math.ceil(can.pressure * 100)
  const empty = !can.pressure
  $('level').textContent = empty ? 'Empty' : percent + '%'
  $('fill').style.transform = `scaleX(${can.pressure})`
  $('pump').classList.toggle('empty', empty)
  $('label').textContent = spray.p ? (percent < 20 ? 'Running low' : 'Painting')
    : empty ? 'Shake before painting'
    : motionAim ? 'Hold to spray' : 'Drag to paint'
  sound.hiss(spray.p ? can.pressure : 0)
}

function shake() {
  const now = performance.now()
  if (!started || !active || spray.p || document.hidden || now - can.shakenAt < SHAKE_COOLDOWN) return
  can.shakenAt = now
  can.pressure = 1
  refresh()
  send()
  sound.rattle()
}

const remaining = () => Math.max(0, (emptyAt - performance.now()) / SPRAY_TIME)

function stop() {
  if (spray.p) can.pressure = remaining()
  pointer = null
  spray.p = can.spraying = false
  refresh()
  pad.classList.remove('down')
  send()
}

setInterval(() => {
  if (!spray.p) return
  can.pressure = remaining()
  if (!can.pressure) return stop()
  refresh()
  send()
}, 40)

$('pump').onclick = () => { sound.unlock(); shake() }

let lastMotion = null
addEventListener('devicemotion', e => {
  const v = e.accelerationIncludingGravity || e.acceleration
  if (!v || !started || spray.p || !active) return
  const now = performance.now()
  if (lastMotion && now - lastMotion.at < 180 && Math.hypot(v.x - lastMotion.x, v.y - lastMotion.y, v.z - lastMotion.z) > SHAKE_FORCE) shake()
  lastMotion = { x: v.x, y: v.y, z: v.z, at: now }
})

// ---------------------------------------------------------------- painting

function move(e) {
  if (e.pointerId !== pointer) return
  if (!motionAim) {
    const box = pad.getBoundingClientRect()
    spray.x = clamp((e.clientX - box.left) / box.width)
    spray.y = clamp((e.clientY - box.top) / box.height)
  }
  send()
}

pad.onpointerdown = e => {
  if (pointer !== null || !started) return
  active = true
  if (!can.pressure) {
    $('pump').animate([{ transform: 'none' }, { transform: 'scale(1.04)' }, { transform: 'none' }], 300)
    return
  }
  emptyAt = performance.now() + can.pressure * SPRAY_TIME
  pointer = e.pointerId
  pad.setPointerCapture(pointer)
  sound.unlock()
  spray.p = can.spraying = true
  refresh()
  pad.classList.add('down')
  move(e)
}
pad.onpointermove = move
pad.onpointerup = pad.onpointercancel = pad.onlostpointercapture = stop

// ---------------------------------------------------------------- paint choices

// The eraser can is wrapped in brick, the custom can in every colour.
const patterns = document.createElement('canvas').getContext('2d')
function brickWrap() {
  Object.assign(patterns.canvas, { width: 28, height: 20 })
  patterns.fillStyle = '#6a6f7a'
  patterns.fillRect(0, 0, 28, 20)
  patterns.fillStyle = '#23262c'
  for (const [x, y, w, h] of [[0, 0, 28, 2], [0, 10, 28, 2], [0, 0, 2, 10], [14, 10, 2, 10]]) patterns.fillRect(x, y, w, h)
  return patterns.createPattern(patterns.canvas, 'repeat')
}
function rainbowWrap() {
  const wrap = patterns.createLinearGradient(-36, 0, 36, 0)
  ;['#ff495d', '#ff952d', '#ffe23d', '#2fd576', '#24caff', '#955bff'].forEach((colour, i) => {
    wrap.addColorStop(i / 6, colour)
    wrap.addColorStop((i + 1) / 6, colour)
  })
  return wrap
}
const brick = brickWrap()

function previewNozzles() {
  document.querySelectorAll('#nozzles canvas').forEach((canvas, nozzle) => {
    const scale = Math.min(2, devicePixelRatio)
    const width = canvas.width = canvas.clientWidth * scale
    const height = canvas.height = canvas.clientHeight * scale
    if (!width) return
    const ctx = canvas.getContext('2d')
    const ink = spray.c === WALL ? ERASER_INK : spray.c
    for (let t = 0; t <= 1; t += 0.03) {
      stamp(ctx, width * (0.2 + 0.6 * t), height * (0.5 - 0.14 * Math.sin(t * Math.PI * 2)), height * 0.27, ink, nozzle)
    }
  })
}

function pick(slot, colour) {
  spray.c = colour
  can.slot = slot
  can.colour = colour === WALL ? brick : colour
  document.body.style.setProperty('--ink-ui', colour === WALL ? ERASER_INK : colour)
  slots.forEach((el, i) => {
    el.classList.toggle('selected', i === slot)
    if (el.matches('button')) el.setAttribute('aria-pressed', i === slot)
  })
  previewNozzles()
  send()
}

const slots = COLOURS.map(([colour, name], slot) => {
  const button = document.createElement('button')
  button.setAttribute('aria-label', name)
  button.onclick = () => { pick(slot, colour); sound.clink() }
  return button
})
const picker = document.createElement('label')
const custom = Object.assign(document.createElement('input'), { type: 'color', value: '#00d5a0' })
custom.setAttribute('aria-label', 'Custom colour')
custom.oninput = custom.onclick = () => pick(COLOURS.length, custom.value)
picker.append(custom)
slots.push(picker)
for (const el of slots) el.prepend(document.createElement('canvas'))
$('shelf').append(...slots)

function stockShelf() {
  const wraps = [...COLOURS.map(([colour]) => colour === WALL ? brick : colour), rainbowWrap()]
  slots.forEach((el, i) => canSprite(el.firstChild, wraps[i], can.nozzle))
}

const nozzles = [...$('nozzles').children]
nozzles.forEach((button, nozzle) => {
  button.onclick = () => {
    spray.b = can.nozzle = nozzle
    stockShelf()
    for (const el of nozzles) el.setAttribute('aria-pressed', el === button)
    send()
  }
})

let sizing
function showSize() {
  const { min, max } = $('radius')
  $('num').textContent = spray.r
  $('wedge').style.setProperty('--at', (spray.r - min) / (max - min) * 100 + '%')
}
$('radius').oninput = e => {
  spray.r = +e.target.value
  showSize()
  send()
  pad.classList.add('sizing') // show the real footprint while choosing
  clearTimeout(sizing)
  sizing = setTimeout(() => pad.classList.remove('sizing'), 900)
}

$('sound').onclick = () => {
  $('sound').setAttribute('aria-pressed', sound.toggle())
  refresh()
}

// ---------------------------------------------------------------- aiming

function hint(text) {
  $('hint').textContent = text
  $('hint').hidden = !text
}

function setMotionAim(on) {
  stop()
  motionAim = on
  motionOrigin = null
  $('touch').setAttribute('aria-pressed', !on)
  $('motion').setAttribute('aria-pressed', on)
  $('recenter').hidden = !on
  hint('')
  refresh()
}

$('touch').onclick = () => setMotionAim(false)
$('recenter').onclick = () => { motionOrigin = null; spray.x = spray.y = 0.5; send() }
$('motion').onclick = async () => {
  if (!isSecureContext || !window.DeviceOrientationEvent) return hint('Motion needs the HTTPS link, opened on a phone.')
  try {
    const permission = await (DeviceOrientationEvent.requestPermission?.() ?? 'granted')
    if (permission !== 'granted') throw new Error('Motion permission denied')
  } catch {
    return hint('Motion is blocked. Allow Motion & Orientation in your browser settings.')
  }
  setMotionAim(true)
  hint('Point your phone at the middle of the wall…')
  setTimeout(() => {
    if (!motionAim || motionOrigin) return
    setMotionAim(false)
    hint('No motion data from this phone. You can still paint by touch.')
  }, 5000)
}

addEventListener('deviceorientation', e => {
  can.tilt = Math.max(-0.28, Math.min(0.28, (e.gamma || 0) * 0.006))
  if (!active || !motionAim || e.alpha == null || e.beta == null || e.gamma == null) return
  const [z, x, y] = [e.alpha, e.beta, e.gamma].map(degrees => degrees * Math.PI / 180)
  // Direction the back of the phone points, as compass yaw and pitch.
  const u = -Math.cos(z) * Math.sin(y) - Math.sin(z) * Math.sin(x) * Math.cos(y)
  const v = -Math.sin(z) * Math.sin(y) + Math.cos(z) * Math.sin(x) * Math.cos(y)
  const yaw = Math.atan2(u, v)
  const pitch = Math.asin(-Math.cos(x) * Math.cos(y))
  if (!motionOrigin) {
    motionOrigin = { yaw, pitch }
    spray.x = spray.y = 0.5
    hint('Turn your wrist to aim. Recenter if it drifts.')
  }
  const turn = yaw - motionOrigin.yaw
  const targetX = clamp(0.5 + Math.atan2(Math.sin(turn), Math.cos(turn)) / 0.92)
  const targetY = clamp(0.5 - (pitch - motionOrigin.pitch) / 0.55)
  spray.x += 0.48 * (targetX - spray.x)
  spray.y += 0.48 * (targetY - spray.y)
  send()
})

// ---------------------------------------------------------------- start

$('start').onclick = () => {
  started = active = true
  // Both of these only work inside a tap on iPhone.
  sound.unlock()
  try { window.DeviceMotionEvent?.requestPermission?.().catch(() => {}) } catch {}
  sound.ping()
  document.body.classList.remove('waiting')
  stockShelf()
  previewNozzles()
  send()
}

addEventListener('resize', () => { stockShelf(); previewNozzles() })
pick(0, spray.c)
showSize()
refresh()
drawCan($('canView'), can)
