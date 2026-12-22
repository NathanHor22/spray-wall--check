// "GRAB A CAN" as single-stroke letters, written by the real paint engine.
import { stamp, NOZZLE } from './spray.js'

const LETTERS = {
  G: ['M88 28 C70 -6 8 0 8 70 C8 140 84 150 90 84 L54 84'],
  R: ['M14 138 L14 4 C100 -8 100 72 16 72 L88 138'],
  A: ['M4 138 L48 4 L94 138', 'M24 92 L76 92'],
  B: ['M14 136 L14 4 C92 -6 88 66 16 68 C110 64 104 142 14 136'],
  C: ['M88 30 C68 -8 8 0 8 70 C8 140 70 148 90 108'],
  N: ['M12 138 L12 4 L86 136 L86 2']
}
const LINES = [
  { text: 'GRAB', x: 150, y: 150, colour: '#cdff38' },
  { text: 'A CAN', x: 110, y: 480, colour: '#ff4cc4' }
]
const SCALE = 1.95
const ADVANCE = 222
const SPACE = 90
const SLANT = 0.12
const STEP = 7

function plan() {
  const puffs = []
  for (const line of LINES) {
    let x = line.x
    for (const letter of line.text) {
      if (letter === ' ') { x += SPACE; continue }
      for (const d of LETTERS[letter]) {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
        path.setAttribute('d', d)
        const length = path.getTotalLength()
        for (let at = 0; at <= length; at += STEP / SCALE) {
          const p = path.getPointAtLength(at)
          puffs.push({ x: x + (p.x + (140 - p.y) * SLANT) * SCALE, y: line.y + p.y * SCALE, colour: line.colour })
        }
      }
      x += ADVANCE
    }
  }
  return puffs
}

// Returns a function that paints the next slice. Call it once per frame.
export function writeInvitation(ctx, { instant, onDrip }) {
  const puffs = plan()
  let next = 0
  return () => {
    const end = instant ? puffs.length : Math.min(puffs.length, next + 5)
    for (; next < end; next++) {
      const { x, y, colour } = puffs[next]
      stamp(ctx, x, y, 36, colour, NOZZLE.mist)
      if (!instant && Math.random() < 0.012) onDrip(x, y, colour)
    }
  }
}
