# Language of Love (Image Converter)

Turn any image into a 3D piece made entirely out of sentences saying "I love you" in 117 languages.

There is no hidden image plane or mesh behind the text. The app reads brightness, edges, and contours from the image you provide, then places thousands of bent 3D sentence quads above a dark reflective floor.

## Run

```bash
npm start      # install packages and open the app
npm run dev    # start the Vite dev server
npm run build  # build to dist/
```

## Using it

1. Drop an image anywhere on the page, click **Upload Image**, or paste (`Ctrl+V`) from your clipboard. You can also try the built-in samples (Rose, Heart, Portrait).
2. Pick a layout mode in the right panel:
   - **Contour Flow** follows edges and curves in your image.
   - **Portrait Bands** draws horizontal text rows weighted by brightness.
   - **3D Depth Relief** builds a spiral and layered elevation contours.
3. Adjust color palette, 3D relief depth, sentence density, scale, and background cutout as needed.
4. Drag to orbit and scroll to zoom once the intro animation finishes. Press **R** to replay or **H** to hide the UI.
5. Use **Save PNG** for a screenshot or **Export HTML** to download a standalone interactive copy of your piece.

## Project structure

```text
src/
  App.jsx                         app state, image loading, font/atlas setup
  components/
    Experience.jsx                scene setup, lights, bloom, timeline
    TypographyArtwork.jsx         instanced sentence geometry and shaders
    StudioOverlay.jsx             right-side glass control panel and drop overlay
    ReflectiveFloor.jsx           mirror floor and contact shadow
    ParticleSystem.jsx            floating background dust motes
    CameraController.jsx          intro camera path and OrbitControls
  animations/growthTimeline.js    GSAP reveal and camera timing
  shaders/wordShaders.js          GLSL shaders for arrival, 3D relief, and colors
  utils/
    imageAnalyzer.js              Sobel edges, contour tangents, relief depth map
    imageSculpture.js             sentence placement for all three layout modes
    sampleImages.js               starter procedural images
    exportHtml.js                 builds downloadable standalone WebGL2 HTML
    languageData.json             117 translations
    textAtlas.js / fonts.js       renders shaped scripts into a texture atlas
tools/build_fonts.py              re-subsets Noto/Cormorant fonts from languageData.json
```

## Why a texture atlas instead of troika-three-text

Troika does not run full OpenType shaping for several Indic and Southeast Asian scripts (such as Hindi, Bengali, Tamil, Telugu, Khmer, and Burmese). Rendering each phrase once through the browser canvas into a texture atlas keeps every script shaped properly while drawing the whole scene in two instanced passes.
