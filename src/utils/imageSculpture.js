// Converts an analyzed ImageField into GPU instance attributes of "I love you" sentences
// across 117 languages in three switchable 3D typographic modes:
//   - 'contour': Jobard-Lefer evenly spaced streamlines hugging image edges & flow contours
//   - 'bands':   Luminance-weighted calligraphic portrait rows with crisp edge detail accents
//   - 'relief':  Archimedean spiral bloom + Marching Squares topographic 3D elevation terraces
import * as THREE from 'three'
import { v3, rng32, Picker } from './typographyPlacement.js'

const clamp = THREE.MathUtils.clamp

/** Spatial hash grid for fast minimum-distance checks between streamlines. */
class SpatialGrid {
  constructor(w, h, cellSize) {
    this.cellSize = Math.max(1e-4, cellSize)
    this.cols = Math.max(1, Math.ceil(w / this.cellSize))
    this.rows = Math.max(1, Math.ceil(h / this.cellSize))
    this.cells = new Array(this.cols * this.rows)
    this.ox = -w * 0.5
    this.oy = -h * 0.5
  }
  _idx(x, y) {
    const cx = clamp(Math.floor((x - this.ox) / this.cellSize), 0, this.cols - 1)
    const cy = clamp(Math.floor((y - this.oy) / this.cellSize), 0, this.rows - 1)
    return { cx, cy, id: cy * this.cols + cx }
  }
  insert(x, y, lineId) {
    const { id } = this._idx(x, y)
    ;(this.cells[id] || (this.cells[id] = [])).push(x, y, lineId)
  }
  near(x, y, minDist, ignoreLineId = -1) {
    const { cx, cy } = this._idx(x, y)
    const r = Math.ceil(minDist / this.cellSize)
    const minSq = minDist * minDist
    const x0 = Math.max(0, cx - r), x1 = Math.min(this.cols - 1, cx + r)
    const y0 = Math.max(0, cy - r), y1 = Math.min(this.rows - 1, cy + r)
    for (let j = y0; j <= y1; j++) {
      for (let i = x0; i <= x1; i++) {
        const list = this.cells[j * this.cols + i]
        if (!list) continue
        for (let k = 0; k < list.length; k += 3) {
          if (list[k + 2] === ignoreLineId) continue
          const dx = list[k] - x
          const dy = list[k + 1] - y
          if (dx * dx + dy * dy < minSq) return true
        }
      }
    }
    return false
  }
}

/** Smooth a polyline in-place with simple Laplacian passes (preserving endpoints). */
function smoothPolyline(pts, passes = 2) {
  if (pts.length < 3) return pts
  let cur = pts
  for (let p = 0; p < passes; p++) {
    const nxt = cur.map((pt) => ({ ...pt }))
    for (let i = 1; i < cur.length - 1; i++) {
      nxt[i].u = cur[i - 1].u * 0.25 + cur[i].u * 0.5 + cur[i + 1].u * 0.25
      nxt[i].v = cur[i - 1].v * 0.25 + cur[i].v * 0.5 + cur[i + 1].v * 0.25
    }
    cur = nxt
  }
  return cur
}

