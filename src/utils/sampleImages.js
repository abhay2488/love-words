// Built-in rich procedural sample artworks so the converter showcases immediately on load,
// before the user uploads or drops their own photo.

function makeCanvas(size = 560) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  return { canvas: c, ctx: c.getContext('2d'), s: size }
}

/** 1. Velvet Botanical Rose — layered crimson-to-blush petals with soft emerald leaves. */
function buildVelvetRose() {
  const { canvas, ctx, s } = makeCanvas(560)
  ctx.fillStyle = '#070306'
  ctx.fillRect(0, 0, s, s)

  // Warm rose ambient halo
  const halo = ctx.createRadialGradient(s * 0.5, s * 0.41, s * 0.04, s * 0.5, s * 0.44, s * 0.46)
  halo.addColorStop(0, 'rgba(140, 20, 62, 0.48)')
  halo.addColorStop(0.55, 'rgba(54, 7, 24, 0.24)')
  halo.addColorStop(1, 'rgba(7, 3, 6, 0)')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, s, s)

  // Stem & shaded leaves
  ctx.save()
  ctx.lineCap = 'round'
  const stemGrad = ctx.createLinearGradient(s * 0.48, s * 0.55, s * 0.52, s * 0.96)
  stemGrad.addColorStop(0, '#4f9d6e')
  stemGrad.addColorStop(0.5, '#1d6a45')
  stemGrad.addColorStop(1, '#0d3524')
  ctx.strokeStyle = stemGrad
  ctx.lineWidth = s * 0.022
  ctx.beginPath()
  ctx.moveTo(s * 0.5, s * 0.53)
  ctx.bezierCurveTo(s * 0.46, s * 0.68, s * 0.55, s * 0.80, s * 0.50, s * 0.94)
  ctx.stroke()

  const drawLeaf = (cx, cy, ang, len, wid, flip) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(ang)
    ctx.scale(1, flip)
    const lg = ctx.createLinearGradient(0, 0, len, 0)
    lg.addColorStop(0, '#13492f')
    lg.addColorStop(0.55, '#2f8f5c')
    lg.addColorStop(1, '#9cd8a9')
    ctx.fillStyle = lg
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(len * 0.3, -wid, len * 0.78, -wid * 0.7, len, 0)
    ctx.bezierCurveTo(len * 0.78, wid * 0.7, len * 0.3, wid, 0, 0)
    ctx.fill()
    // midrib & veins
    ctx.strokeStyle = 'rgba(182, 238, 194, 0.55)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(4, 0)
    ctx.lineTo(len * 0.9, 0)
    for (let i = 1; i <= 5; i++) {
      const t = i / 6
      ctx.moveTo(len * t, 0)
      ctx.lineTo(len * (t + 0.14), -wid * 0.45 * Math.sin(Math.PI * t))
      ctx.moveTo(len * t, 0)
      ctx.lineTo(len * (t + 0.14), wid * 0.45 * Math.sin(Math.PI * t))
    }
    ctx.stroke()
    ctx.restore()
  }
  drawLeaf(s * 0.495, s * 0.72, -0.42, s * 0.21, s * 0.068, 1)
  drawLeaf(s * 0.515, s * 0.64, 2.68, s * 0.18, s * 0.058, -1)
  ctx.restore()

  // Rose petals: outer rings -> inner spiral
  const cx = s * 0.5
  const cy = s * 0.39
  const rings = [
    { n: 9, r0: 0.09, r1: 0.29, w: 0.18, c0: '#3f0619', c1: '#c62362', edge: '#f6a9bf', rot: 0.15 },
    { n: 8, r0: 0.07, r1: 0.23, w: 0.15, c0: '#5e0a2a', c1: '#de4577', edge: '#fbc9d3', rot: 0.55 },
    { n: 7, r0: 0.05, r1: 0.175, w: 0.12, c0: '#7e0f3b', c1: '#ef769b', edge: '#fcd6df', rot: 0.95 },
    { n: 6, r0: 0.03, r1: 0.12, w: 0.09, c0: '#9e174e', c1: '#f6a8c0', edge: '#ffe8ee', rot: 0.3 },
    { n: 5, r0: 0.015, r1: 0.072, w: 0.058, c0: '#c73a71', c1: '#f8ccd9', edge: '#fff0d6', rot: 0.8 },
  ]

  for (const ring of rings) {
    for (let i = 0; i < ring.n; i++) {
      const a = (i / ring.n) * Math.PI * 2 + ring.rot
      const px = cx + Math.cos(a) * s * ring.r0 * 0.45
      const py = cy + Math.sin(a) * s * ring.r0 * 0.45
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(a)
      const len = s * ring.r1
      const wid = s * ring.w
      const pg = ctx.createRadialGradient(len * 0.18, 0, len * 0.05, len * 0.65, 0, len * 0.95)
      pg.addColorStop(0, ring.c0)
      pg.addColorStop(0.55, ring.c1)
      pg.addColorStop(1, ring.edge)
      ctx.fillStyle = pg
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.bezierCurveTo(len * 0.32, -wid * 0.95, len * 0.95, -wid * 0.9, len, 0)
      ctx.bezierCurveTo(len * 0.95, wid * 0.9, len * 0.32, wid * 0.95, 0, 0)
      ctx.fill()

      ctx.strokeStyle = 'rgba(255, 224, 232, 0.55)'
      ctx.lineWidth = 1.6
      ctx.stroke()
      ctx.restore()
    }
  }

  // Champagne golden spiral heart
  const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, s * 0.048)
  cg.addColorStop(0, '#fff4d4')
  cg.addColorStop(0.55, '#ecc58a')
  cg.addColorStop(1, 'rgba(201, 96, 127, 0)')
  ctx.fillStyle = cg
  ctx.beginPath()
  ctx.arc(cx, cy, s * 0.048, 0, Math.PI * 2)
  ctx.fill()

  return canvas
}

