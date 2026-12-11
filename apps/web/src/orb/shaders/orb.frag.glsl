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

  // Paleta groga pastel càlida VIDA (fidel al degradat suau del logo) + accents vermell i groc (senyera)
  vec3 colHighlight     = vec3(1.000, 0.984, 0.840); // crema groguenca suau (sense blanc cremat)
  vec3 colMid           = vec3(0.996, 0.894, 0.435); // groc mantega (#FFE97D / #FDE068)
  vec3 colShadow        = vec3(1.000, 0.784, 0.478); // #FFC87A
  vec3 colSenyeraRed    = vec3(0.878, 0.247, 0.212); // vermell càlid senyera (#E03F36)
  vec3 colSenyeraYellow = vec3(0.996, 0.824, 0.220); // groc daurat viu (#FED238)
  vec3 colError         = vec3(0.949, 0.545, 0.510); // #F28B82
  vec3 colErrorSoft     = vec3(0.980, 0.859, 0.847); // #FADBD8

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

  // Modulacions per estat (vermell i groc càlids en escoltar i parlar; vermell pastel uniforme en error)
  float pulse = 0.5 + 0.5 * sin(uTemps * 3.0);
  float audio = clamp(uNivellAudio, 0.0, 1.0);
  if (uEstat == 3 || uEstat == 4) {
    baseColor = mix(baseColor, colHighlight, (0.06 + 0.06 * pulse) * (0.35 + fresnel));
  } else if (uEstat == 2) {
    // Escoltant: halo i ones càlides en vermell i groc daurat reactives al nivell d'àudio
    float stripePhase =
      vNormalView.y * 9.0 - uTemps * 3.4 + sin(vNormalView.x * 3.6 + uTemps * 1.9) * 0.65;
    float waveBand = smoothstep(-0.25, 0.58, sin(stripePhase));
    vec3 senyeraColor = mix(colSenyeraYellow, colSenyeraRed, waveBand);
    float rimEnergy = fresnel * (0.68 + 0.30 * audio);
    float bodyRipple =
      (0.16 + 0.30 * audio) * (0.38 + 0.62 * (0.5 + 0.5 * sin(uTemps * 4.4 - ndv * 5.2)));
    baseColor = mix(baseColor, senyeraColor, clamp(rimEnergy + bodyRipple * waveBand, 0.0, 0.88));
    baseColor += colSenyeraYellow * (1.0 - waveBand) * fresnel * (0.10 + 0.18 * audio);
  } else if (uEstat == 6) {
    // Parlant: batec i flux orgànic en vermell i groc sincronitzat amb la veu de VIDA
    float flowWave =
      0.5 +
      0.5 *
        sin(uTemps * 5.0 + vNormalView.y * 5.6 + cos(vNormalView.x * 3.2 - uTemps * 2.5) * 0.8);
    float flowBand = smoothstep(0.20, 0.82, flowWave);
    vec3 speakColor = mix(colSenyeraYellow, colSenyeraRed, flowBand);
    float speakEnergy = (0.24 + 0.44 * audio) * (0.44 + 0.56 * fresnel);
    baseColor = mix(baseColor, speakColor, clamp(speakEnergy, 0.0, 0.84));
    baseColor = mix(baseColor, colHighlight, softGlow * (0.12 + 0.22 * audio));
  } else if (uEstat == 7) {
    // Error suau i uniforme en vermell pastel (clarament diferenciat d'escoltar/parlar)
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