/** Marching Squares iso-contour extractor on a scalar grid (returns polylines in [0,1]^2). */
function extractIsoContours(grid, gw, gh, level) {
  const segs = []
  const interp = (a, b, va, vb) => {
    const d = vb - va
    const t = Math.abs(d) < 1e-6 ? 0.5 : clamp((level - va) / d, 0, 1)
    return a + (b - a) * t
  }
  for (let y = 0; y < gh - 1; y++) {
    for (let x = 0; x < gw - 1; x++) {
      const v0 = grid[y * gw + x]
      const v1 = grid[y * gw + x + 1]
      const v2 = grid[(y + 1) * gw + x + 1]
      const v3 = grid[(y + 1) * gw + x]
      const code = (v0 >= level ? 8 : 0) | (v1 >= level ? 4 : 0) | (v2 >= level ? 2 : 0) | (v3 >= level ? 1 : 0)
      if (code === 0 || code === 15) continue

      const top = [interp(x, x + 1, v0, v1) / (gw - 1), y / (gh - 1)]
      const right = [(x + 1) / (gw - 1), interp(y, y + 1, v1, v2) / (gh - 1)]
      const bottom = [interp(x, x + 1, v3, v2) / (gw - 1), (y + 1) / (gh - 1)]
      const left = [x / (gw - 1), interp(y, y + 1, v0, v3) / (gh - 1)]

      const table = {
        1: [[left, bottom]],
        2: [[bottom, right]],
        3: [[left, right]],
        4: [[top, right]],
        5: [[left, top], [bottom, right]],
        6: [[top, bottom]],
        7: [[left, top]],
        8: [[left, top]],
        9: [[top, bottom]],
        10: [[top, right], [left, bottom]],
        11: [[top, right]],
        12: [[left, right]],
        13: [[bottom, right]],
        14: [[left, bottom]],
      }
      const pairs = table[code]
      if (pairs) {
        for (const [a, b] of pairs) segs.push([a, b])
      }
    }
  }

  // Stitch nearby endpoints into ordered polylines
  const keyOf = (pt) => `${Math.round(pt[0] * 10000)},${Math.round(pt[1] * 10000)}`
  const adj = new Map()
  for (let i = 0; i < segs.length; i++) {
    const [a, b] = segs[i]
    const ka = keyOf(a), kb = keyOf(b)
    ;(adj.get(ka) || adj.set(ka, []).get(ka)).push({ seg: i, end: 0 })
    ;(adj.get(kb) || adj.set(kb, []).get(kb)).push({ seg: i, end: 1 })
  }

  const used = new Uint8Array(segs.length)
  const chains = []
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue
    used[i] = 1
    const [a0, b0] = segs[i]
    const poly = [a0, b0]

    // Extend forward
    let cur = b0
    while (true) {
      const list = adj.get(keyOf(cur))
      if (!list) break
      const next = list.find((e) => !used[e.seg])
      if (!next) break
      used[next.seg] = 1
      const [pa, pb] = segs[next.seg]
      cur = next.end === 0 ? pb : pa
      poly.push(cur)
    }

    // Extend backward
    cur = a0
    while (true) {
      const list = adj.get(keyOf(cur))
      if (!list) break
      const next = list.find((e) => !used[e.seg])
      if (!next) break
      used[next.seg] = 1
      const [pa, pb] = segs[next.seg]
      cur = next.end === 0 ? pb : pa
      poly.unshift(cur)
    }

    if (poly.length >= 4) {
      chains.push(smoothPolyline(poly.map(([u, v]) => ({ u, v })), 2))
    }
  }
  return chains
}

/**
 * Build GPU instance attributes reconstructing `field` using 117-language "I love you" sentences.
 */
