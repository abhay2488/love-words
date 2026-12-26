import gsap from 'gsap'

/**
 * Choreographs the typographic arrival, 3D relief emergence, and camera reveal.
 * Supports three pacing modes:
 *   - 'cinema'  (~16 s): dramatic dark-void assembly, sweeping orbit, then mirror reveal
 *   - 'fast'    (~4.5 s): snappy re-assembly when changing image or layout mode
 *   - 'instant' (0 s): immediate sculpted view for rapid tuning
 */
export function createGrowthTimeline(u, cam, { speed = 'cinema', bounds, reliefRef, preserveCam = false, onComplete } = {}) {
  const maxDim = bounds?.maxDim || 6.4
  const centerY = bounds?.centerY || 3.65
  const revealDist = Math.max(8.5, maxDim * 1.72)

  if (speed === 'instant') {
    u.uAssemble.value = 1
    u.uReliefFactor.value = 1
    u.uRelief.value = reliefRef.current
    u.uSway.value = 1
    u.uDust.value = 1
    if (!preserveCam) {
      Object.assign(cam, { radius: revealDist, az: 14, el: 6.5, ty: centerY * 0.84 })
    }
    if (onComplete) onComplete()
    return gsap.timeline()
  }

  const s = speed === 'fast' ? 0.28 : 1.0

  u.uAssemble.value = 0
  u.uReliefFactor.value = 0.14
  u.uRelief.value = reliefRef.current * 0.14
  u.uSway.value = 0
  u.uDust.value = 0

  if (speed === 'fast') {
    Object.assign(cam, { radius: revealDist * 0.92, az: -16, el: 9.5, ty: centerY * 0.88 })
  } else {
    Object.assign(cam, { radius: revealDist * 0.56, az: -38, el: 14, ty: centerY * 1.04 })
  }

  const tl = gsap.timeline({ defaults: { lazy: false }, onComplete })
  tl.to(u.uDust, { value: 1, duration: 2.5 * s, ease: 'sine.out' }, 0)
    .to(u.uAssemble, { value: 1, duration: 11.5 * s, ease: 'sine.inOut' }, 0.25 * s)
    .to(u.uReliefFactor, {
      value: 1,
      duration: 6.5 * s,
      ease: 'sine.inOut',
      onUpdate: () => { u.uRelief.value = u.uReliefFactor.value * reliefRef.current },
    }, 6.5 * s)
    .to(u.uSway, { value: 1, duration: 3.0 * s, ease: 'sine.inOut' }, 11.5 * s)

  if (speed === 'cinema') {
    tl.to(cam, { radius: revealDist * 0.72, az: -14, el: 16, ty: centerY, duration: 5.5, ease: 'sine.inOut' }, 0)
      .to(cam, { radius: revealDist * 0.86, az: 24, el: 12, ty: centerY * 0.94, duration: 5.5, ease: 'sine.inOut' }, 5.5)
      .to(cam, { radius: revealDist, az: 14, el: 6.5, ty: centerY * 0.84, duration: 5.0, ease: 'sine.inOut' }, 11.0)
  } else {
    tl.to(cam, { radius: revealDist, az: 14, el: 6.5, ty: centerY * 0.84, duration: 4.5, ease: 'sine.inOut' }, 0)
  }

  return tl
}
