import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import languages from './utils/languageData.json'
import { loadFonts } from './utils/fonts'
import { buildAtlas } from './utils/textAtlas'
import { analyzeImage, loadImageFromFile } from './utils/imageAnalyzer'
import { buildImageSculpture } from './utils/imageSculpture'
import { SAMPLE_PRESETS } from './utils/sampleImages'
import { generateStandaloneHtml } from './utils/exportHtml'
import Experience from './components/Experience'
import StudioOverlay from './components/StudioOverlay'

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function App() {
  const [atlas, setAtlas] = useState(null)
  const [sourceEl, setSourceEl] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [activePresetId, setActivePresetId] = useState('rose')
  const [imageName, setImageName] = useState('Velvet Rose')

  const [mode, setMode] = useState('contour')
  const [paletteMode, setPaletteMode] = useState(0)
  const [reliefDepth, setReliefDepth] = useState(0.9)
  const [density, setDensity] = useState(() =>
    Math.min(window.innerWidth, window.innerHeight) < 700 ? 0.75 : 1.05
  )
  const [textScale, setTextScale] = useState(1.0)
  const [brightness, setBrightness] = useState(1.08)
  const [bgMode, setBgMode] = useState('auto')
  const [bgThreshold, setBgThreshold] = useState(0.14)

  const [pacing, setPacing] = useState('cinema')
  const [nextSpeed, setNextSpeed] = useState('cinema')
  const [autoRotate, setAutoRotate] = useState(true)
  const [resetSignal, setResetSignal] = useState(0)
  const [playId, setPlayId] = useState(0)
  const [uiHidden, setUiHidden] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [building, setBuilding] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [sculpture, setSculpture] = useState(null)

  const snapshotGetterRef = useRef(null)
  const dragDepthRef = useRef(0)

  // 1) Load 38 subsetted Noto / Cormorant fonts & build 117-language glyph atlas once
  useEffect(() => {
    let alive = true
    loadFonts().then((stacks) => {
      if (!alive) return
      const built = buildAtlas(languages, stacks)
      setAtlas(built)

      const preset = SAMPLE_PRESETS[0]
      const canvas = preset.build()
      setSourceEl(canvas)
      setPreviewUrl(canvas.toDataURL('image/png'))
      setActivePresetId(preset.id)
      setImageName(preset.label)
    })
    return () => { alive = false }
  }, [])

  // 2) Rebuild 3D typographic sculpture whenever image, mode, density, textScale or background cutout changes
  useEffect(() => {
    if (!atlas || !sourceEl) return
    setBuilding(true)
    const timer = setTimeout(() => {
      const t0 = performance.now()
      const field = analyzeImage(sourceEl, { maxDim: 280, bgMode, bgThreshold })
      const built = buildImageSculpture(atlas.entries, field, {
        mode,
        density,
        textScale,
        seed: 17,
      })
      console.info(
        `[love-words] ${built.count} sentences · ${built.languages} languages · mode=${mode} · ${(performance.now() - t0) | 0} ms`
      )
      setSculpture(built)
      setBuilding(false)
    }, 30)
    return () => clearTimeout(timer)
  }, [atlas, sourceEl, mode, density, textScale, bgMode, bgThreshold])

  const loadPreset = useCallback((id) => {
    const preset = SAMPLE_PRESETS.find((p) => p.id === id)
    if (!preset) return
    const canvas = preset.build()
    setSourceEl(canvas)
    setPreviewUrl(canvas.toDataURL('image/png'))
    setActivePresetId(preset.id)
    setImageName(preset.label)
    setNextSpeed(pacing === 'instant' ? 'instant' : 'fast')
  }, [pacing])

  const handleFile = useCallback(async (file) => {
    const isImage = file && (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|svg|avif)$/i.test(file.name))
    if (!isImage) return
    try {
      const img = await loadImageFromFile(file)
      const c = document.createElement('canvas')
      const s = Math.min(1, 160 / Math.max(img.naturalWidth, img.naturalHeight))
      c.width = Math.max(1, Math.round(img.naturalWidth * s))
      c.height = Math.max(1, Math.round(img.naturalHeight * s))
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)

      setPreviewUrl(c.toDataURL('image/jpeg', 0.85))
      setSourceEl(img)
      setActivePresetId('')
      setImageName(file.name.replace(/\.[^.]+$/, '') || 'Uploaded Image')
      setNextSpeed(pacing)
    } catch (err) {
      console.error('Failed to load image:', err)
    }
  }, [pacing])

  // Keyboard shortcuts + Clipboard paste + Window drag & drop
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
      if (e.key === 'r' || e.key === 'R') {
        setNextSpeed(pacing === 'instant' ? 'cinema' : pacing)
        setPlayId((n) => n + 1)
      } else if (e.key === 'h' || e.key === 'H') {
        setUiHidden((v) => !v)
      }
    }
    const onPaste = (e) => {
      const items = e.clipboardData?.items
      if (!items) return
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile()
          if (f) handleFile(f)
          break
        }
      }
    }
    const onDragEnter = (e) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault()
        dragDepthRef.current += 1
        setIsDragging(true)
      }
    }
    const onDragOver = (e) => {
      if (e.dataTransfer?.types?.includes('Files')) e.preventDefault()
    }
    const onDragLeave = () => {
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
      if (dragDepthRef.current === 0) setIsDragging(false)
    }
    const onDrop = (e) => {
      e.preventDefault()
      dragDepthRef.current = 0
      setIsDragging(false)
      const f = e.dataTransfer?.files?.[0]
      if (f) handleFile(f)
    }

    window.addEventListener('keydown', onKey)
    window.addEventListener('paste', onPaste)
    window.addEventListener('dragenter', onDragEnter)
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('paste', onPaste)
      window.removeEventListener('dragenter', onDragEnter)
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [handleFile, pacing])

  const handleModeChange = (m) => {
    setNextSpeed(pacing === 'instant' ? 'instant' : 'fast')
    setMode(m)
  }

  const handleInstantTuning = (setter) => (val) => {
    setNextSpeed('instant')
    setter(val)
  }

  const handleReplay = () => {
    setNextSpeed(pacing === 'instant' ? 'cinema' : pacing)
    setPlayId((n) => n + 1)
  }

  const handleExportPng = () => {
    const getUrl = snapshotGetterRef.current
    if (!getUrl) return
    const dataUrl = getUrl()
    const a = document.createElement('a')
    a.href = dataUrl
    a.download = `${imageName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-love-words.png`
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  const handleExportHtml = async () => {
    if (!atlas || !sculpture || exporting) return
    setExporting(true)
    try {
      const html = await generateStandaloneHtml({
        atlas,
        sculpture,
        reliefDepth,
        paletteMode,
        brightness,
        title: `${imageName} — The Language of Love`,
      })
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
      downloadBlob(blob, `${imageName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-love-words.html`)
    } catch (err) {
      console.error('Export failed:', err)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="app-shell">
      <Canvas
        dpr={[1, 2]}
        gl={{ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
        camera={{ fov: 38, near: 0.05, far: 250, position: [3, 3.5, 11] }}
      >
        {atlas && sculpture && (
          <Experience
            key={playId}
            atlas={atlas}
            sculpture={sculpture}
            playId={playId}
            speed={nextSpeed}
            reliefDepth={reliefDepth}
            paletteMode={paletteMode}
            brightness={brightness}
            bloomIntensity={0.36}
            autoRotate={autoRotate}
            resetSignal={resetSignal}
            onRegisterSnapshot={(fn) => { snapshotGetterRef.current = fn }}
          />
        )}
      </Canvas>

      <StudioOverlay
        uiHidden={uiHidden}
        onToggleUi={() => setUiHidden((v) => !v)}
        isDragging={isDragging}
        sculpture={sculpture}
        previewUrl={previewUrl}
        activePresetId={activePresetId}
        imageName={imageName}
        building={building}
        exporting={exporting}
        mode={mode}
        onModeChange={handleModeChange}
        paletteMode={paletteMode}
        onPaletteChange={setPaletteMode}
        reliefDepth={reliefDepth}
        onReliefChange={setReliefDepth}
        density={density}
        onDensityChange={handleInstantTuning(setDensity)}
        textScale={textScale}
        onTextScaleChange={handleInstantTuning(setTextScale)}
        brightness={brightness}
        onBrightnessChange={setBrightness}
        bgMode={bgMode}
        onBgModeChange={handleInstantTuning(setBgMode)}
        bgThreshold={bgThreshold}
        onBgThresholdChange={handleInstantTuning(setBgThreshold)}
        pacing={pacing}
        onPacingChange={(p) => {
          setPacing(p)
          setNextSpeed(p)
        }}
        autoRotate={autoRotate}
        onToggleAutoRotate={() => setAutoRotate((v) => !v)}
        onReplay={handleReplay}
        onResetCamera={() => setResetSignal((n) => n + 1)}
        onSelectFile={handleFile}
        onSelectPreset={loadPreset}
        onExportPng={handleExportPng}
        onExportHtml={handleExportHtml}
      />
    </div>
  )
}