export function buildImageSculpture(entries, field, opts = {}) {
  const {
    mode = 'contour', // 'contour' | 'bands' | 'relief'
    density = 1.0,
    textScale = 1.0,
    seed = 17,
  } = opts

  const rnd = rng32(seed)
  const picker = new Picker(entries, rnd)

  // Fit image inside balanced 3D stage bounds above the glossy floor
  const maxW = 7.6
  const maxH = 6.2
  let worldW, worldH
  if (field.aspect >= maxW / maxH) {
    worldW = maxW
    worldH = maxW / field.aspect
  } else {
    worldH = maxH
    worldW = maxH * field.aspect
  }
  const yBase = 0.55
  const centerY = yBase + worldH * 0.5
  const baseReliefAmp = 1.35

  const toXY = (u, v) => [(u - 0.5) * worldW, (0.5 - v) * worldH]
  const toWorldFlat = (u, v) => v3((u - 0.5) * worldW, yBase + (1 - v) * worldH, 0)
  const toWorldRelief = (u, v, f, zBias = 0) =>
    v3((u - 0.5) * worldW, yBase + (1 - v) * worldH, (f.relief - 0.32) * baseReliefAmp + zBias)

  const words = []

  const tmpA = {}
  const tmpB = {}
  const tmpS = {}
  const fTrace = {}
  const fMid = {}
  const sampleAt = (u, v, out = tmpS) => (field.sampleInto ? field.sampleInto(u, v, out) : Object.assign(out, field.sample(u, v)))

  const emitWord = ({ ua, va, uc, vc, ub, vb, h, ph, f, delay, zBias = 0, upright = true, brightnessMul = 1 }) => {
    // Keep sentence upright in screen space if curve bends backwards
    let u0 = ua, v0 = va, u1 = ub, v1 = vb
    if (upright && u1 - u0 < -1e-4) {
      u0 = ub; v0 = vb; u1 = ua; v1 = va
    }

    const Pa0 = toWorldFlat(u0, v0)
    const Pb0 = toWorldFlat(u1, v1)
    const P0 = toWorldFlat(uc, vc)
    const T0 = Pb0.clone().sub(Pa0)
    const len = T0.length()
    if (len < 1e-4) return
    T0.divideScalar(len)
    const N0 = v3(0, 0, 1)
    const B0 = N0.clone().cross(T0).normalize()
    const cb = B0.dot(Pa0.clone().add(Pb0).multiplyScalar(0.5).sub(P0))

    const fA = sampleAt(u0, v0, tmpA)
    const fB = sampleAt(u1, v1, tmpB)
    const Pa1 = toWorldRelief(u0, v0, fA, zBias)
    const Pb1 = toWorldRelief(u1, v1, fB, zBias)
    const P1 = toWorldRelief(uc, vc, f, zBias)
    const T1 = Pb1.clone().sub(Pa1)
    if (T1.lengthSq() < 1e-7) T1.copy(T0)
    else T1.normalize()

    const N1 = v3(f.nx, f.ny, f.nz).normalize()
    N1.addScaledVector(T1, -N1.dot(T1))
    if (N1.lengthSq() < 1e-6) N1.set(0, 0, 1)
    else N1.normalize()
    const cx = N1.dot(Pa1.clone().add(Pb1).multiplyScalar(0.5).sub(P1))

    // Rich dark-stage color lift while preserving shadow depth & edge sparkle
    const r = clamp(f.r * brightnessMul, 0, 1.15)
    const g = clamp(f.g * brightnessMul, 0, 1.15)
    const b = clamp(f.b * brightnessMul, 0, 1.15)

    words.push({
      Pa0, Pb0, P0, T0, N0,
      Pa1, Pb1, P1, T1, N1,
      len, h, cx, cb,
      uv: ph.uv,
      lang: ph.lang,
      r, g, b,
      lum: f.lum,
      edge: f.edge,
      relief: f.relief,
      delay: clamp(delay, 0, 1),
      sway: clamp((yBase + (1 - vc) * worldH) / (yBase + worldH), 0.15, 1.15),
    })
  }

  /** Lay sentences end-to-end along an ordered normalized polyline [{u, v}, ...]. */
  const layPolyline = (poly, {
    baseH,
    gap = 0.14,
    zBias = 0,
    delayOffset = 0,
    delaySpan = 0.7,
    minLum = 0.015,
    brightnessMul = 1,
    toneWeight = 0.45,
    skipDark = true,
  }) => {
    if (poly.length < 2) return
    const cum = new Float32Array(poly.length)
    for (let i = 1; i < poly.length; i++) {
      const [x0, y0] = toXY(poly[i - 1].u, poly[i - 1].v)
      const [x1, y1] = toXY(poly[i].u, poly[i].v)
      cum[i] = cum[i - 1] + Math.hypot(x1 - x0, y1 - y0)
    }
    const total = cum[poly.length - 1]
    if (total < baseH * 1.4) return

    const sampleAtDist = (d) => {
      const target = clamp(d, 0, total)
      let lo = 0, hi = poly.length - 1
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1
        if (cum[mid] <= target) lo = mid
        else hi = mid
      }
      const segLen = cum[hi] - cum[lo]
      const t = segLen > 1e-6 ? (target - cum[lo]) / segLen : 0
      return {
        u: poly[lo].u + (poly[hi].u - poly[lo].u) * t,
        v: poly[lo].v + (poly[hi].v - poly[lo].v) * t,
      }
    }

    let s = rnd() * baseH * 0.4
    let guard = 0
    while (s < total && guard++ < 600) {
      const cPt = sampleAtDist(s + baseH)
      const f = field.sample(cPt.u, cPt.v)
      if (f.mask < 0.14 || (skipDark && f.lum < minLum && f.edge < 0.1)) {
        s += baseH * 0.85
        continue
      }

      const tone = 0.42 + 0.58 * Math.pow(f.lum, 0.72)
      let h = baseH * (1 - toneWeight + toneWeight * tone) * (0.9 + rnd() * 0.2)
      if (h < 0.016) {
        s += baseH * 0.6
        continue
      }

      const rem = total - s
      let ph = picker.next(rem / h)
      if (!ph && rem > h * 1.6) {
        const hFit = Math.max(0.014, h * 0.68)
        ph = picker.next(rem / hFit)
        if (ph) h = hFit
      }
      if (!ph) break

      const len = ph.aspect * h
      if (s + len > total) break
      const sa = s
      const sb = s + len
      const sc = (sa + sb) * 0.5
      const pa = sampleAtDist(sa)
      const pb = sampleAtDist(sb)
      const pc = sampleAtDist(sc)
      const fc = field.sample(pc.u, pc.v)

      if (fc.mask >= 0.14 && (!skipDark || fc.lum >= minLum || fc.edge >= 0.1)) {
        const distNorm = Math.hypot(pc.u - field.focusU, pc.v - field.focusV) * 1.3
        const dly = delayOffset + clamp(distNorm * 0.55 + (sa / total) * 0.35 + rnd() * 0.08, 0, 1) * delaySpan
        emitWord({
          ua: pa.u, va: pa.v,
          uc: pc.u, vc: pc.v,
          ub: pb.u, vb: pb.v,
          h, ph, f: fc,
          delay: dly,
          zBias,
          brightnessMul,
        })
      }
      s += len + gap * h
    }
  }

  /* =====================================================================
   * MODE 1: CONTOUR FLOW — Jobard-Lefer streamlines along edge & feature curves
   * ===================================================================== */
  if (mode === 'contour') {
    const dSep = clamp((0.038 / Math.sqrt(density)) * textScale, 0.026, 0.14)
    const dTest = dSep * 0.62
    const stepWorld = Math.min(0.03, dSep * 0.48)
    const grid = new SpatialGrid(worldW, worldH, dSep * 0.9)
    let lineSeq = 1

    const traceStreamline = (seedU, seedV, sepMin, minStopMask = 0.12) => {
      const lineId = lineSeq++
      const [sx, sy] = toXY(seedU, seedV)
      if (grid.near(sx, sy, sepMin)) return null

      const dirTrace = (dirSign) => {
        const pts = []
        let u = seedU
        let v = seedV
        let prevTx = 0
        let prevTy = 0

        for (let iter = 0; iter < 220; iter++) {
          const f = sampleAt(u, v, fTrace)
          if (f.mask < minStopMask) break
          const [wx, wy] = toXY(u, v)
          if (iter > 3 && grid.near(wx, wy, sepMin * 0.96, lineId)) break

          let tx = f.tx * dirSign
          let ty = f.ty * dirSign
          if (iter > 0 && tx * prevTx + ty * prevTy < 0) {
            tx = -tx
            ty = -ty
          }
          // Split before curve loops backward upside-down so text stays readable
          if (dirSign > 0 && tx < -0.22) break
          if (dirSign < 0 && tx > 0.22) break
          if (iter > 0 && tx * prevTx + ty * prevTy < 0.25) break

          pts.push({ u, v, wx, wy })
          prevTx = tx
          prevTy = ty

          // RK2 midpoint step in normalized image coordinates
          const du = (tx * stepWorld) / worldW
          const dv = (ty * stepWorld) / worldH
          const mu = u + du * 0.5
          const mv = v + dv * 0.5
          if (mu < 0.004 || mu > 0.996 || mv < 0.004 || mv > 0.996) break

          const fm = sampleAt(mu, mv, fMid)
          let mtx = fm.tx * dirSign
          let mty = fm.ty * dirSign
          if (mtx * prevTx + mty * prevTy < 0) {
            mtx = -mtx
            mty = -mty
          }
          u += (mtx * stepWorld) / worldW
          v += (mty * stepWorld) / worldH
          if (u < 0.004 || u > 0.996 || v < 0.004 || v > 0.996) break
        }
        return pts
      }

      const fwd = dirTrace(1)
      const bwd = dirTrace(-1)
      bwd.reverse()
      // Remove duplicate seed point from fwd if bwd already has it
      if (bwd.length && fwd.length) fwd.shift()
      const combined = [...bwd, ...fwd]
      if (combined.length < 4) return null

      // Register in spatial grid
      for (let i = 0; i < combined.length; i++) {
        grid.insert(combined[i].wx, combined[i].wy, lineId)
      }
      return combined
    }

    // 1) Seed high-edge feature contours first (eyes, lips, petals, silhouettes)
    const edgeSeeds = []
    const stepGrid = Math.max(1, Math.floor(Math.min(field.w, field.h) / 145))
    for (let y = 2; y < field.h - 2; y += stepGrid) {
      for (let x = 2; x < field.w - 2; x += stepGrid) {
        const idx = y * field.w + x
        if (field.mask[idx] > 0.18 && field.edge[idx] > 0.24) {
          edgeSeeds.push({
            u: x / (field.w - 1),
            v: y / (field.h - 1),
            score: field.edge[idx] + field.lum[idx] * 0.25,
          })
        }
      }
    }
    edgeSeeds.sort((a, b) => b.score - a.score)

    for (const s of edgeSeeds) {
      const poly = traceStreamline(s.u, s.v, dTest * 0.85)
      if (poly) {
        layPolyline(poly, {
          baseH: dSep * 0.92,
          gap: 0.1,
          zBias: 0.04,
          delayOffset: 0.0,
          delaySpan: 0.42,
          minLum: 0.012,
          brightnessMul: 1.14,
          toneWeight: 0.25,
        })
      }
    }

    // 2) Sweep remaining regions with coherent contour-aligned streamlines
    const cols = Math.ceil(worldW / (dSep * 0.82))
    const rows = Math.ceil(worldH / (dSep * 0.82))
    const fillSeeds = []
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const u = (c + 0.25 + rnd() * 0.5) / cols
        const v = (r + 0.25 + rnd() * 0.5) / rows
        const f = sampleAt(u, v, fTrace)
        if (f.mask > 0.16 && (f.lum > 0.02 || f.edge > 0.1)) {
          fillSeeds.push({ u, v, score: f.lum * 0.6 + f.coh * 0.4 })
        }
      }
    }
    // High-coherence / bright areas get priority flow before background fill
    fillSeeds.sort((a, b) => b.score - a.score)
    for (const s of fillSeeds) {
      const poly = traceStreamline(s.u, s.v, dTest)
      if (poly) {
        layPolyline(poly, {
          baseH: dSep * 1.05,
          gap: 0.14,
          zBias: 0,
          delayOffset: 0.2,
          delaySpan: 0.78,
          minLum: 0.018,
          brightnessMul: 1.04,
          toneWeight: 0.48,
        })
      }
    }
  }

  /* =====================================================================
   * MODE 2: PORTRAIT BANDS — Calligraphic horizontal rows + edge accents
   * ===================================================================== */
  else if (mode === 'bands') {
    const rowStep = clamp((0.036 / Math.sqrt(density)) * textScale, 0.024, 0.14)
    const numRows = Math.max(12, Math.round(worldH / rowStep))

    for (let r = 0; r < numRows; r++) {
      const v = (r + 0.5) / numRows
      const rowWave = 0.002 * Math.sin(r * 0.6)
      let u = 0.006 + rnd() * 0.008

      let guard = 0
      while (u < 0.994 && guard++ < 500) {
        const f = field.sample(u, clamp(v + rowWave, 0, 1))
        if (f.mask < 0.14 || (f.lum < 0.022 && f.edge < 0.1)) {
          u += (rowStep * 0.75) / worldW
          continue
        }

        // Halftone-inspired scale + spacing gives deep photographic contrast
        const lumCurved = Math.pow(f.lum, 0.78)
        const edgeBoost = f.edge * 0.18
        const h = rowStep * (0.48 + 0.96 * clamp(lumCurved + edgeBoost, 0, 1)) * (0.94 + rnd() * 0.12)
        const remWorld = (0.994 - u) * worldW
        const ph = picker.next(remWorld / h)
        if (!ph) break

        const len = ph.aspect * h
        const du = len / worldW
        if (u + du > 0.996) break

        const uc = u + du * 0.5
        const vc = clamp(v + 0.002 * Math.sin(uc * Math.PI * 3 + r * 0.5), 0, 1)
        const fc = field.sample(uc, vc)

        if (fc.mask >= 0.14 && (fc.lum >= 0.02 || fc.edge >= 0.1)) {
          const riseDelay = (1 - vc) * 0.68 + Math.abs(uc - 0.5) * 0.25 + rnd() * 0.07
          emitWord({
            ua: u, va: vc,
            uc, vc,
            ub: u + du, vb: vc,
            h, ph, f: fc,
            delay: riseDelay,
            zBias: 0,
            brightnessMul: 1.06,
          })
        }

        const gap = lerp(0.24, 0.05, lumCurved)
        u += du + (gap * h) / worldW
      }
    }

    // Crisp detail overlay along sharp high-contrast features (eyes, contours, petals)
    const detailStep = rowStep * 1.15
    const rowsD = Math.round(worldH / detailStep)
    for (let r = 0; r < rowsD; r++) {
      const v = (r + 0.25) / rowsD
      let u = 0.01
      let guard = 0
      while (u < 0.99 && guard++ < 400) {
        const f = sampleAt(u, v, fTrace)
        if (f.mask < 0.18 || f.edge < 0.42) {
          u += (detailStep * 0.7) / worldW
          continue
        }
        const h = rowStep * 0.58 * (0.9 + rnd() * 0.2)
        const remWorld = (0.99 - u) * worldW
        const ph = picker.next(remWorld / h)
        if (!ph) break
        const len = ph.aspect * h
        const du = len / worldW
        if (u + du > 0.995) break
        const fc = field.sample(u + du * 0.5, v)
        if (fc.edge > 0.34) {
          emitWord({
            ua: u, va: v,
            uc: u + du * 0.5, vc: v,
            ub: u + du, vb: v,
            h, ph, f: fc,
            delay: 0.15 + (1 - v) * 0.55 + rnd() * 0.08,
            zBias: 0.05,
            brightnessMul: 1.15,
          })
        }
        u += du + (0.16 * h) / worldW
      }
    }
  }

  /* =====================================================================
   * MODE 3: 3D DEPTH RELIEF — Spiral Phyllotaxis Bloom + Topographic Terraces
   * ===================================================================== */
  else {
    const stepSp = clamp((0.038 / Math.sqrt(density)) * textScale, 0.026, 0.14)

    // 1) Archimedean spiral radiating from salient focal center across full image
    const [fx, fy] = toXY(field.focusU, field.focusV)
    const maxR = Math.max(
      Math.hypot(-worldW * 0.5 - fx, -worldH * 0.5 - fy),
      Math.hypot(worldW * 0.5 - fx, -worldH * 0.5 - fy),
      Math.hypot(-worldW * 0.5 - fx, worldH * 0.5 - fy),
      Math.hypot(worldW * 0.5 - fx, worldH * 0.5 - fy)
    ) + 0.2

    const arms = 2
    const b = (arms * stepSp) / (2 * Math.PI)
    const maxTheta = maxR / b

    for (let arm = 0; arm < arms; arm++) {
      const th0 = (arm / arms) * Math.PI * 2
      let theta = 0.7
      let guard = 0
      while (theta < maxTheta && guard++ < 28000) {
        const r = b * theta
        const ang = theta + th0
        const wx = fx + r * Math.cos(ang)
        const wy = fy + r * Math.sin(ang)
        const u = wx / worldW + 0.5
        const v = 0.5 - wy / worldH

        if (u < 0.005 || u > 0.995 || v < 0.005 || v > 0.995) {
          theta += Math.min(0.28, (stepSp * 1.8) / Math.max(0.12, r))
          continue
        }

        const f = sampleAt(u, v, fTrace)
        if (f.mask < 0.14 || (f.lum < 0.022 && f.edge < 0.1)) {
          theta += Math.min(0.35, (stepSp * 1.6) / Math.max(0.12, r))
          continue
        }

        const tone = 0.4 + 0.6 * Math.pow(f.lum, 0.75)
        let h = stepSp * (0.64 + 0.62 * tone) * (0.92 + rnd() * 0.16)
        const maxAsp = Math.min(18, (Math.PI * 0.75 * Math.max(r, 0.25)) / h)
        let ph = picker.next(maxAsp)
        if (!ph && r > 0.16) {
          const hFit = Math.max(0.015, h * 0.65)
          ph = picker.next(Math.min(18, (Math.PI * 0.75 * r) / hFit))
          if (ph) h = hFit
        }
        if (!ph) {
          theta += Math.min(0.28, (stepSp * 1.2) / Math.max(0.12, r))
          continue
        }

        const len = ph.aspect * h
        // Step angle along spiral arc length ds = sqrt(r^2 + b^2) * dTheta
        const arcSpeed = Math.hypot(r, b)
        const dTheta = len / Math.max(0.08, arcSpeed)
        const thA = theta
        const thC = theta + dTheta * 0.5
        const thB = theta + dTheta

        const ptAt = (t) => {
          const rr = b * t
          const aa = t + th0
          const x = fx + rr * Math.cos(aa)
          const y = fy + rr * Math.sin(aa)
          return [x / worldW + 0.5, 0.5 - y / worldH]
        }

        const [ua, va] = ptAt(thA)
        const [uc, vc] = ptAt(thC)
        const [ub, vb] = ptAt(thB)

        if (uc >= 0.005 && uc <= 0.995 && vc >= 0.005 && vc <= 0.995) {
          const fc = field.sample(uc, vc)
          if (fc.mask >= 0.14 && (fc.lum >= 0.02 || fc.edge >= 0.1)) {
            const zWave = 0.12 * Math.sin((r / maxR) * Math.PI * 3.0)
            emitWord({
              ua, va, uc, vc, ub, vb,
              h, ph, f: fc,
              delay: clamp(0.06 + (r / maxR) * 0.85 + rnd() * 0.06, 0, 1),
              zBias: zWave,
              upright: true,
              brightnessMul: 1.04,
            })
          }
        }
        theta += dTheta + (0.14 * h) / Math.max(0.08, arcSpeed)
      }
    }

    // 2) Marching Squares Topographic 3D Elevation Terraces
    const gw = Math.min(130, field.w)
    const gh = Math.max(32, Math.round(gw / field.aspect))
    const relGrid = new Float32Array(gw * gh)
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const f = field.sample(x / (gw - 1), y / (gh - 1))
        relGrid[y * gw + x] = f.relief * f.mask
      }
    }

    const levels = [0.16, 0.28, 0.40, 0.52, 0.64, 0.76, 0.88]
    levels.forEach((lvl, li) => {
      const chains = extractIsoContours(relGrid, gw, gh, lvl)
      for (const poly of chains) {
        layPolyline(poly, {
          baseH: stepSp * 0.82,
          gap: 0.1,
          zBias: 0.1 + li * 0.085,
          delayOffset: 0.22 + li * 0.09,
          delaySpan: 0.45,
          minLum: 0.02,
          brightnessMul: 1.18,
          toneWeight: 0.25,
        })
      }
    })
  }

  const attributes = packSculpture(words, rnd, centerY)
  const langs = new Set(words.map((w) => w.lang))

  return {
    attributes,
    count: words.length,
    languages: langs.size,
    bounds: { worldW, worldH, yBase, centerY, maxDim: Math.max(worldW, worldH) },
  }
}

