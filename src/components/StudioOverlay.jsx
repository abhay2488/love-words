import { useRef, useState } from 'react'
import { SAMPLE_PRESETS } from '../utils/sampleImages'

const MODES = [
  { id: 'contour', label: 'Contour Flow', desc: 'Sentences hug edges & curves' },
  { id: 'bands', label: 'Portrait Bands', desc: 'Calligraphic tonal rows' },
  { id: 'relief', label: '3D Depth Relief', desc: 'Spiral bloom & 3D terraces' },
]

const PALETTES = [
  { id: 0, label: 'Original', swatch: 'linear-gradient(135deg, #ff9ebb, #8cd8f8, #ffe0a8)' },
  { id: 1, label: 'Rose & Gold', swatch: 'linear-gradient(135deg, #8b1240, #ef5d8c, #fbedc8)' },
  { id: 2, label: 'Blush Blend', swatch: 'linear-gradient(135deg, #c92665, #f79ab7, #f5dec6)' },
  { id: 3, label: 'Champagne', swatch: 'linear-gradient(135deg, #4b2b33, #dfc096, #fff4e0)' },
]

const BG_MODES = [
  { id: 'auto', label: 'Auto' },
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'none', label: 'All' },
]

const PACINGS = [
  { id: 'cinema', label: 'Cinema' },
  { id: 'fast', label: 'Fast' },
  { id: 'instant', label: 'Instant' },
]

function GlassSlider({ label, display, min, max, step, value, onChange }) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))
  return (
    <label className="glass-slider-row">
      <div className="slider-meta">
        <span className="slider-label">{label}</span>
        <span className="slider-val">{display}</span>
      </div>
      <div className="glass-range-wrap" style={{ '--pct': `${pct}%` }}>
        <div className="glass-range-track">
          <div className="glass-range-fill" />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
        />
      </div>
    </label>
  )
}

function ModeGlyph({ id }) {
  if (id === 'contour') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="M4 17c4-8 12-8 16 0" />
        <path d="M6 12c3-5.5 9-5.5 12 0" opacity="0.7" />
        <path d="M8.5 7.5c2-2.8 5-2.8 7 0" opacity="0.45" />
      </svg>
    )
  }
  if (id === 'bands') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <line x1="4" y1="6.5" x2="20" y2="6.5" />
        <line x1="6" y1="12" x2="18" y2="12" opacity="0.78" />
        <line x1="4" y1="17.5" x2="20" y2="17.5" opacity="0.55" />
      </svg>
    )
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <circle cx="12" cy="12" r="8" opacity="0.45" />
      <circle cx="12" cy="12" r="4.8" opacity="0.75" />
      <circle cx="12" cy="12" r="1.8" fill="currentColor" />
    </svg>
  )
}

