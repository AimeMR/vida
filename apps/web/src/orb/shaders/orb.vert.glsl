// Esquelet P2 (dueño: Enric — P10 Orbe). Inclou deformacio.glsl de Jose.
uniform float uTemps;
uniform int uEstat;
uniform float uNivellAudio;

varying vec3 vNormalView;
varying vec3 vNormalWorld;
varying vec3 vViewPos;
varying float vDeformIntensity;

// #include <deformacio>

void main() {
  vec3 baseNormal = normalize(normal);
  vec3 pos = position;

  // Respiració suau en repòs (1.00 -> 1.024)
  float breath = 1.012 + 0.012 * sin(uTemps * 1.6);

  // Micro-ondulació orgànica en estat pensant (4) o processant (3)
  float waveAmp = 0.0;
  if (uEstat == 3 || uEstat == 4) {
    waveAmp = 0.018;
  } else if (uEstat == 2 || uEstat == 6) {
    waveAmp = 0.012 + uNivellAudio * 0.045;
  }

  float wave =
    sin(pos.x * 4.2 + uTemps * 2.4) *
    cos(pos.y * 4.2 - uTemps * 1.9) *
    sin(pos.z * 3.8 + uTemps * 2.1);

  pos *= breath;
  pos += baseNormal * (wave * waveAmp);

  vec3 beforeTouch = pos;
  pos = aplicarDeformacioTactil(pos, baseNormal);
  vDeformIntensity = length(pos - beforeTouch);

  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  vViewPos = -mvPosition.xyz;
  vNormalView = normalize(normalMatrix * baseNormal);
  vNormalWorld = normalize(mat3(modelMatrix) * baseNormal);

  gl_Position = projectionMatrix * mvPosition;
}
