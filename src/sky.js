import { CanvasTexture, SRGBColorSpace } from 'three'

export function randomSequence(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

const skies = [
  ['#100c34', '#442079', '#d42d8e', '#ff805b', '#ffcf63', '#fffba4', '#ff3979'],
  ['#0b3274', '#116bb1', '#f26f88', '#ff9d65', '#ffea77', '#fffbce', '#ff5777'],
  ['#200d51', '#6d27a7', '#f44683', '#ff575e', '#ffa950', '#fffaa5', '#ff5168'],
  ['#050c2b', '#15246c', '#8737bc', '#f52793', '#ff772f', '#ffdc9c', '#ff147a'],
  ['#030722', '#081451', '#322886', '#763bdd', '#eb65cf', '#dbffff', '#50bdff'],
]

// Bake an illustrated horizon once per aspect ratio. The road, palms, lamps,
// bridge and vehicles in front of this distant layer are world geometry.
export function skyline(index, aspect, menu) {
  const random = randomSequence(135 + index * 73)
  const range = (a, b) => a + (b - a) * random()
  const canvas = document.createElement('canvas')
  const H = Math.min(1580, Math.round(3150 / aspect)),
    W = Math.round(H * aspect)
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d')
  const mobile = aspect < 0.94
  const horizon = H * (menu ? (mobile ? 0.52 : 0.49) : 0.356)
  const unit = H / 1080
  const sx = W * (menu && !mobile ? 0.69 : 0.5),
    r = Math.min(H * (menu ? (mobile ? 0.135 : 0.205) : 0.154), W * 0.31)
  const sy = horizon - r * (menu ? 1.01 : 0.84)
  const colors = skies[index]
  const grad = c.createLinearGradient(0, 0, 0, horizon)
  ;[0, 0.32, 0.63, 0.85, 1].forEach((v, i) => grad.addColorStop(v, colors[i]))
  c.fillStyle = grad
  c.fillRect(0, 0, W, H)
  function glow(x, y, size, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, size)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(x - size, y - size, 2 * size, 2 * size)
  }
  glow(sx, sy, r * 2.55, colors[4] + 'aa')
  for (let i = 0; i < Math.floor(W * 0.35); i++) {
    const x = random() * W,
      y = random() ** 1.5 * horizon * 0.84
    c.globalAlpha = range(0.12, 0.86)
    c.fillStyle = '#ffedff'
    c.fillRect(x, y, unit * 1.7, unit * 1.7)
    if (i % 22 === 0) {
      glow(x, y, 8 * unit, '#aeaaffaa')
      c.fillStyle = 'white'
      c.fillRect(x - 3 * unit, y, 6 * unit, unit)
      c.fillRect(x, y - 4 * unit, unit, 8 * unit)
    }
  }
  c.globalAlpha = 1
  glow(sx, sy, r * 1.4, colors[5] + 'a0')
  c.save()
  c.beginPath()
  c.arc(sx, sy, r, 0, Math.PI * 2)
  c.clip()
  const sun = c.createLinearGradient(0, sy - r, 0, sy + r)
  sun.addColorStop(0, colors[5])
  sun.addColorStop(0.38, index === 4 ? '#a8f6ff' : '#ffdc56')
  sun.addColorStop(1, colors[6])
  c.fillStyle = sun
  c.fillRect(sx - r, sy - r, 2 * r, 0.807 * r)
  for (let i = 0; i < 12; i++) {
    c.fillRect(sx - r, sy + r * (-0.18 + i * 0.1), 2 * r, r * (0.09 - i * 0.006))
  }
  c.restore()
  for (let i = 0; i < 100; i++) {
    const x = W * random(),
      y = horizon * range(0.34, 0.98),
      w = range(0.03, 0.42) * H
    c.fillStyle = i % 3 === 0 ? '#ffcb9329' : '#ff68a12a'
    c.beginPath()
    c.moveTo(x - w, y)
    c.lineTo(x, y - range(1, 6) * unit)
    c.lineTo(x + w * 0.46, y)
    c.fill()
  }
  // Atmospheric perspective, art deco setbacks, aviation lights and apartment grids.
  for (let layer = 0; layer < 3; layer++) {
    let x = -50
    while (x < W) {
      const width = range(18, 68) * unit * (0.72 + layer * 0.24)
      const limit = Math.min(1, Math.abs(x + width * 0.5 - sx) / (r * 1.23))
      const height = unit * (range(27, 88) + range(12, 225) * limit ** 2) * (1.05 - layer * 0.13)
      const top = horizon - height
      const neon = ['#ff47ad', '#47cdff', '#ffaf60', '#bd80ff'][Math.floor(random() * 4)]
      const body = [index === 4 ? '#5439a4' : '#843784', '#38205e', '#171435'][layer]
      c.fillStyle = body
      c.fillRect(x, top, width, height + 6)
      if (random() > 0.45) c.fillRect(x + width * 0.21, top - 9 * unit, width * 0.64, 10 * unit)
      if (random() > 0.68) {
        const mast = height * range(0.09, 0.32)
        c.fillRect(x + width * 0.45, top - mast, 2 * unit, mast)
        glow(x + width * 0.45, top - mast, 6 * unit, '#ff4466ff')
      }
      c.fillStyle = '#0c0a2b38'
      c.fillRect(x + width * 0.68, top, width * 0.32, height)
      c.fillStyle = neon
      if (random() > 0.68) {
        c.fillRect(x, top, width, 2 * unit)
        if (random() > 0.45) c.fillRect(x + width * 0.69, top, 2 * unit, height)
      }
      for (let j = 4; j < width / unit - 3; j += 6)
        for (let k = 7; k < height / unit; k += 8) {
          if (random() > 0.52) continue
          c.fillStyle = random() > 0.74 ? '#ffd597' : neon
          c.globalAlpha = range(0.15, 0.86)
          c.fillRect(x + j * unit, top + k * unit, 3.1 * unit, 2 * unit)
        }
      c.globalAlpha = 1
      x += width + range(-0.5, 8) * unit
    }
  }
  c.fillStyle = '#29184b'
  c.fillRect(0, horizon, W, H - horizon)
  for (let i = 0; i < 2200; i++) {
    const x = random() * W,
      y = random() ** 2 * H * 0.14
    c.fillStyle = ['#ff59ae5a', '#5e8cdf91', '#ffd89c88'][i % 3]
    c.fillRect(x, horizon + y, range(1, 18) * unit, unit)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}
