// Instanced sentence quad shaders:
//   SOLID — crisp alpha-to-coverage glyphs across 117 scripts with studio relief lighting & palette modes
//   GLOW  — additive luminous trail on sentences while they travel from the dark into place

const vertex = /* glsl */ `
  attribute vec3 iPos0, iPos1, iTan0, iTan1, iNrm0, iNrm1;
  attribute vec4 iUV, iShape, iFrom, iColor, iMeta, iExtra;

  uniform float uTime, uAssemble, uRelief, uSway, uPaletteMode, uBrightness;

  varying vec2 vUv;
  varying vec4 vRect;
  varying vec3 vColor;
  varying float vVis, vFly;

  mat3 rotZX(float az, float ax) {
    float cz = cos(az), sz = sin(az), cx = cos(ax), sx = sin(ax);
    return mat3(cz, sz, 0., -sz, cz, 0., 0., 0., 1.) * mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx);
  }

  vec3 rosePalette(float t, float edge) {
    vec3 c0 = vec3(0.247, 0.024, 0.098); // #3f0619
    vec3 c1 = vec3(0.486, 0.059, 0.220); // #7c0f38
    vec3 c2 = vec3(0.749, 0.122, 0.361); // #bf1f5c
    vec3 c3 = vec3(0.894, 0.318, 0.498); // #e4517f
    vec3 c4 = vec3(0.961, 0.580, 0.694); // #f594b1
    vec3 c5 = vec3(0.988, 0.839, 0.875); // #fcd6df
    vec3 col = c0;
    col = mix(col, c1, smoothstep(0.00, 0.20, t));
    col = mix(col, c2, smoothstep(0.20, 0.42, t));
    col = mix(col, c3, smoothstep(0.42, 0.64, t));
    col = mix(col, c4, smoothstep(0.64, 0.84, t));
    col = mix(col, c5, smoothstep(0.84, 1.00, t));
    vec3 champ = vec3(0.949, 0.851, 0.749); // #f2d9bf
    return mix(col, champ, clamp(edge * 0.48 * smoothstep(0.45, 0.95, t), 0.0, 0.58));
  }

  void main() {
    float seed = iColor.w;
    vUv = uv;
    vRect = iUV;
    vec2 p = position.xy;
    float len = iShape.x, h = iShape.y;

    // ---- arrival lifecycle
    float local = clamp((uAssemble - iFrom.w * 0.88) / 0.12, 0.0, 1.0);

    // ---- 3D relief interpolation (flat planar -> sculpted bas-relief)
    float rClamp = clamp(uRelief, 0.0, 1.6);
    vec3 target = iPos0 + (iPos1 - iPos0) * uRelief;
    vec3 T = normalize(iTan0 + (iTan1 - iTan0) * rClamp);
    vec3 N = normalize(iNrm0 + (iNrm1 - iNrm0) * rClamp);
    N = normalize(N - dot(N, T) * T);

    // ---- subtle living breathing sway anchored above the mirror floor
    float sw = iMeta.y * uSway;
    mat3 R = rotZX(sw * 0.016 * sin(uTime * 0.45), sw * 0.012 * sin(uTime * 0.34 + 1.1));
    vec3 pivot = vec3(0.0, 0.55, 0.0);
    target = pivot + R * (target - pivot);
    T = R * T;
    N = R * N;
    vec3 B = cross(N, T);

    float cx = iShape.z * uRelief;
    float cb = iExtra.x;
    vec3 surf = T * (p.x * len)
              + B * (p.y * h + cb * 4.0 * p.x * p.x)
              + N * (cx * 4.0 * p.x * p.x);

    // ---- curved trajectory from the dark void into place
    float e = 1.0 - pow(1.0 - local, 3.0);
    vec3 O = target + iFrom.xyz;
    if (O.y < 0.25) O.y = 0.25 + fract(seed * 13.0);
    vec3 swirl = vec3(sin(seed * 81.0), 0.35 + cos(seed * 37.0) * 0.45, cos(seed * 53.0)) * 0.85;
    vec3 C = mix(O, target, 0.45) + swirl + cross(normalize(target - O + 1e-5), vec3(0.0, 1.0, 0.0)) * 0.95;
    vec3 pos = (1.0 - e) * (1.0 - e) * O + 2.0 * (1.0 - e) * e * C + e * e * target;

    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camUp    = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    float settle = smoothstep(0.55, 1.0, local);
    vec3 bill = (camRight * p.x * len + camUp * p.y * h) * mix(0.35, 1.0, e);
    vec3 wp = pos + mix(bill, surf, settle);

    vVis = smoothstep(0.02, 0.45, local);
    vFly = 1.0 - settle;

    // ---- palette selection (live GPU switchable)
    float lum = clamp(iExtra.y, 0.0, 1.0);
    float edge = clamp(iExtra.z, 0.0, 1.0);
    vec3 orig = iColor.rgb;
    vec3 rose = rosePalette(pow(lum, 0.88), edge);
    vec3 base = orig;
    if (uPaletteMode > 0.5 && uPaletteMode < 1.5) {
      base = rose;
    } else if (uPaletteMode >= 1.5 && uPaletteMode < 2.5) {
      base = mix(orig, rose, 0.58);
    } else if (uPaletteMode >= 2.5) {
      base = mix(vec3(0.24, 0.13, 0.16), vec3(0.99, 0.89, 0.75), smoothstep(0.02, 0.92, lum))
           + vec3(0.08, 0.04, 0.05) * edge;
    }

    // ---- soft studio key + champagne rim lighting
    vec3 V = normalize(cameraPosition - wp);
    vec3 L = normalize(vec3(0.28, 0.44, 0.85));
    float diff = abs(dot(N, L));
    float rim = pow(1.0 - abs(dot(N, V)), 2.8);
    float shade = mix(1.0, 0.56 + 0.54 * diff, clamp(uRelief * 0.85, 0.15, 1.0));
    vColor = base * shade * uBrightness
           + vec3(1.0, 0.86, 0.65) * rim * (0.06 + 0.12 * rClamp) * (0.35 + dot(base, vec3(0.33)));

    if (wp.y < 0.0) vVis = 0.0;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }
`

const fragHead = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uAtlasSize;
  varying vec2 vUv;
  varying vec4 vRect;
  varying vec3 vColor;
  varying float vVis, vFly;
  vec2 atlasUv() {
    float x = gl_FrontFacing ? vUv.x : 1.0 - vUv.x;
    return vec2(mix(vRect.x, vRect.z, x), mix(vRect.y, vRect.w, vUv.y));
  }
`

export const solidVertex = vertex
export const solidFragment = fragHead + /* glsl */ `
  void main() {
    if (vVis < 0.002) discard;
    vec2 uv = atlasUv();
    float a = texture2D(uMap, uv).a;
    vec2 dx = dFdx(uv * uAtlasSize), dy = dFdy(uv * uAtlasSize);
    float lod = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
    a *= 1.0 + lod * 0.28;
    float th = mix(1.0, 0.42, vVis);
    float cov = smoothstep(th - 0.14, th + 0.14, a);
    if (cov < 0.01) discard;
    vec3 col = vColor * (1.0 + 0.45 * vFly) + vec3(1.0, 0.9, 0.75) * 0.1 * vFly;
    gl_FragColor = vec4(col, cov);
  }
`

export const glowVertex = vertex
export const glowFragment = fragHead + /* glsl */ `
  void main() {
    if (vFly < 0.01 || vVis < 0.01) discard;
    float halo = texture2D(uMap, atlasUv(), 2.5).a;
    gl_FragColor = vec4(vColor * halo * vFly * vVis * 0.36, 1.0);
  }
`
