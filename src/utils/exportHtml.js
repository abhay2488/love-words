// Packages the current 117-language typographic atlas + packed 3D instance buffers into
// a zero-dependency, offline-ready standalone HTML artwork with interactive WebGL2 orbit & replay.

const ATTR_LAYOUT = [
  ['iPos0', 3],
  ['iPos1', 3],
  ['iTan0', 3],
  ['iTan1', 3],
  ['iNrm0', 3],
  ['iNrm1', 3],
  ['iUV', 4],
  ['iShape', 4],
  ['iFrom', 4],
  ['iColor', 4],
  ['iMeta', 4],
  ['iExtra', 4],
]

function uint8ToBase64(bytes) {
  const CHUNK = 0x8000
  let bin = ''
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK))
  }
  return btoa(bin)
}

async function gzipBytes(uint8) {
  if (typeof CompressionStream === 'undefined') {
    return { data: uint8ToBase64(uint8), gzip: false }
  }
  const cs = new CompressionStream('gzip')
  const writer = cs.writable.getWriter()
  writer.write(uint8)
  writer.close()
  const buf = await new Response(cs.readable).arrayBuffer()
  return { data: uint8ToBase64(new Uint8Array(buf)), gzip: true }
}

export async function generateStandaloneHtml({
  atlas,
  sculpture,
  reliefDepth,
  paletteMode,
  brightness,
  title = 'Language of Love — Image Sculpture',
}) {
  const count = sculpture.count
  const floatsPerInst = 42
  const packed = new Float32Array(count * floatsPerInst)
  let offset = 0
  for (const [name, size] of ATTR_LAYOUT) {
    const arr = sculpture.attributes[name]
    packed.set(arr, offset)
    offset += count * size
  }

  const { data: bufB64, gzip } = await gzipBytes(new Uint8Array(packed.buffer))
  const atlasDataUrl = atlas.canvas.toDataURL('image/png')

  const config = {
    count,
    gzip,
    atlasW: atlas.canvas.width,
    atlasH: atlas.canvas.height,
    reliefDepth,
    paletteMode,
    brightness,
    bounds: sculpture.bounds,
    languages: sculpture.languages,
  }

  const safeTitle = String(title).replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]))

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${safeTitle}</title>
<style>
  html, body { margin: 0; height: 100%; background: #070306; overflow: hidden; font-family: system-ui, -apple-system, Segoe UI, sans-serif; color: #fde8ef; }
  canvas { display: block; width: 100%; height: 100%; touch-action: none; }
  .hud { position: fixed; left: 18px; bottom: 18px; display: flex; gap: 8px; align-items: center; padding: 8px 12px; border-radius: 999px; background: rgba(16, 7, 13, 0.72); border: 1px solid rgba(255, 198, 218, 0.18); backdrop-filter: blur(12px); font-size: 12px; transition: opacity 0.3s; }
  .hud.hidden { opacity: 0; pointer-events: none; }
  .hud button { background: rgba(255, 192, 215, 0.12); color: #ffe6ef; border: 1px solid rgba(255, 192, 215, 0.25); border-radius: 999px; padding: 5px 11px; cursor: pointer; font-size: 11.5px; }
  .hud button:hover { background: rgba(255, 192, 215, 0.24); }
  .meta { opacity: 0.75; margin-right: 4px; }
</style>
</head>
<body>
<canvas id="c"></canvas>
<div class="hud" id="hud">
  <span class="meta">${config.count.toLocaleString()} sentences &middot; ${config.languages} languages</span>
  <button id="replay">Replay (R)</button>
  <button id="orbit">Auto-Orbit: On</button>
  <button id="hide">Hide (H)</button>
</div>
<script>
(async function () {
  const CFG = ${JSON.stringify(config)};
  const ATLAS_URL = ${JSON.stringify(atlasDataUrl)};
  const BUF_B64 = ${JSON.stringify(bufB64)};

  const canvas = document.getElementById('c');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) { document.body.innerHTML = '<p style="padding:2rem">WebGL2 is required to view this artwork.</p>'; return; }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
    canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
  }
  window.addEventListener('resize', resize);
  resize();

  async function decodeBuffer() {
    const bin = atob(BUF_B64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (!CFG.gzip) return new Float32Array(bytes.buffer);
    const ds = new DecompressionStream('gzip');
    const w = ds.writable.getWriter();
    w.write(bytes);
    w.close();
    const out = await new Response(ds.readable).arrayBuffer();
    return new Float32Array(out);
  }

  function loadImg(url) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = url;
    });
  }

  const [floats, atlasImg] = await Promise.all([decodeBuffer(), loadImg(ATLAS_URL)]);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasImg);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function link(vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }

  const VS = \`#version 300 es
  precision highp float;
  layout(location=0) in vec3 position;
  layout(location=1) in vec2 uv;
  layout(location=2) in vec3 iPos0;
  layout(location=3) in vec3 iPos1;
  layout(location=4) in vec3 iTan0;
  layout(location=5) in vec3 iTan1;
  layout(location=6) in vec3 iNrm0;
  layout(location=7) in vec3 iNrm1;
  layout(location=8) in vec4 iUV;
  layout(location=9) in vec4 iShape;
  layout(location=10) in vec4 iFrom;
  layout(location=11) in vec4 iColor;
  layout(location=12) in vec4 iMeta;
  layout(location=13) in vec4 iExtra;

  uniform mat4 uView, uProj;
  uniform vec3 uCamPos;
  uniform float uTime, uAssemble, uRelief, uSway, uPaletteMode, uBrightness, uMirror;

  out vec2 vUv;
  out vec4 vRect;
  out vec3 vColor;
  out float vVis, vFly;

  mat3 rotZX(float az, float ax) {
    float cz = cos(az), sz = sin(az), cx = cos(ax), sx = sin(ax);
    return mat3(cz, sz, 0., -sz, cz, 0., 0., 0., 1.) * mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx);
  }
  vec3 rosePalette(float t, float edge) {
    vec3 c0 = vec3(0.247, 0.024, 0.098), c1 = vec3(0.486, 0.059, 0.220), c2 = vec3(0.749, 0.122, 0.361);
    vec3 c3 = vec3(0.894, 0.318, 0.498), c4 = vec3(0.961, 0.580, 0.694), c5 = vec3(0.988, 0.839, 0.875);
    vec3 col = c0;
    col = mix(col, c1, smoothstep(0.00, 0.20, t));
    col = mix(col, c2, smoothstep(0.20, 0.42, t));
    col = mix(col, c3, smoothstep(0.42, 0.64, t));
    col = mix(col, c4, smoothstep(0.64, 0.84, t));
    col = mix(col, c5, smoothstep(0.84, 1.00, t));
    return mix(col, vec3(0.949, 0.851, 0.749), clamp(edge * 0.48 * smoothstep(0.45, 0.95, t), 0.0, 0.58));
  }
  void main() {
    float seed = iColor.w;
    vUv = uv; vRect = iUV;
    vec2 p = position.xy;
    float len = iShape.x, h = iShape.y;
    float local = clamp((uAssemble - iFrom.w * 0.88) / 0.12, 0.0, 1.0);
    float rClamp = clamp(uRelief, 0.0, 1.6);
    vec3 target = iPos0 + (iPos1 - iPos0) * uRelief;
    vec3 T = normalize(iTan0 + (iTan1 - iTan0) * rClamp);
    vec3 N = normalize(iNrm0 + (iNrm1 - iNrm0) * rClamp);
    N = normalize(N - dot(N, T) * T);
    float sw = iMeta.y * uSway;
    mat3 R = rotZX(sw * 0.016 * sin(uTime * 0.45), sw * 0.012 * sin(uTime * 0.34 + 1.1));
    vec3 pivot = vec3(0.0, 0.55, 0.0);
    target = pivot + R * (target - pivot);
    T = R * T; N = R * N; vec3 B = cross(N, T);
    vec3 surf = T * (p.x * len) + B * (p.y * h + iExtra.x * 4.0 * p.x * p.x) + N * (iShape.z * uRelief * 4.0 * p.x * p.x);
    float e = 1.0 - pow(1.0 - local, 3.0);
    vec3 O = target + iFrom.xyz;
    if (O.y < 0.25) O.y = 0.25 + fract(seed * 13.0);
    vec3 swirl = vec3(sin(seed * 81.0), 0.35 + cos(seed * 37.0) * 0.45, cos(seed * 53.0)) * 0.85;
    vec3 C = mix(O, target, 0.45) + swirl + cross(normalize(target - O + 1e-5), vec3(0.0, 1.0, 0.0)) * 0.95;
    vec3 pos = (1.0 - e) * (1.0 - e) * O + 2.0 * (1.0 - e) * e * C + e * e * target;
    vec3 camRight = vec3(uView[0][0], uView[1][0], uView[2][0]);
    vec3 camUp    = vec3(uView[0][1], uView[1][1], uView[2][1]);
    float settle = smoothstep(0.55, 1.0, local);
    vec3 bill = (camRight * p.x * len + camUp * p.y * h) * mix(0.35, 1.0, e);
    vec3 wp = pos + mix(bill, surf, settle);

    vVis = smoothstep(0.02, 0.45, local);
    vFly = 1.0 - settle;
    if (wp.y < 0.0) vVis = 0.0;

    float lum = clamp(iExtra.y, 0.0, 1.0), edge = clamp(iExtra.z, 0.0, 1.0);
    vec3 orig = iColor.rgb, rose = rosePalette(pow(lum, 0.88), edge), base = orig;
    if (uPaletteMode > 0.5 && uPaletteMode < 1.5) base = rose;
    else if (uPaletteMode >= 1.5 && uPaletteMode < 2.5) base = mix(orig, rose, 0.58);
    else if (uPaletteMode >= 2.5) base = mix(vec3(0.24, 0.13, 0.16), vec3(0.99, 0.89, 0.75), smoothstep(0.02, 0.92, lum)) + vec3(0.08, 0.04, 0.05) * edge;

    vec3 V = normalize(uCamPos - wp);
    vec3 L = normalize(vec3(0.28, 0.44, 0.85));
    float diff = abs(dot(N, L)), rim = pow(1.0 - abs(dot(N, V)), 2.8);
    float shade = mix(1.0, 0.56 + 0.54 * diff, clamp(uRelief * 0.85, 0.15, 1.0));
    vColor = base * shade * uBrightness + vec3(1.0, 0.86, 0.65) * rim * (0.06 + 0.12 * rClamp) * (0.35 + dot(base, vec3(0.33)));

    if (uMirror > 0.5) {
      float fy = wp.y;
      wp.y = -fy;
      vColor *= 0.42 * exp(-fy * 0.24);
      vVis *= exp(-fy * 0.16);
    }
    gl_Position = uProj * uView * vec4(wp, 1.0);
  }\`;

  const FS_SOLID = \`#version 300 es
  precision highp float;
  uniform sampler2D uMap;
  uniform vec2 uAtlasSize;
  uniform float uMirror;
  in vec2 vUv;
  in vec4 vRect;
  in vec3 vColor;
  in float vVis, vFly;
  out vec4 fragColor;
  void main() {
    if (vVis < 0.002) discard;
    float x = (gl_FrontFacing ^^ (uMirror > 0.5)) ? vUv.x : 1.0 - vUv.x;
    vec2 uv = vec2(mix(vRect.x, vRect.z, x), mix(vRect.y, vRect.w, vUv.y));
    float a = texture(uMap, uv).a;
    vec2 dx = dFdx(uv * uAtlasSize), dy = dFdy(uv * uAtlasSize);
    float lod = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
    a *= 1.0 + lod * 0.28;
    float th = mix(1.0, 0.42, vVis);
    float cov = smoothstep(th - 0.14, th + 0.14, a);
    if (cov < 0.01) discard;
    vec3 col = vColor * (1.0 + 0.45 * vFly) + vec3(1.0, 0.9, 0.75) * 0.1 * vFly;
    fragColor = vec4(col, cov);
  }\`;

  const FS_GLOW = \`#version 300 es
  precision highp float;
  uniform sampler2D uMap;
  in vec2 vUv;
  in vec4 vRect;
  in vec3 vColor;
  in float vVis, vFly;
  out vec4 fragColor;
  void main() {
    if (vFly < 0.01 || vVis < 0.01) discard;
    float x = gl_FrontFacing ? vUv.x : 1.0 - vUv.x;
    vec2 uv = vec2(mix(vRect.x, vRect.z, x), mix(vRect.y, vRect.w, vUv.y));
    float halo = textureLod(uMap, uv, 2.5).a;
    fragColor = vec4(vColor * halo * vFly * vVis * 0.36, 1.0);
  }\`;

  const FS_FLOOR = \`#version 300 es
  precision highp float;
  in vec2 vP;
  out vec4 fragColor;
  void main() {
    float r = length(vP);
    float g = exp(-r * r * 0.032);
    vec3 col = mix(vec3(0.027, 0.012, 0.024), vec3(0.082, 0.038, 0.064), g);
    fragColor = vec4(col, 1.0);
  }\`;
  const VS_FLOOR = \`#version 300 es
  layout(location=0) in vec2 pos;
  uniform mat4 uView, uProj;
  out vec2 vP;
  void main() { vP = pos * 26.0; gl_Position = uProj * uView * vec4(vP.x, 0.0, vP.y, 1.0); }\`;

  const progSolid = link(VS, FS_SOLID);
  const progGlow = link(VS, FS_GLOW);
  const progFloor = link(VS_FLOOR, FS_FLOOR);

  // Quad 8x1
  const verts = [], uvs = [], idx = [];
  for (let iy = 0; iy <= 1; iy++) {
    for (let ix = 0; ix <= 8; ix++) {
      verts.push(ix / 8 - 0.5, 0.5 - iy, 0);
      uvs.push(ix / 8, 1 - iy);
    }
  }
  for (let ix = 0; ix < 8; ix++) {
    const a = ix, b = ix + 9, c = ix + 10, d = ix + 1;
    idx.push(a, b, d, b, c, d);
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const vboP = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vboP);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

  const vboU = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vboU);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);

  const ebo = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ebo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);

  const instBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
  gl.bufferData(gl.ARRAY_BUFFER, floats, gl.STATIC_DRAW);
  const sizes = [3,3,3,3,3,3,4,4,4,4,4,4];
  let byteOff = 0;
  for (let i = 0; i < sizes.length; i++) {
    const loc = 2 + i;
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, sizes[i], gl.FLOAT, false, 0, byteOff);
    gl.vertexAttribDivisor(loc, 1);
    byteOff += CFG.count * sizes[i] * 4;
  }

  const vaoFloor = gl.createVertexArray();
  gl.bindVertexArray(vaoFloor);
  const fBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, fBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // Camera state
  const maxDim = CFG.bounds?.maxDim || 6.4;
  const centerY = CFG.bounds?.centerY || 3.65;
  const revealDist = Math.max(8.5, maxDim * 1.72);
  let camAz = -0.66, camEl = 0.24, camR = revealDist * 0.56, camTy = centerY * 1.04;
  let autoOrbit = true, dragging = false, lx = 0, ly = 0;
  let startT = performance.now();

  canvas.addEventListener('pointerdown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    camAz -= (e.clientX - lx) * 0.006;
    camEl = Math.max(0.03, Math.min(1.4, camEl + (e.clientY - ly) * 0.005));
    lx = e.clientX; ly = e.clientY;
  });
  canvas.addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('wheel', (e) => { camR = Math.max(2.5, Math.min(34, camR * (1 + e.deltaY * 0.001))); }, { passive: true });

  document.getElementById('replay').onclick = () => { startT = performance.now(); };
  document.getElementById('orbit').onclick = (e) => { autoOrbit = !autoOrbit; e.target.textContent = 'Auto-Orbit: ' + (autoOrbit ? 'On' : 'Off'); };
  document.getElementById('hide').onclick = () => document.getElementById('hud').classList.toggle('hidden');
  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') startT = performance.now();
    if (e.key === 'h' || e.key === 'H') document.getElementById('hud').classList.toggle('hidden');
  });

  function perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
    return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0]);
  }
  function lookAt(eye, ctr) {
    let zx = eye[0]-ctr[0], zy = eye[1]-ctr[1], zz = eye[2]-ctr[2];
    let zl = Math.hypot(zx, zy, zz) || 1; zx/=zl; zy/=zl; zz/=zl;
    let xx = zz, xy = 0, xz = -zx;
    let xl = Math.hypot(xx, xy, xz) || 1; xx/=xl; xz/=xl;
    const yx = zy*xz - zz*xy, yy = zz*xx - zx*xz, yz = zx*xy - zy*xx;
    return new Float32Array([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx*eye[0]+xy*eye[1]+xz*eye[2]), -(yx*eye[0]+yy*eye[1]+yz*eye[2]), -(zx*eye[0]+zy*eye[1]+zz*eye[2]), 1
    ]);
  }
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a)/(b - a))); return t*t*(3 - 2*t); };

  let lastFrame = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    const t = (now - startT) / 1000;
    const assemble = smooth(0.25, 11.75, t);
    const relief = CFG.reliefDepth * (0.14 + 0.86 * smooth(6.5, 13.0, t));
    const sway = smooth(11.5, 14.5, t);

    if (t < 15.0 && !dragging) {
      const k1 = smooth(0, 5.5, t), k2 = smooth(5.5, 11.0, t), k3 = smooth(11.0, 15.0, t);
      camR = revealDist * (0.56 + 0.16 * k1 + 0.14 * k2 + 0.14 * k3);
      camAz = -0.66 + 0.42 * k1 + 0.66 * k2 - 0.18 * k3;
      camEl = 0.24 + 0.04 * k1 - 0.07 * k2 - 0.10 * k3;
      camTy = centerY * (1.04 - 0.04 * k1 - 0.06 * k2 - 0.10 * k3);
    } else if (autoOrbit && !dragging) {
      camAz += dt * 0.07;
    }

    const aspect = canvas.width / Math.max(1, canvas.height);
    const r = camR / Math.min(1, aspect * 0.92);
    const eye = [r * Math.cos(camEl) * Math.sin(camAz), Math.max(0.35, camTy + r * Math.sin(camEl)), r * Math.cos(camEl) * Math.cos(camAz)];
    const view = lookAt(eye, [0, camTy, 0]);
    const proj = perspective(38 * Math.PI / 180, aspect, 0.05, 250);

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.027, 0.012, 0.024, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    function setUniforms(prog, mirror) {
      gl.useProgram(prog);
      gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uView'), false, view);
      gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uProj'), false, proj);
      gl.uniform3fv(gl.getUniformLocation(prog, 'uCamPos'), eye);
      gl.uniform1f(gl.getUniformLocation(prog, 'uTime'), now / 1000);
      gl.uniform1f(gl.getUniformLocation(prog, 'uAssemble'), assemble);
      gl.uniform1f(gl.getUniformLocation(prog, 'uRelief'), relief);
      gl.uniform1f(gl.getUniformLocation(prog, 'uSway'), sway);
      gl.uniform1f(gl.getUniformLocation(prog, 'uPaletteMode'), CFG.paletteMode);
      gl.uniform1f(gl.getUniformLocation(prog, 'uBrightness'), CFG.brightness);
      gl.uniform1f(gl.getUniformLocation(prog, 'uMirror'), mirror);
      gl.uniform1i(gl.getUniformLocation(prog, 'uMap'), 0);
      const sz = gl.getUniformLocation(prog, 'uAtlasSize');
      if (sz) gl.uniform2f(sz, CFG.atlasW, CFG.atlasH);
    }

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);

    // 1) Glossy dark floor base
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.disable(gl.BLEND);
    gl.depthMask(false);
    gl.useProgram(progFloor);
    gl.uniformMatrix4fv(gl.getUniformLocation(progFloor, 'uView'), false, view);
    gl.uniformMatrix4fv(gl.getUniformLocation(progFloor, 'uProj'), false, proj);
    gl.bindVertexArray(vaoFloor);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.depthMask(true);

    // 2) Mirror reflection pass
    gl.bindVertexArray(vao);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    setUniforms(progSolid, 1.0);
    gl.drawElementsInstanced(gl.TRIANGLES, 48, gl.UNSIGNED_SHORT, 0, CFG.count);

    // 3) Upright solid sentences
    gl.bindVertexArray(vao);
    gl.disable(gl.BLEND);
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    setUniforms(progSolid, 0.0);
    gl.drawElementsInstanced(gl.TRIANGLES, 48, gl.UNSIGNED_SHORT, 0, CFG.count);

    // 4) Additive arrival glow trails
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.depthMask(false);
    setUniforms(progGlow, 0.0);
    gl.drawElementsInstanced(gl.TRIANGLES, 48, gl.UNSIGNED_SHORT, 0, CFG.count);
    gl.depthMask(true);

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
</script>
</body>
</html>`
}