function lerp(a, b, t) {
  return a + (b - a) * t
}

function packSculpture(words, rnd, centerY) {
  const n = words.length
  const A = (k) => new Float32Array(n * k)
  const at = {
    iPos0: A(3),
    iPos1: A(3),
    iTan0: A(3),
    iTan1: A(3),
    iNrm0: A(3),
    iNrm1: A(3),
    iUV: A(4),
    iShape: A(4),
    iFrom: A(4),
    iColor: A(4),
    iMeta: A(4),
    iExtra: A(4),
  }

  for (let i = 0; i < n; i++) {
    const w = words[i]
    w.P0.toArray(at.iPos0, i * 3)
    w.P1.toArray(at.iPos1, i * 3)
    w.T0.toArray(at.iTan0, i * 3)
    w.T1.toArray(at.iTan1, i * 3)
    w.N0.toArray(at.iNrm0, i * 3)
    w.N1.toArray(at.iNrm1, i * 3)
    at.iUV.set(w.uv, i * 4)
    at.iShape.set([w.len, w.h, w.cx, w.cb], i * 4)

    // Drifts in from surrounding darkness (mostly sides & subtly behind/above)
    const az = rnd() * Math.PI * 2
    const el = (rnd() - 0.32) * 1.15
    const rad = 1.6 + rnd() * 3.4
    at.iFrom.set([
      Math.cos(az) * Math.cos(el) * rad,
      Math.sin(el) * rad + (w.P0.y < centerY * 0.4 ? 0.6 : 0),
      Math.sin(az) * Math.cos(el) * rad + 0.5,
      w.delay,
    ], i * 4)

    at.iColor.set([w.r, w.g, w.b, rnd()], i * 4)
    at.iMeta.set([0, w.sway, w.relief, w.edge], i * 4)
    at.iExtra.set([w.cb, w.lum, w.edge, w.relief], i * 4)
  }

  return at
}