/** 2. Luminous Heart — sculpted crimson & champagne-gold botanical heart. */
function buildLuminousHeart() {
  const { canvas, ctx, s } = makeCanvas(560)
  ctx.fillStyle = '#070306'
  ctx.fillRect(0, 0, s, s)

  const glow = ctx.createRadialGradient(s * 0.5, s * 0.48, s * 0.04, s * 0.5, s * 0.48, s * 0.48)
  glow.addColorStop(0, 'rgba(220, 48, 108, 0.45)')
  glow.addColorStop(0.6, 'rgba(72, 10, 34, 0.2)')
  glow.addColorStop(1, 'rgba(7, 3, 6, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, s, s)

  const heartPath = (scale, ox = 0, oy = 0) => {
    ctx.beginPath()
    for (let i = 0; i <= 180; i++) {
      const t = (i / 180) * Math.PI * 2
      const x = 16 * Math.pow(Math.sin(t), 3)
      const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))
      const px = s * 0.5 + ox + x * scale
      const py = s * 0.47 + oy + y * scale
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
  }

  // Concentric sculptural ridges
  const layers = [
    { sc: s * 0.0225, c0: '#4a0621', c1: '#a01348', rim: '#f48fb1' },
    { sc: s * 0.0190, c0: '#6e0b31', c1: '#cf2a67', rim: '#f9bbd0' },
    { sc: s * 0.0150, c0: '#9e174b', c1: '#eb5e8c', rim: '#ffdbe6' },
    { sc: s * 0.0108, c0: '#c72c64', c1: '#f795b4', rim: '#fff1d9' },
    { sc: s * 0.0064, c0: '#e86892', c1: '#ffd6e2', rim: '#fff8e8' },
  ]
  for (const ly of layers) {
    const g = ctx.createRadialGradient(s * 0.44, s * 0.39, s * 0.02, s * 0.5, s * 0.48, s * 0.36)
    g.addColorStop(0, ly.rim)
    g.addColorStop(0.45, ly.c1)
    g.addColorStop(1, ly.c0)
    heartPath(ly.sc)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 224, 234, 0.55)'
    ctx.lineWidth = 2.2
    ctx.stroke()
  }

  // Specular highlights on upper lobes
  const spec = ctx.createRadialGradient(s * 0.37, s * 0.36, 4, s * 0.37, s * 0.36, s * 0.14)
  spec.addColorStop(0, 'rgba(255, 245, 228, 0.72)')
  spec.addColorStop(1, 'rgba(255, 245, 228, 0)')
  ctx.fillStyle = spec
  ctx.fillRect(0, 0, s, s)

  return canvas
}

