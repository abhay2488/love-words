import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'

const DEG = Math.PI / 180

/**
 * Scripted cinematography during assembly, then smoothly hands off to OrbitControls.
 * Also supports resetting camera cleanly to the artwork's aspect-aware reveal framing.
 */
export default function CameraController({ cam, bounds, free, autoRotate, resetSignal }) {
  const { camera, size } = useThree()
  const controls = useRef()
  const target = useRef(new THREE.Vector3(0, bounds?.centerY ? bounds.centerY * 0.84 : 3.1, 0))
  const view = useMemo(() => new URLSearchParams(window.location.search).get('view')?.split(',').map(Number), [])

  const frameCamera = (radius, azDeg, elDeg, ty) => {
    target.current.set(0, ty, 0)
    const aspect = size.width / Math.max(1, size.height)
    const r = radius / Math.min(1, aspect * 0.92)
    const az = azDeg * DEG
    const el = elDeg * DEG
    camera.position.set(
      r * Math.cos(el) * Math.sin(az),
      Math.max(0.35, ty + r * Math.sin(el)),
      r * Math.cos(el) * Math.cos(az)
    )
    camera.lookAt(target.current)
  }

  useFrame(() => {
    if (free) return
    if (view) Object.assign(cam, { radius: view[0], az: view[1], el: view[2], ty: view[3] })
    frameCamera(cam.radius, cam.az, cam.el, cam.ty)
  })

  useEffect(() => {
    if (free && controls.current) {
      controls.current.target.copy(target.current)
      controls.current.update()
    }
  }, [free])

  useEffect(() => {
    if (resetSignal === 0) return
    const maxDim = bounds?.maxDim || 6.4
    const centerY = bounds?.centerY || 3.65
    const revealDist = Math.max(8.5, maxDim * 1.72)
    frameCamera(revealDist, 14, 6.5, centerY * 0.84)
    if (controls.current) {
      controls.current.target.copy(target.current)
      controls.current.update()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetSignal])

  return (
    <OrbitControls
      ref={controls}
      enabled={free}
      enableDamping
      dampingFactor={0.06}
      autoRotate={free && autoRotate}
      autoRotateSpeed={0.35}
      minDistance={2.2}
      maxDistance={34}
      maxPolarAngle={Math.PI / 2 - 0.03}
      enablePan
    />
  )
}
