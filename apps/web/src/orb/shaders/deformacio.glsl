// Deformació tàctil gaussiana + conservació de volum equatorial (Jose — D46)
uniform vec3 uPuntTocat;
uniform float uForca;
uniform float uRadi;

vec3 aplicarDeformacioTactil(vec3 pos, vec3 norm) {
  if (abs(uForca) < 0.0005) {
    return pos;
  }

  vec3 n = normalize(norm);
  vec3 p = normalize(uPuntTocat);
  float cosAngle = clamp(dot(n, p), -1.0, 1.0);
  float deltaAlpha = acos(cosAngle);

  // Enfonsament gaussià localitzat: A = 0.12R, sigma = 0.55 rad
  float sigma = 0.55;
  float dent = -0.12 * uRadi * exp(-(deltaAlpha * deltaAlpha) / (2.0 * sigma * sigma));

  // Conservació de volum: protrusió suau (+0.035R) a l'anell perpendicular (pi / 2)
  float eqDist = deltaAlpha - 1.5707963;
  float eqSigma = 0.42;
  float bulge = 0.035 * uRadi * exp(-(eqDist * eqDist) / (2.0 * eqSigma * eqSigma));

  float radialOffset = (dent + bulge) * uForca;
  return pos + n * radialOffset;
}