/** 3. Moonlit Portrait Study — high-contrast painterly silhouette against a rose-amber crescent moon. */
function buildMoonlitPortrait() {
  const { canvas, ctx, s } = makeCanvas(560)
  const bg = ctx.createLinearGradient(0, 0, 0, s)
  bg.addColorStop(0, '#100612')
  bg.addColorStop(0.55, '#250c1d')
  bg.addColorStop(1, '#090307')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, s, s)

  // Glowing full/crescent moon backdrop
  const moon = ctx.createRadialGradient(s * 0.52, s * 0.43, s * 0.04, s * 0.52, s * 0.43, s * 0.38)
  moon.addColorStop(0, '#fff4dc')
  moon.addColorStop(0.35, '#f6b8a8')
  moon.addColorStop(0.62, '#c84b78')
  moon.addColorStop(1, 'rgba(16, 6, 18, 0)')
  ctx.fillStyle = moon
  ctx.fillRect(0, 0, s, s)

  ctx.fillStyle = '#fde6d2'
  ctx.beginPath()
  ctx.arc(s * 0.53, s * 0.42, s * 0.23, 0, Math.PI * 2)
  ctx.fill()

  // Soft painterly portrait profile silhouette in warm plum & rose rim light
  ctx.save()
  const rim = ctx.createLinearGradient(s * 0.28, s * 0.25, s * 0.65, s * 0.85)
  rim.addColorStop(0, '#5a1634')
  rim.addColorStop(0.55, '#2d0a1a')
  rim.addColorStop(1, '#15050d')

  ctx.fillStyle = rim
  ctx.beginPath()
  // Shoulders & neck
  ctx.moveTo(s * 0.22, s * 0.96)
  ctx.quadraticCurveTo(s * 0.24, s * 0.74, s * 0.40, s * 0.69)
  ctx.quadraticCurveTo(s * 0.42, s * 0.60, s * 0.40, s * 0.56)
  // Flowing hair back
  ctx.bezierCurveTo(s * 0.28, s * 0.52, s * 0.27, s * 0.30, s * 0.42, s * 0.23)
  ctx.bezierCurveTo(s * 0.52, s * 0.19, s * 0.62, s * 0.26, s * 0.61, s * 0.36)
  // Forehead, nose, lips, chin profile facing right
  ctx.lineTo(s * 0.625, s * 0.40)
  ctx.lineTo(s * 0.655, s * 0.46)
  ctx.lineTo(s * 0.628, s * 0.475)
  ctx.lineTo(s * 0.635, s * 0.505)
  ctx.lineTo(s * 0.620, s * 0.525)
  ctx.quadraticCurveTo(s * 0.628, s * 0.56, s * 0.585, s * 0.58)
  ctx.quadraticCurveTo(s * 0.54, s * 0.59, s * 0.53, s * 0.66)
  ctx.quadraticCurveTo(s * 0.69, s * 0.73, s * 0.73, s * 0.96)
  ctx.closePath()
  ctx.fill()

  // Warm rim highlight tracing the face & hair edges
  ctx.strokeStyle = '#ffdcc4'
  ctx.lineWidth = 4.5
  ctx.beginPath()
  ctx.moveTo(s * 0.46, s * 0.225)
  ctx.bezierCurveTo(s * 0.55, s * 0.21, s * 0.62, s * 0.27, s * 0.61, s * 0.36)
  ctx.lineTo(s * 0.625, s * 0.40)
  ctx.lineTo(s * 0.655, s * 0.46)
  ctx.lineTo(s * 0.628, s * 0.475)
  ctx.lineTo(s * 0.635, s * 0.505)
  ctx.lineTo(s * 0.620, s * 0.525)
  ctx.quadraticCurveTo(s * 0.628, s * 0.56, s * 0.585, s * 0.58)
  ctx.stroke()

  // Hair highlight waves
  ctx.strokeStyle = 'rgba(245, 148, 177, 0.45)'
  ctx.lineWidth = 3
  for (let i = 0; i < 4; i++) {
    ctx.beginPath()
    ctx.moveTo(s * (0.43 - i * 0.03), s * (0.25 + i * 0.04))
    ctx.bezierCurveTo(s * (0.31 - i * 0.01), s * 0.40, s * (0.32 + i * 0.02), s * 0.58, s * (0.35 + i * 0.03), s * 0.76)
    ctx.stroke()
  }
  ctx.restore()

  // Subtle sparkles
  for (let i = 0; i < 24; i++) {
    const x = s * (0.12 + ((i * 73) % 76) / 100)
    const y = s * (0.10 + ((i * 41) % 62) / 100)
    const r = 1.4 + (i % 3) * 1.1
    ctx.fillStyle = 'rgba(255, 232, 198, 0.75)'
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  return canvas
}

export const SAMPLE_PRESETS = [
  { id: 'rose', label: 'Velvet Rose', build: buildVelvetRose },
  { id: 'heart', label: 'Luminous Heart', build: buildLuminousHeart },
  { id: 'portrait', label: 'Moonlit Portrait', build: buildMoonlitPortrait },
]