export default function StudioOverlay({
  uiHidden,
  onToggleUi,
  isDragging,
  sculpture,
  previewUrl,
  activePresetId,
  imageName,
  building,
  exporting,
  mode,
  onModeChange,
  paletteMode,
  onPaletteChange,
  reliefDepth,
  onReliefChange,
  density,
  onDensityChange,
  textScale,
  onTextScaleChange,
  brightness,
  onBrightnessChange,
  bgMode,
  onBgModeChange,
  bgThreshold,
  onBgThresholdChange,
  pacing,
  onPacingChange,
  autoRotate,
  onToggleAutoRotate,
  onReplay,
  onResetCamera,
  onSelectFile,
  onSelectPreset,
  onExportPng,
  onExportHtml,
}) {
  const fileRef = useRef(null)
  const [panelOpen, setPanelOpen] = useState(true)

  const triggerUpload = () => fileRef.current?.click()

  return (
    <>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onSelectFile(f)
          e.target.value = ''
        }}
      />

      {isDragging && (
        <div className="drop-veil">
          <div className="drop-card liquid-glass">
            <div className="drop-ring" />
            <p className="drop-title">Drop your image</p>
            <p className="drop-sub">Every contour &amp; tone will be woven from &ldquo;I love you&rdquo; in 117 languages</p>
          </div>
        </div>
      )}

      {uiHidden ? (
        <button className="hud-restore liquid-pill" onClick={onToggleUi} title="Show controls (H)">
          Show Studio (H)
        </button>
      ) : (
        <div className="studio-root">
          {/* Top Bar */}
          <header className="top-bar">
            <div className="brand-pill liquid-glass">
              {previewUrl && <img src={previewUrl} alt={imageName} className="thumb-mini" />}
              <div className="brand-text">
                <span className="brand-title">The Language of Love</span>
                <span className="brand-meta">
                  {building
                    ? 'Weaving 117 languages…'
                    : sculpture
                      ? `${sculpture.count.toLocaleString()} sentences · ${sculpture.languages} languages`
                      : 'Loading 117 scripts…'}
                </span>
              </div>
            </div>

            <div className="top-actions">
              <button className="liquid-btn-accent" onClick={triggerUpload}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
                Upload Image
              </button>
              <button className="liquid-pill" onClick={onReplay} title="Replay arrival animation (R)">
                Replay (R)
              </button>
              <button className="liquid-pill" onClick={() => setPanelOpen((v) => !v)}>
                {panelOpen ? 'Minimize' : 'Studio'}
              </button>
              <button className="liquid-pill" onClick={onToggleUi} title="Hide all UI (H)">
                Hide (H)
              </button>
            </div>
          </header>

          {/* Right Panel — iOS Liquid Glass Dock */}
          {panelOpen && (
            <aside className="studio-dock liquid-glass">
              <div className="dock-glint" aria-hidden="true" />
              <div className="dock-scroll">
                {/* Source & Samples */}
              <section className="glass-group">
                <div className="section-head">
                  <span>Source Image</span>
                  <span className="section-note">{imageName}</span>
                </div>

                <button className="glass-dropzone" onClick={triggerUpload}>
                  <span className="dz-icon" aria-hidden="true">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="3" width="18" height="18" rx="5" />
                      <circle cx="8.5" cy="8.5" r="1.5" />
                      <path d="M21 15l-5-5L5 21" />
                    </svg>
                  </span>
                  <span>Choose file, drag &amp; drop, or Ctrl+V</span>
                </button>

                <div className="preset-grid">
                  {SAMPLE_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      className={`glass-chip ${activePresetId === p.id ? 'active' : ''}`}
                      onClick={() => onSelectPreset(p.id)}
                    >
                      {p.label.replace('Luminous ', '').replace('Moonlit ', '').replace('Velvet ', '')}
                    </button>
                  ))}
                </div>
              </section>

              {/* Typographic Style */}
              <section className="glass-group">
                <div className="section-head">
                  <span>Typographic Style</span>
                </div>
                <div className="mode-list">
                  {MODES.map((m) => (
                    <button
                      key={m.id}
                      className={`glass-mode-tile ${mode === m.id ? 'active' : ''}`}
                      onClick={() => onModeChange(m.id)}
                    >
                      <span className="mode-glyph">
                        <ModeGlyph id={m.id} />
                      </span>
                      <span className="mode-copy">
                        <span className="mode-name">{m.label}</span>
                        <span className="mode-desc">{m.desc}</span>
                      </span>
                      <span className="mode-dot" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </section>

              {/* Color Palette */}
              <section className="glass-group">
                <div className="section-head">
                  <span>Color Palette</span>
                </div>
                <div className="palette-grid">
                  {PALETTES.map((p) => (
                    <button
                      key={p.id}
                      className={`glass-palette-pill ${paletteMode === p.id ? 'active' : ''}`}
                      onClick={() => onPaletteChange(p.id)}
                    >
                      <span className="swatch" style={{ background: p.swatch }} />
                      <span>{p.label}</span>
                    </button>
                  ))}
                </div>
              </section>

              {/* Sculpture Tuning */}
              <section className="glass-group">
                <div className="section-head">
                  <span>3D Sculpture Tuning</span>
                </div>

                <div className="sliders-stack">
                  <GlassSlider
                    label="3D Relief Depth"
                    display={reliefDepth.toFixed(2)}
                    min={0}
                    max={1.8}
                    step={0.05}
                    value={reliefDepth}
                    onChange={onReliefChange}
                  />
                  <GlassSlider
                    label="Sentence Density"
                    display={`${density.toFixed(2)}×`}
                    min={0.55}
                    max={1.65}
                    step={0.05}
                    value={density}
                    onChange={onDensityChange}
                  />
                  <GlassSlider
                    label="Sentence Scale"
                    display={`${textScale.toFixed(2)}×`}
                    min={0.65}
                    max={1.45}
                    step={0.05}
                    value={textScale}
                    onChange={onTextScaleChange}
                  />
                  <GlassSlider
                    label="Luminance Glow"
                    display={brightness.toFixed(2)}
                    min={0.7}
                    max={1.5}
                    step={0.05}
                    value={brightness}
                    onChange={onBrightnessChange}
                  />
                </div>

                <div className="sub-row-head">Background Cutout</div>
                <div className="glass-segmented">
                  {BG_MODES.map((b) => (
                    <button
                      key={b.id}
                      className={bgMode === b.id ? 'active' : ''}
                      onClick={() => onBgModeChange(b.id)}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>

                {(bgMode === 'dark' || bgMode === 'light') && (
                  <GlassSlider
                    label="Cutoff Threshold"
                    display={`${Math.round(bgThreshold * 100)}%`}
                    min={0.03}
                    max={0.45}
                    step={0.01}
                    value={bgThreshold}
                    onChange={onBgThresholdChange}
                  />
                )}
              </section>

              {/* Playback & Export */}
              <section className="glass-group">
                <div className="section-head">
                  <span>Playback &amp; Export</span>
                </div>

                <div className="glass-segmented">
                  {PACINGS.map((p) => (
                    <button
                      key={p.id}
                      className={pacing === p.id ? 'active' : ''}
                      onClick={() => onPacingChange(p.id)}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="switch-row">
                  <span className="switch-label">Auto-Orbit</span>
                  <div className="switch-actions">
                    <button className="glass-mini-btn" onClick={onResetCamera}>
                      Reset View
                    </button>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={autoRotate}
                      className={`ios-switch ${autoRotate ? 'on' : ''}`}
                      onClick={onToggleAutoRotate}
                      title="Toggle Auto-Orbit"
                    >
                      <span className="ios-switch-thumb" />
                    </button>
                  </div>
                </div>

                <div className="export-grid">
                  <button className="glass-export-btn" onClick={onExportPng}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    Save PNG
                  </button>
                  <button className="glass-export-btn primary" onClick={onExportHtml} disabled={exporting}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="16 18 22 12 16 6" />
                      <polyline points="8 6 2 12 8 18" />
                    </svg>
                    {exporting ? 'Packaging…' : 'Export HTML'}
                  </button>
                </div>
              </section>
              </div>
            </aside>
          )}

          <div className="bottom-hint">
            {sculpture?.count === 0
              ? 'No foreground pixels visible — lower Cutoff Threshold or switch Background Cutout to Auto'
              : <>Drag to orbit · Scroll to zoom · Drop any image or press <b>R</b> to replay</>}
          </div>
        </div>
      )}
    </>
  )
}
