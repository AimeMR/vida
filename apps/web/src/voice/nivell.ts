// Nivell d'àudio 0–1 per a l'orbe (Enric, P10-2). El fan servir el micròfon i la cua d'àudio.
//
// Escala en decibels, no lineal: l'oïda respon al volum relatiu, i així el batec segueix les
// síl·labes tant si el micro és fluix com si és fort.
//   -55 dB (habitació en silenci) → 0   ·   -15 dB (veu forta a prop) → 1

const DB_MIN = -55;
const DB_MAX = -15;

/** Arrel de la mitjana dels quadrats d'un tros d'àudio (mostres entre -1 i 1). */
export function rms(mostres: Float32Array): number {
  let suma = 0;
  for (let i = 0; i < mostres.length; i++) {
    const v = mostres[i] ?? 0;
    suma += v * v;
  }
  return Math.sqrt(suma / Math.max(mostres.length, 1));
}

export function nivellDesDeRms(valor: number): number {
  if (valor <= 0) return 0;
  const db = 20 * Math.log10(valor);
  return Math.min(1, Math.max(0, (db - DB_MIN) / (DB_MAX - DB_MIN)));
}
