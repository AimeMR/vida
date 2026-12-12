import { useQueryClient } from '@tanstack/react-query';
import { Layers, Plus } from 'lucide-react';

import type { ChartSpec, OpcioNivell, Resposta, SeleccioNivells, VistaNivell } from '@/api/types';
import { CONVERSES_QUERY_KEY } from '@/state/queries/converses';
import { useVida } from '@/state/store';
import { TEXTOS_COMU } from '@/theme/textos/comu';

export function LevelTabs({
  consultaId,
  perNivell,
  nivellActiu,
}: {
  consultaId: string;
  perNivell: VistaNivell[];
  nivellActiu: string | null;
}) {
  const canviarNivellActiu = useVida((s) => s.canviarNivellActiu);

  if (perNivell.length < 2) return null;

  const actiu = nivellActiu ?? perNivell[0]?.nivell ?? null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="tablist"
        aria-label={TEXTOS_COMU.nivellsSelector.etiqueta}
        className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1"
      >
        <span className="inline-flex items-center pl-2 pr-1 text-[var(--text-secondary)]">
          <Layers className="h-3.5 w-3.5 shrink-0" />
        </span>
        {perNivell.map((vista) => {
          const isActive = vista.nivell === actiu;
          return (
            <button
              key={`${vista.dimensio}:${vista.nivell}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => canviarNivellActiu(consultaId, vista.nivell, vista.principal.id)}
              className={`rounded-full px-3 py-1 text-xs transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[var(--bg-surface)] font-bold text-[var(--text-primary)] shadow-2xs ring-1 ring-[var(--border-subtle)]'
                  : 'font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {vista.etiqueta}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function AddLevelChips({
  resposta,
  activeSpec,
}: {
  resposta: Resposta;
  activeSpec: ChartSpec | null;
}) {
  const respondreNivells = useVida((s) => s.respondreNivells);
  const consultaEnCurs = useVida((s) => s.consultaEnCurs);
  const queryClient = useQueryClient();

  const dimensions = resposta.nivells_disponibles;
  if (!dimensions || dimensions.length === 0) return null;

  const perNivell = resposta.visualitzacio?.per_nivell ?? [];
  const presents: SeleccioNivells = {};

  if (perNivell.length >= 2) {
    for (const vista of perNivell) {
      const llista = presents[vista.dimensio] ?? [];
      if (!llista.includes(vista.nivell)) {
        llista.push(vista.nivell);
      }
      presents[vista.dimensio] = llista;
    }
  } else {
    for (const dim of dimensions) {
      const geoNivell = dim.id === 'territori' ? activeSpec?.geo?.nivell : undefined;
      if (geoNivell && dim.nivells.some((n) => n.id === geoNivell)) {
        presents[dim.id] = [geoNivell];
      } else {
        const demanats = dim.nivells.filter((n) => n.demanat).map((n) => n.id);
        if (demanats.length > 0) {
          presents[dim.id] = demanats;
        }
      }
    }
  }

  const pendents: Array<{ dimId: string; opcio: OpcioNivell }> = [];
  for (const dim of dimensions) {
    const jaMostrats = new Set(presents[dim.id] ?? []);
    for (const opcio of dim.nivells) {
      if (!jaMostrats.has(opcio.id)) {
        pendents.push({ dimId: dim.id, opcio });
      }
    }
  }

  if (pendents.length === 0) return null;

  const busy = Boolean(consultaEnCurs);

  const handleAdd = (dimId: string, opcio: OpcioNivell) => {
    const seguent: SeleccioNivells = { ...presents };
    const actualsDim = seguent[dimId] ?? [];
    seguent[dimId] = actualsDim.includes(opcio.id) ? actualsDim : [...actualsDim, opcio.id];

    void respondreNivells(resposta.consulta_id, resposta.pregunta, seguent, {
      textBombolla: `${TEXTOS_COMU.nivells.afegirPrefix}: ${opcio.etiqueta}`,
      onConversesInvalidated: () => {
        void queryClient.invalidateQueries({ queryKey: CONVERSES_QUERY_KEY });
      },
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-grid)] pt-2.5">
      <span className="text-[11px] font-medium text-[var(--text-secondary)]">
        {TEXTOS_COMU.nivells.tambeDisponible}
      </span>
      {pendents.map(({ dimId, opcio }) => (
        <button
          key={`${dimId}:${opcio.id}`}
          type="button"
          disabled={busy}
          title={opcio.nota ?? undefined}
          onClick={() => handleAdd(dimId, opcio)}
          className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--orb-shadow)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] disabled:opacity-50 cursor-pointer"
        >
          <Plus className="h-3 w-3 shrink-0" />
          <span>{opcio.etiqueta}</span>
        </button>
      ))}
    </div>
  );
}
