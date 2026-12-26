import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import TypographyArtwork from './TypographyArtwork'
import ReflectiveFloor from './ReflectiveFloor'
import ParticleSystem from './ParticleSystem'
import CameraController from './CameraController'
import { createGrowthTimeline } from '../animations/growthTimeline'

function Lighting() {
  return (
    <>
      <ambientLight intensity={1} color="#ffe6ee" />
      <pointLight position={[3, 8, 5]} intensity={40} distance={30} color="#ffb3c8" />
      <spotLight position={[-6, 10, -4]} angle={0.5} penumbra={1} intensity={60} color="#ffe2b8" />
    </>
  )
}

export default function Experience({
  atlas,
  sculpture,
  playId,
  speed,
  reliefDepth,
  paletteMode,
  brightness,
  bloomIntensity,
  autoRotate,
  resetSignal,
  onRegisterSnapshot,
}) {
  const [free, setFree] = useState(false)
  const { gl } = useThree()
  const hasShownRef = useRef(false)
  const tlRef = useRef(null)
  const speedRef = useRef(speed)
  speedRef.current = speed

  const reliefRef = useRef(reliefDepth)
  reliefRef.current = reliefDepth

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAssemble: { value: 0 },
      uRelief: { value: reliefDepth },
      uReliefFactor: { value: 1 },
      uSway: { value: 0 },
      uDust: { value: 0 },
      uPaletteMode: { value: paletteMode },
      uBrightness: { value: brightness },
    }),
    // Stable uniforms object avoids recompiling shaders or resetting particle dust on slider drags
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  useEffect(() => {
    uniforms.uRelief.value = uniforms.uReliefFactor.value * reliefDepth
  }, [uniforms, reliefDepth])

  useEffect(() => {
    uniforms.uPaletteMode.value = paletteMode
  }, [uniforms, paletteMode])

  useEffect(() => {
    uniforms.uBrightness.value = brightness
  }, [uniforms, brightness])

  useEffect(() => {
    if (!onRegisterSnapshot) return
    onRegisterSnapshot(() => gl.domElement.toDataURL('image/png'))
  }, [gl, onRegisterSnapshot])

  const cam = useMemo(() => ({ radius: 12, az: 14, el: 6.5, ty: 3.1 }), [])

  useLayoutEffect(() => {
    const curSpeed = speedRef.current
    const preserveCam = curSpeed === 'instant' && hasShownRef.current
    if (!preserveCam) setFree(false)
    const tl = createGrowthTimeline(uniforms, cam, {
      speed: curSpeed,
      bounds: sculpture.bounds,
      reliefRef,
      preserveCam,
      onComplete: () => {
        hasShownRef.current = true
        setFree(true)
      },
    })
    tlRef.current = tl
    const q = new URLSearchParams(window.location.search)
    const seek = Number(q.get('seek'))
    if (seek && playId === 0) {
      tl.seek(seek)
      if (q.has('pause')) tl.pause()
    }
    return () => {
      tl.kill()
      tlRef.current = null
    }
  }, [uniforms, cam, playId, sculpture])

  useEffect(() => {
    if (speed === 'instant' && tlRef.current && tlRef.current.progress() < 1) {
      tlRef.current.progress(1)
    }
  }, [speed])

  useFrame((_, dt) => {
    uniforms.uTime.value += Math.min(dt, 0.05)
  })

  return (
    <>
      <color attach="background" args={['#070306']} />
      <fogExp2 attach="fog" args={['#070306', 0.028]} />
      <Lighting />
      <TypographyArtwork atlas={atlas} sculpture={sculpture} uniforms={uniforms} />
      <ParticleSystem uniforms={uniforms} />
      <ReflectiveFloor />
      <CameraController
        cam={cam}
        bounds={sculpture.bounds}
        free={free}
        autoRotate={autoRotate}
        resetSignal={resetSignal}
      />
      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur luminanceThreshold={0.84} luminanceSmoothing={0.22} intensity={bloomIntensity} radius={0.62} />
        <Vignette eskil={false} offset={0.28} darkness={0.58} />
      </EffectComposer>
    </>
  )
}
