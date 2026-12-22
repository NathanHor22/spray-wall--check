// Shared by the wall and the phone, so nozzle previews match the real paint.

export const WALL = '#1d1f24'
export const ERASER_INK = '#8b909b' // stands in for the wall colour, which would vanish on screen
export const NOZZLE = { mist: 0, solid: 1, splatter: 2 }

export function dot(ctx, x, y, radius, colour) {
  ctx.fillStyle = colour
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fill()
}

// One puff of paint. `colour` must be #rrggbb because alpha is appended to it.
export function stamp(ctx, x, y, radius, colour, nozzle) {
  const solid = nozzle === NOZZLE.solid
  const splatter = nozzle === NOZZLE.splatter

  if (!splatter) {
    const puff = ctx.createRadialGradient(x, y, 0, x, y, radius)
    puff.addColorStop(0, colour + (solid ? 'ff' : '88'))
    puff.addColorStop(solid ? 0.84 : 0.38, colour + (solid ? 'fe' : '39'))
    puff.addColorStop(1, colour + '00')
    ctx.fillStyle = puff
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }

  const specks = splatter ? 38 : solid ? 5 : 65
  for (let i = 0; i < specks; i++) {
    const angle = Math.random() * Math.PI * 2
    const distance = radius * Math.random() * (splatter ? 1.65 : 1.08)
    const size = Math.random() ** 4 * radius * (splatter ? 0.13 : 0.025) + 0.45
    dot(ctx, x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, size, colour + (splatter ? 'dd' : '88'))
  }
}
