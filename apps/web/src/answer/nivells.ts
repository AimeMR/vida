import type { ChartSpec, Resposta, Taula, VistaNivell, Visualitzacio } from '@/api/types';

export interface VistaActivaResolta {
  perNivell: VistaNivell[];
  activeVista: VistaNivell | null;
  effectiveVisualitzacio: Visualitzacio | null;
  activeSpec: ChartSpec | null;
  effectiveTaula: Taula | null;
}

export function resolveVistaActiva(
  resposta: Resposta,
  nivellActiu?: string | null,
  specActivaId?: string,
): VistaActivaResolta {
  const viz = resposta.visualitzacio ?? null;
  const perNivell = viz?.per_nivell && viz.per_nivell.length >= 2 ? viz.per_nivell : [];

  if (perNivell.length >= 2) {
    const activeVista = perNivell.find((v) => v.nivell === nivellActiu) ?? perNivell[0]!;
    const effectiveVisualitzacio: Visualitzacio = {
      principal: activeVista.principal,
      alternatives: activeVista.alternatives,
      per_nivell: perNivell,
    };
    const candidats = [activeVista.principal, ...activeVista.alternatives];
    const activeSpec =
      (specActivaId ? candidats.find((s) => s.id === specActivaId) : undefined) ??
      activeVista.principal;

    const esPrincipal = activeVista.nivell === perNivell[0]?.nivell;
    const effectiveTaula: Taula =
      esPrincipal && resposta.taula
        ? resposta.taula
        : {
            columnes: activeSpec.dades.columnes,
            files: activeSpec.dades.files,
            files_totals: activeSpec.dades.files.length,
            truncada: false,
          };

    return {
      perNivell,
      activeVista,
      effectiveVisualitzacio,
      activeSpec,
      effectiveTaula,
    };
  }

  if (!viz) {
    return {
      perNivell: [],
      activeVista: null,
      effectiveVisualitzacio: null,
      activeSpec: null,
      effectiveTaula: resposta.taula ?? null,
    };
  }

  const activeSpec =
    !specActivaId || specActivaId === viz.principal.id
      ? viz.principal
      : (viz.alternatives.find((a) => a.id === specActivaId) ?? viz.principal);

  return {
    perNivell: [],
    activeVista: null,
    effectiveVisualitzacio: viz,
    activeSpec,
    effectiveTaula: resposta.taula ?? null,
  };
}
