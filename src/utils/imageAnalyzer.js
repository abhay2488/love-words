// Converts any uploaded image into a multi-channel analytical field for 3D typographic reconstruction:
// perceptual color/luminance, foreground mask, Sobel edges, smoothed structure-tensor contour tangents,
// and a sculptural 3D bas-relief depth & surface-normal map.

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1)
  return t * t * (3 - 2 * t)
}

function makeGaussianKernel(radius) {
  const r = Math.max(1, Math.round(radius))
  const sigma = Math.max(0.6, r * 0.48)
  const k = new Float32Array(r * 2 + 1)
  let sum = 0
  for (let i = -r; i <= r; i++) {
    const v = Math.exp(-(i * i) / (2 * sigma * sigma))
    k[i + r] = v
    sum += v
  }
  for (let i = 0; i < k.length; i++) k[i] /= sum
  return { k, r }
}

function blurField(src, w, h, radius) {
  const { k, r } = makeGaussianKernel(radius)
  const tmp = new Float32Array(w * h)
  const dst = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const row = y * w
    for (let x = 0; x < w; x++) {
      let acc = 0
      for (let i = -r; i <= r; i++) {
        const sx = clamp(x + i, 0, w - 1)
        acc += src[row + sx] * k[i + r]
      }
      tmp[row + x] = acc
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0
      for (let i = -r; i <= r; i++) {
        const sy = clamp(y + i, 0, h - 1)
        acc += tmp[sy * w + x] * k[i + r]
      }
      dst[y * w + x] = acc
    }
  }
  return dst
}

export function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = (err) => {
      URL.revokeObjectURL(url)
      reject(err)
    }
    img.src = url
  })
}

