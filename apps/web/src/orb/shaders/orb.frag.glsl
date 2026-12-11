// Esquelet P2 (dueño: Enric — P10 Orbe).
uniform float uTemps;
uniform int uEstat;
uniform float uNivellAudio;

varying vec3 vNormalView;
varying vec3 vNormalWorld;
varying vec3 vViewPos;
varying float vDeformIntensity;

void main() {
  vec3 N = normalize(vNormalView);
  vec3 V = normalize(vViewPos);

  // Paleta groga pastel càlida VIDA (fidel al degradat suau del logo)
  vec3 colHighlight = vec3(1.000, 0.984, 0.840); // crema groguenca suau (sense blanc cremat)
  vec3 colMid       = vec3(0.996, 0.894, 0.435); // groc mantega (#FFE97D / #FDE068)
  vec3 colShadow    = vec3(1.000, 0.784, 0.478); // #FFC87A
  vec3 colMint      = vec3(0.518, 0.875, 0.729); // #84DFBA
  vec3 colError     = vec3(0.949, 0.545, 0.510); // #F28B82
  vec3 colErrorSoft = vec3(0.980, 0.859, 0.847); // #FADBD8

  // Llum suau dalt a l'esquerra (com el 34% 28% del logo); rota suaument en pensar/processar
  vec3 L;
  if (uEstat == 3 || uEstat == 4) {
    float a = uTemps * 1.1;
    L = normalize(vec3(-0.34 + cos(a) * 0.25, 0.44 + sin(a) * 0.2, 0.83));
  } else {
    L = normalize(vec3(-0.34, 0.44, 0.83));
  }

  float ndl = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float softGlow = pow(clamp(dot(N, L), 0.0, 1.0), 3.2);
  float fresnel = pow(1.0 - ndv, 2.6);

  vec3 H = normalize(L + V);
  float spec = pow(clamp(dot(N, H), 0.0, 1.0), 18.0) * 0.16;

  // Degradat groc suau + punt especular aditiu subtil
  vec3 baseColor = mix(colShadow, colMid, smoothstep(0.18, 0.68, ndl));
  baseColor = mix(baseColor, colHighlight, softGlow * 0.42);
  baseColor += colHighlight * spec;

  // Modulacions subtils per estat
  float pulse = 0.5 + 0.5 * sin(uTemps * 3.0);
  if (uEstat == 3 || uEstat == 4) {
    baseColor = mix(baseColor, colHighlight, (0.06 + 0.06 * pulse) * (0.35 + fresnel));
  } else if (uEstat == 2) {
    // Escoltant: halo menta reactiu
    baseColor = mix(baseColor, colMint, fresnel * (0.65 + 0.25 * uNivellAudio));
  } else if (uEstat == 6) {
    // Parlant: batec orgànic
    baseColor = mix(baseColor, colHighlight, (0.08 + 0.14 * uNivellAudio) * fresnel);
  } else if (uEstat == 7) {
    // Error suau en vermell pastel
    baseColor = mix(colError, colErrorSoft, smoothstep(0.18, 0.85, ndl));
    baseColor = mix(baseColor, vec3(1.0, 0.93, 0.92), softGlow * 0.28);
  } else {
    // Contorn càlid suau que manté el to groc a la vora
    baseColor = mix(baseColor, colShadow, fresnel * 0.14);
  }

  // Ombra subtil en deformar la superfície al tacte
  baseColor -= vec3(0.05, 0.07, 0.03) * clamp(vDeformIntensity * 6.0, 0.0, 0.32);

  // Antialiasing analític de silueta per a una vora circular nítida en qualsevol mida
  float edgeWidth = max(fwidth(ndv) * 1.4, 0.02);
  float edgeAlpha = smoothstep(0.0, edgeWidth, ndv);

  gl_FragColor = vec4(baseColor, edgeAlpha);
}
