// Orbe VIDA · vèrtexs (Enric, P10-1). Inclou deformacio.glsl de Jose (D46).
//
// Els 8 estats (D47) arriben com a pesos suaus `uPesos[i]` (0–1, sumen ≈ 1) que OrbScene
// interpola cap a l'estat actual: així el canvi d'estat és un fos, mai un salt.
// Índexs: 0 repos · 1 pressionat_deformat · 2 escoltant · 3 processant · 4 pensant
//         5 transicio_al_xat · 6 parlant · 7 error
uniform float uTemps;
uniform float uTempsEstat; // segons des de l'últim canvi d'estat
uniform float uNivellAudio; // 0–1, ja suavitzat a OrbScene
uniform float uPesos[8];

varying vec3 vNormalView;
varying vec3 vNormalEsfera; // sense deformar: només per a la vora
varying vec3 vViewPos;
varying float vDeformIntensity;

// #include <deformacio>

// Soroll simplex 3D · Ian McEwan, Ashima Arts (MIT) · github.com/ashima/webgl-noise
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 g0 = vec3(a0.xy, h.x);
  vec3 g1 = vec3(a0.zw, h.y);
  vec3 g2 = vec3(a1.xy, h.z);
  vec3 g3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(g0, g0), dot(g1, g1), dot(g2, g2), dot(g3, g3)));
  g0 *= norm.x;
  g1 *= norm.y;
  g2 *= norm.z;
  g3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(g0, x0), dot(g1, x1), dot(g2, x2), dot(g3, x3)));
}

// Radi de l'orbe en la direcció `d` (esfera unitat) segons la barreja d'estats.
float radi(vec3 d) {
  float t = uTemps;
  float repos = uPesos[0] + uPesos[5];
  float pres = uPesos[1];
  float esc = uPesos[2];
  float proc = uPesos[3];
  float pens = uPesos[4];
  float parl = uPesos[6];
  float err = uPesos[7];

  // Forma orgànica de fons: taques grans i lentes que mai s'aturen del tot.
  float taca = snoise(d * 1.6 + vec3(0.0, 0.0, t * 0.22));
  // Arrugues fines per a la veu (micro o altaveu).
  float arruga = snoise(d * 4.2 + vec3(t * 0.9, -t * 0.7, t * 0.5));

  float r = 1.0;
  r += repos * 0.016 * sin(t * 1.3); // respira a poc a poc
  r += pens * 0.032 * sin(t * 2.1); // pols lent
  r -= pres * 0.025; // s'encongeix una mica sota el dit
  r += taca * (0.018 + 0.03 * pens + 0.02 * proc);

  // La veu parla a 0,5–0,85 (escala dB de voice/nivell.ts): al quadrat, les síl·labes fortes
  // destaquen més sobre les fluixes i el silenci continua sent 0.
  float nv = uNivellAudio * uNivellAudio;
  float veu = esc * (0.010 + 0.09 * nv) + parl * (0.008 + 0.07 * nv);
  r += arruga * veu;
  r += (parl * 0.06 + esc * 0.025) * nv; // batec de tot el cos amb la veu

  // Error: un calfred curt que s'apaga en ~1 s.
  r += err * 0.022 * sin(t * 26.0 + d.y * 7.0) * exp(-uTempsEstat * 3.0);
  return r;
}

void main() {
  vec3 d = normalize(position);

  // Normal real de la superfície deformada: diferències finites amb dos veïns tangents.
  vec3 refe = abs(d.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 tangent = normalize(cross(d, refe));
  vec3 bitangent = cross(d, tangent);
  const float E = 0.012;
  vec3 d1 = normalize(d + tangent * E);
  vec3 d2 = normalize(d + bitangent * E);

  vec3 base = d * radi(d);
  vec3 pos = aplicarDeformacioTactil(base, d);
  vec3 p1 = aplicarDeformacioTactil(d1 * radi(d1), d1);
  vec3 p2 = aplicarDeformacioTactil(d2 * radi(d2), d2);
  vec3 normalDeformada = normalize(cross(p1 - pos, p2 - pos));

  vDeformIntensity = length(pos - base);

  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  vViewPos = -mvPosition.xyz;
  vNormalView = normalize(normalMatrix * normalDeformada);
  vNormalEsfera = normalize(normalMatrix * d);

  gl_Position = projectionMatrix * mvPosition;
}