export function loadImageFromUrl(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

/**
 * Analyze an HTMLImageElement or HTMLCanvasElement into a fast bilinear-samplable ImageField.
 * @param {HTMLImageElement|HTMLCanvasElement} source
 * @param {{ maxDim?: number, bgMode?: 'auto'|'dark'|'light'|'none', bgThreshold?: number, invertRelief?: boolean }} opts
 */
export function analyzeImage(source, opts = {}) {
  const {
    maxDim = 280,
    bgMode = 'auto',
    bgThreshold = 0.14,
    invertRelief = false,
  } = opts

  const srcW = source.naturalWidth || source.videoWidth || source.width
  const srcH = source.naturalHeight || source.videoHeight || source.height
  const scale = Math.min(1, maxDim / Math.max(srcW, srcH))
  const w = Math.max(32, Math.round(srcW * scale))
  const h = Math.max(32, Math.round(srcH * scale))

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(source, 0, 0, w, h)
  const { data } = ctx.getImageData(0, 0, w, h)

  const n = w * h
  const rArr = new Float32Array(n)
  const gArr = new Float32Array(n)
  const bArr = new Float32Array(n)
  const lum = new Float32Array(n)
  const mask = new Float32Array(n)

  for (let i = 0; i < n; i++) {
    const p = i * 4
    const r = data[p] / 255
    const g = data[p + 1] / 255
    const b = data[p + 2] / 255
    const a = data[p + 3] / 255
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    const mx = Math.max(r, g, b)
    const mn = Math.min(r, g, b)
    const sat = mx > 1e-4 ? (mx - mn) / mx : 0

    rArr[i] = r
    gArr[i] = g
    bArr[i] = b
    lum[i] = y

    let m = smoothstep(0.05, 0.28, a)
    if (bgMode === 'dark') {
      const darkCut = smoothstep(bgThreshold * 0.55, bgThreshold * 1.45 + 0.04, y + sat * 0.08)
      m *= darkCut
    } else if (bgMode === 'light') {
      const whiteness = y - 0.38 * sat
      const lightCut = 1 - smoothstep(1 - bgThreshold * 1.45 - 0.04, 1 - bgThreshold * 0.55, whiteness)
      m *= lightCut
    } else if (bgMode === 'none') {
      m = 1
    }
    mask[i] = m
  }

  // Smooth luminance for clean gradients and macro bas-relief depth
  const smoothLum = blurField(lum, w, h, 1.6)
  const macroLum = blurField(lum, w, h, Math.max(4, Math.round(Math.min(w, h) * 0.035)))
  const smoothMask = blurField(mask, w, h, 2.2)

  // Sobel gradients + structure tensor
  const gx = new Float32Array(n)
  const gy = new Float32Array(n)
  const rawEdge = new Float32Array(n)
  const jxx = new Float32Array(n)
  const jxy = new Float32Array(n)
  const jyy = new Float32Array(n)

  const edgeHist = []
  for (let y = 0; y < h; y++) {
    const ym = Math.max(0, y - 1)
    const yp = Math.min(h - 1, y + 1)
    for (let x = 0; x < w; x++) {
      const xm = Math.max(0, x - 1)
      const xp = Math.min(w - 1, x + 1)

      const tl = smoothLum[ym * w + xm]
      const tc = smoothLum[ym * w + x]
      const tr = smoothLum[ym * w + xp]
      const ml = smoothLum[y * w + xm]
      const mr = smoothLum[y * w + xp]
      const bl = smoothLum[yp * w + xm]
      const bc = smoothLum[yp * w + x]
      const br = smoothLum[yp * w + xp]

      const sx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * 0.25
      const sy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * 0.25
      const idx = y * w + x
      gx[idx] = sx
      gy[idx] = sy
      const mag = Math.hypot(sx, sy)
      rawEdge[idx] = mag
      if (mask[idx] > 0.2) edgeHist.push(mag)
      jxx[idx] = sx * sx
      jxy[idx] = sx * sy
      jyy[idx] = sy * sy
    }
  }

  edgeHist.sort((a, b) => a - b)
  const p96 = edgeHist.length ? edgeHist[Math.floor(edgeHist.length * 0.96)] : 0.2
  const edgeNormScale = Math.max(0.035, p96)

  const edge = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    edge[i] = clamp(rawEdge[i] / edgeNormScale, 0, 1)
  }

  const sJxx = blurField(jxx, w, h, 3.2)
  const sJxy = blurField(jxy, w, h, 3.2)
  const sJyy = blurField(jyy, w, h, 3.2)

  // Tangent field along image contours + coherence
  const txArr = new Float32Array(n)
  const tyArr = new Float32Array(n)
  const cohArr = new Float32Array(n)

  for (let i = 0; i < n; i++) {
    const a = sJxx[i]
    const b = sJxy[i]
    const c = sJyy[i]
    const trace = a + c
    const diff = a - c
    const disc = Math.hypot(diff, 2 * b)
    const l1 = 0.5 * (trace + disc)
    const l2 = 0.5 * (trace - disc)
    const coh = l1 > 1e-7 ? clamp((l1 - l2) / (l1 + l2 + 1e-6), 0, 1) : 0

    // Gradient angle phi -> tangent (-sin phi, cos phi)
    const phi = 0.5 * Math.atan2(2 * b, diff)
    let tx = -Math.sin(phi)
    let ty = Math.cos(phi)
    // Keep default reading vector pointing rightward in flat/weak regions
    if (tx < 0) {
      tx = -tx
      ty = -ty
    }
    const dirWeight = smoothstep(0.08, 0.45, coh) * smoothstep(0.00015, 0.0025, l1)
    const bx = tx * dirWeight + 1.0 * (1 - dirWeight)
    const by = ty * dirWeight
    const bl = Math.hypot(bx, by) || 1
    txArr[i] = bx / bl
    tyArr[i] = by / bl
    cohArr[i] = coh * dirWeight
  }

  // Sculptural 3D bas-relief field (0..1) and focal centroid
  const reliefRaw = new Float32Array(n)
  let sumW = 0
  let sumU = 0
  let sumV = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const tone = invertRelief ? 1 - macroLum[i] : macroLum[i]
      const detail = invertRelief ? 1 - smoothLum[i] : smoothLum[i]
      const val = (0.64 * tone + 0.24 * detail + 0.16 * edge[i]) * smoothMask[i]
      reliefRaw[i] = clamp(val, 0, 1)

      const weight = mask[i] * (0.25 + 0.85 * edge[i] + 0.45 * lum[i])
      sumW += weight
      sumU += (x / (w - 1)) * weight
      sumV += (y / (h - 1)) * weight
    }
  }
  const relief = blurField(reliefRaw, w, h, 2.0)

  // Compute smooth 3D relief normals (world-scaled later, stored normalized for unit relief)
  const normX = new Float32Array(n)
  const normY = new Float32Array(n)
  const normZ = new Float32Array(n)
  const reliefSlopeStrength = 16.0 // gives crisp sculptural normal variation on bas-relief
  for (let y = 0; y < h; y++) {
    const ym = Math.max(0, y - 1)
    const yp = Math.min(h - 1, y + 1)
    for (let x = 0; x < w; x++) {
      const xm = Math.max(0, x - 1)
      const xp = Math.min(w - 1, x + 1)
      const dzdx = (relief[y * w + xp] - relief[y * w + xm]) * 0.5 * reliefSlopeStrength
      // Remember image y points downward while world +Y points upward
      const dzdy = -(relief[yp * w + x] - relief[ym * w + x]) * 0.5 * reliefSlopeStrength
      const nx = -dzdx
      const ny = -dzdy
      const nz = 1.0
      const len = Math.hypot(nx, ny, nz) || 1
      const i = y * w + x
      normX[i] = nx / len
      normY[i] = ny / len
      normZ[i] = nz / len
    }
  }

  const focusU = sumW > 1e-4 ? sumU / sumW : 0.5
  const focusV = sumW > 1e-4 ? sumV / sumW : 0.5

  // Bilinear sampler for normalized coordinates u in [0,1], v in [0,1] (v=0 top, v=1 bottom)
  function sampleInto(u, v, out) {
    const fx = clamp(u, 0, 1) * (w - 1)
    const fy = clamp(v, 0, 1) * (h - 1)
    const x0 = Math.floor(fx)
    const y0 = Math.floor(fy)
    const x1 = Math.min(w - 1, x0 + 1)
    const y1 = Math.min(h - 1, y0 + 1)
    const tx = fx - x0
    const ty = fy - y0

    const i00 = y0 * w + x0
    const i10 = y0 * w + x1
    const i01 = y1 * w + x0
    const i11 = y1 * w + x1

    const w00 = (1 - tx) * (1 - ty)
    const w10 = tx * (1 - ty)
    const w01 = (1 - tx) * ty
    const w11 = tx * ty

    let vx = txArr[i00] * w00
    let vy = tyArr[i00] * w00
    if (txArr[i00] * txArr[i10] + tyArr[i00] * tyArr[i10] < 0) { vx -= txArr[i10] * w10; vy -= tyArr[i10] * w10 }
    else { vx += txArr[i10] * w10; vy += tyArr[i10] * w10 }
    if (txArr[i00] * txArr[i01] + tyArr[i00] * tyArr[i01] < 0) { vx -= txArr[i01] * w01; vy -= tyArr[i01] * w01 }
    else { vx += txArr[i01] * w01; vy += tyArr[i01] * w01 }
    if (txArr[i00] * txArr[i11] + tyArr[i00] * tyArr[i11] < 0) { vx -= txArr[i11] * w11; vy -= tyArr[i11] * w11 }
    else { vx += txArr[i11] * w11; vy += tyArr[i11] * w11 }
    const vLen = Math.hypot(vx, vy) || 1

    const nx = normX[i00] * w00 + normX[i10] * w10 + normX[i01] * w01 + normX[i11] * w11
    const ny = normY[i00] * w00 + normY[i10] * w10 + normY[i01] * w01 + normY[i11] * w11
    const nz = normZ[i00] * w00 + normZ[i10] * w10 + normZ[i01] * w01 + normZ[i11] * w11
    const nLen = Math.hypot(nx, ny, nz) || 1

    out.r = rArr[i00] * w00 + rArr[i10] * w10 + rArr[i01] * w01 + rArr[i11] * w11
    out.g = gArr[i00] * w00 + gArr[i10] * w10 + gArr[i01] * w01 + gArr[i11] * w11
    out.b = bArr[i00] * w00 + bArr[i10] * w10 + bArr[i01] * w01 + bArr[i11] * w11
    out.lum = lum[i00] * w00 + lum[i10] * w10 + lum[i01] * w01 + lum[i11] * w11
    out.mask = mask[i00] * w00 + mask[i10] * w10 + mask[i01] * w01 + mask[i11] * w11
    out.edge = edge[i00] * w00 + edge[i10] * w10 + edge[i01] * w01 + edge[i11] * w11
    out.coh = cohArr[i00] * w00 + cohArr[i10] * w10 + cohArr[i01] * w01 + cohArr[i11] * w11
    out.tx = vx / vLen
    out.ty = vy / vLen
    out.relief = relief[i00] * w00 + relief[i10] * w10 + relief[i01] * w01 + relief[i11] * w11
    out.nx = nx / nLen
    out.ny = ny / nLen
    out.nz = nz / nLen
    return out
  }

  function sample(u, v) {
    return sampleInto(u, v, {})
  }

  return {
    w,
    h,
    aspect: srcW / srcH,
    srcW,
    srcH,
    focusU,
    focusV,
    lum,
    mask,
    edge,
    relief,
    sample,
    sampleInto,
    previewCanvas: canvas,
  }
}
