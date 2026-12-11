// Orbe VIDA · color (Enric, P10-1). Mateixos pesos d'estat que orb.vert.glsl.
uniform float uTemps;
uniform float uTempsEstat;
uniform float uNivellAudio;
uniform float uPesos[8];

varying vec3 vNormalView;
varying vec3 vNormalEsfera;
varying vec3 vViewPos;
varying float vDeformIntensity;

void main() {
  vec3 N = normalize(vNormalView);
  vec3 V = normalize(vViewPos);

  float pres = uPesos[1];
  float esc = uPesos[2];
  float proc = uPesos[3];
  float pens = uPesos[4];
  float trans = uPesos[5];
  float parl = uPesos[6];
  float err = uPesos[7];

  // Paleta groga pastel càlida VIDA (fidel al degradat suau del logo)
  vec3 colHighlight = vec3(1.000, 0.984, 0.840); // crema groguenca
  vec3 colMid       = vec3(0.996, 0.894, 0.435); // groc mantega
  vec3 colShadow    = vec3(1.000, 0.784, 0.478); // #FFC87A
  vec3 colMint      = vec3(0.518, 0.875, 0.729); // #84DFBA
  vec3 colPeach     = vec3(1.000, 0.706, 0.588); // préssec suau per pensar
  vec3 colError     = vec3(0.949, 0.545, 0.510); // #F28B82
  vec3 colErrorSoft = vec3(0.980, 0.859, 0.847); // #FADBD8

  // Llum fixa dalt a l'esquerra (com el 34% 28% del logo); en processar i pensar orbita.
  vec3 lFix = vec3(-0.34, 0.44, 0.83);
  float a = uTemps * (1.1 + 1.6 * proc);
  vec3 lOrbita = vec3(-0.34 + cos(a) * 0.45, 0.44 + sin(a) * 0.3, 0.83);
  vec3 L = normalize(mix(lFix, lOrbita, clamp(proc + pens * 0.6, 0.0, 1.0)));

  float ndl = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float softGlow = pow(clamp(dot(N, L), 0.0, 1.0), 3.2);
  float fresnel = pow(1.0 - ndv, 2.6);
  vec3 H = normalize(L + V);
  float spec = pow(clamp(dot(N, H), 0.0, 1.0), 18.0) * 0.16;

  // Base groga
  vec3 color = mix(colShadow, colMid, smoothstep(0.18, 0.68, ndl));
  color = mix(color, colHighlight, softGlow * 0.42);
  color += colHighlight * spec * (1.0 + 1.5 * proc);
  color = mix(color, colShadow, fresnel * 0.14);

  // Escoltant: halo menta que creix amb la veu del micro
  color = mix(color, colMint, esc * fresnel * (0.6 + 0.35 * uNivellAudio * uNivellAudio));

  // Pensant: el to va i ve entre groc i préssec, a poc a poc
  float to = 0.5 + 0.5 * sin(uTemps * 0.8);
  color = mix(color, mix(colPeach, colHighlight, to), pens * (0.22 + 0.25 * fresnel));

  // Parlant: s'il·lumina amb cada síl·laba
  color = mix(color, colHighlight, parl * (0.06 + 0.3 * uNivellAudio * uNivellAudio) * (0.4 + fresnel));

  // Transició al xat: una mica més brillant mentre es mou
  color = mix(color, colHighlight, trans * 0.12);

  // Pressionat: una mica més fosc sota el dit
  color -= vec3(0.04, 0.05, 0.02) * pres;

  // Error: vermell pastel, amb un flaix inicial que s'apaga
  vec3 colErr = mix(colError, colErrorSoft, smoothstep(0.18, 0.85, ndl));
  colErr = mix(colErr, vec3(1.0, 0.93, 0.92), softGlow * 0.28 + 0.2 * exp(-uTempsEstat * 4.0));
  color = mix(color, colErr, err);

  // Ombra subtil en deformar la superfície al tacte
  color -= vec3(0.05, 0.07, 0.03) * clamp(vDeformIntensity * 6.0, 0.0, 0.32);

  // Antialiasing analític de silueta (amb la normal de l'esfera: les arrugues no fan forats)
  float ndvEsfera = clamp(dot(normalize(vNormalEsfera), V), 0.0, 1.0);
  float edgeWidth = max(fwidth(ndvEsfera) * 1.4, 0.02);
  float edgeAlpha = smoothstep(0.0, edgeWidth, ndvEsfera);

  gl_FragColor = vec4(clamp(color, 0.0, 1.0), edgeAlpha);
}
