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

  // Paleta groga pastel càlida VIDA
  vec3 colHighlight = vec3(1.000, 0.992, 0.902); // #FFFDE6
  vec3 colMid       = vec3(1.000, 0.914, 0.490); // #FFE97D
  vec3 colShadow    = vec3(1.000, 0.784, 0.478); // #FFC87A
  vec3 colMint      = vec3(0.518, 0.875, 0.729); // #84DFBA
  vec3 colError     = vec3(0.949, 0.545, 0.510); // #F28B82
  vec3 colErrorSoft = vec3(0.980, 0.859, 0.847); // #FADBD8

  // Focus de llum suau; rota lentament quan processa o pensa
  float lightAngle = (uEstat == 3 || uEstat == 4) ? uTemps * 1.15 : 0.35;
  vec3 L = normalize(vec3(cos(lightAngle) * 0.55 - 0.25, 0.65, 0.75 + sin(lightAngle) * 0.25));

  float ndl = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
  float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.4);

  vec3 H = normalize(L + V);
  float spec = pow(clamp(dot(N, H), 0.0, 1.0), 22.0) * 0.42;

  vec3 baseColor = mix(colShadow, colMid, smoothstep(0.08, 0.62, ndl));
  baseColor = mix(baseColor, colHighlight, smoothstep(0.58, 0.98, ndl));
  baseColor += colHighlight * spec;

  // Halo càlid suau
  float pulse = 0.5 + 0.5 * sin(uTemps * 3.0);
  if (uEstat == 3 || uEstat == 4) {
    baseColor += colHighlight * (0.06 + 0.07 * pulse) * (0.4 + fresnel);
  } else if (uEstat == 2) {
    // Escoltant: halo menta reactiu
    baseColor = mix(baseColor, colMint, fresnel * (0.65 + 0.25 * uNivellAudio));
  } else if (uEstat == 6) {
    // Parlant: batec orgànic
    baseColor += colHighlight * (0.08 + 0.14 * uNivellAudio) * fresnel;
  } else if (uEstat == 7) {
    // Error suau en vermell pastel
    baseColor = mix(colError, colErrorSoft, smoothstep(0.15, 0.9, ndl));
    baseColor += vec3(1.0) * spec * 0.3;
  } else {
    baseColor += colHighlight * fresnel * 0.16;
  }

  // Subtle shading feedback on tactile dent
  baseColor -= vec3(0.05, 0.06, 0.02) * clamp(vDeformIntensity * 6.0, 0.0, 0.35);

  gl_FragColor = vec4(baseColor, 1.0);
}
