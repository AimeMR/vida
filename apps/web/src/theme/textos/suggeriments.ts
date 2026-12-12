// Preguntes genèriques fixes per a estats especials (D49) basades en docs/07-dades-i-ingesta.md

export const PREGUNTES_GENERIQUES: readonly string[] = [
  'Quins són els municipis més poblats del Vallès Occidental?',
  'Evolució de la població de Catalunya els darrers anys',
  "Compara l'atur per comarques entre 2023 i 2024",
  "Piràmide d'edats de Terrassa",
  'Distribució de la renda disponible per municipi a Catalunya',
  'Renda per municipi a la demarcació de Barcelona',
];

export function triarSuggeriments(quantitat = 4, exclourePregunta?: string | null): string[] {
  const exclos = exclourePregunta?.trim().toLowerCase() ?? '';
  const candidates = PREGUNTES_GENERIQUES.filter((item) => item.trim().toLowerCase() !== exclos);

  // Barregem de forma determinista/suau sense repetir l'última pregunta
  const copy = [...candidates];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j]!;
    copy[j] = tmp!;
  }

  return copy.slice(0, quantitat);
}
