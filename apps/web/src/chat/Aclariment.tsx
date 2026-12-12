import { useQueryClient } from '@tanstack/react-query';
import { Check, Layers, ShieldAlert, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';

import type { DimensioNivells, Resposta, SeleccioNivells } from '@/api/types';
import { Button } from '@/components/ui/button';
import { CONVERSES_QUERY_KEY } from '@/state/queries/converses';
import { useVida } from '@/state/store';
import { TEXTOS_COMU } from '@/theme/textos/comu';
import { triarSuggeriments } from '@/theme/textos/suggeriments';

function seleccioInicial(dimensions: DimensioNivells[]): SeleccioNivells {
  const init: SeleccioNivells = {};
  for (const dim of dimensions) {
    const demanats = dim.nivells.filter((n) => n.demanat).map((n) => n.id);
    if (demanats.length > 0) {
      init[dim.id] = dim.multiple ? demanats : [demanats[0]!];
    } else if (dim.nivells[0]) {
      init[dim.id] = [dim.nivells[0].id];
    } else {
      init[dim.id] = [];
    }
  }
  return init;
}

function resumEtiquetes(dimensions: DimensioNivells[], seleccio: SeleccioNivells): string {
  const etiquetes: string[] = [];
  for (const dim of dimensions) {
    const triats = new Set(seleccio[dim.id] ?? []);
    for (const opcio of dim.nivells) {
      if (triats.has(opcio.id)) {
        etiquetes.push(opcio.etiqueta);
      }
    }
  }
  return etiquetes.join(' · ');
}

function AclarimentNivells({
  resposta,
  dimensions,
}: {
  resposta: Resposta;
  dimensions: DimensioNivells[];
}) {
  const respondreNivells = useVida((s) => s.respondreNivells);
  const consultaEnCurs = useVida((s) => s.consultaEnCurs);
  const queryClient = useQueryClient();

  const [seleccio, setSeleccio] = useState<SeleccioNivells>(() => seleccioInicial(dimensions));
  const [recordar, setRecordar] = useState(false);

  const busy = Boolean(consultaEnCurs);
  const totalSeleccionats = useMemo(
    () => Object.values(seleccio).reduce((acc, ids) => acc + ids.length, 0),
    [seleccio],
  );

  const toggleOpcio = (dim: DimensioNivells, nivellId: string) => {
    setSeleccio((prev) => {
      const actuals = prev[dim.id] ?? [];
      if (!dim.multiple) {
        return { ...prev, [dim.id]: [nivellId] };
      }
      const existeix = actuals.includes(nivellId);
      const seguents = existeix ? actuals.filter((id) => id !== nivellId) : [...actuals, nivellId];
      return { ...prev, [dim.id]: seguents };
    });
  };

  const enviarSeleccio = (sel: SeleccioNivells, guardarPreferencia: boolean) => {
    const neta: SeleccioNivells = {};
    for (const [dimId, ids] of Object.entries(sel)) {
      if (ids.length > 0) neta[dimId] = ids;
    }
    if (Object.keys(neta).length === 0) return;

    const resum = resumEtiquetes(dimensions, neta);
    void respondreNivells(resposta.consulta_id, resposta.pregunta, neta, {
      recordar: guardarPreferencia,
      textBombolla: resum || resposta.pregunta,
      onConversesInvalidated: () => {
        void queryClient.invalidateQueries({ queryKey: CONVERSES_QUERY_KEY });
      },
    });
  };

  const handleNomesDemanat = () => {
    enviarSeleccio(seleccioInicial(dimensions), recordar);
  };

  return (
    <div className="flex flex-col gap-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
      <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]">
        <Layers className="h-3.5 w-3.5 shrink-0 text-[var(--amber-series)]" />
        <span>{TEXTOS_COMU.nivells.titolAclariment}</span>
      </div>

      <div className="flex flex-col gap-3">
        {dimensions.map((dim) => {
          const triats = new Set(seleccio[dim.id] ?? []);
          return (
            <div key={dim.id} className="flex flex-col gap-1.5">
              {dimensions.length > 1 || dim.etiqueta ? (
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  {dim.etiqueta}
                </span>
              ) : null}

              <div className="flex flex-wrap items-center gap-2">
                {dim.nivells.map((opcio) => {
                  const marcat = triats.has(opcio.id);
                  return (
                    <button
                      key={opcio.id}
                      type="button"
                      disabled={busy}
                      aria-pressed={marcat}
                      onClick={() => toggleOpcio(dim, opcio.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer ${
                        marcat
                          ? 'border-[var(--orb-shadow)] bg-[var(--accent-primary)]/55 text-[var(--text-primary)] shadow-2xs'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <span
                        className={`inline-flex h-4 w-4 shrink-0 items-center justify-center border ${
                          dim.multiple ? 'rounded-[5px]' : 'rounded-full'
                        } ${
                          marcat
                            ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                        }`}
                      >
                        {marcat ? (
                          dim.multiple ? (
                            <Check className="h-2.5 w-2.5" strokeWidth={3} />
                          ) : (
                            <span className="h-1.5 w-1.5 rounded-full bg-[var(--bg-surface)]" />
                          )
                        ) : null}
                      </span>

                      <span>{opcio.etiqueta}</span>

                      {opcio.demanat ? (
                        <span className="rounded-full bg-[var(--bg-surface)]/80 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                          {TEXTOS_COMU.nivells.etiquetaDemanat}
                        </span>
                      ) : null}

                      {opcio.nota ? (
                        <span className="text-[11px] font-normal text-[var(--text-secondary)]">
                          · {opcio.nota}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-grid)] pt-3">
        <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] select-none cursor-pointer">
          <input
            type="checkbox"
            checked={recordar}
            disabled={busy}
            onChange={(ev) => setRecordar(ev.target.checked)}
            className="h-3.5 w-3.5 rounded accent-[var(--text-primary)] cursor-pointer"
          />
          <span>{TEXTOS_COMU.nivells.recordarConversa}</span>
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" disabled={busy} onClick={handleNomesDemanat}>
            {TEXTOS_COMU.nivells.botoNomesDemanat}
          </Button>
          <Button
            variant="default"
            size="sm"
            disabled={busy || totalSeleccionats === 0}
            onClick={() => enviarSeleccio(seleccio, recordar)}
          >
            {TEXTOS_COMU.nivells.botoConsultar}
          </Button>
        </div>
      </div>
    </div>
  );
}

// D49 / D62: en aclariment de tipus `nivells` pinta el selector de dimensions i nivells;
// en aclariment de text, fora_abast, sense_dades i bloquejada mostra aclariment.opcions o 4 suggeriments.
export function Aclariment({ resposta }: { resposta: Resposta }) {
  const enviarPregunta = useVida((s) => s.enviarPregunta);
  const consultaEnCurs = useVida((s) => s.consultaEnCurs);
  const queryClient = useQueryClient();

  const opcions = useMemo(() => {
    if (resposta.estat === 'aclariment' && resposta.aclariment?.opcions?.length) {
      return resposta.aclariment.opcions;
    }
    return triarSuggeriments(4, resposta.pregunta);
  }, [resposta.aclariment?.opcions, resposta.estat, resposta.pregunta]);

  if (
    resposta.estat === 'aclariment' &&
    resposta.aclariment?.tipus === 'nivells' &&
    resposta.aclariment.dimensions &&
    resposta.aclariment.dimensions.length > 0
  ) {
    return (
      <AclarimentNivells resposta={resposta} dimensions={resposta.aclariment.dimensions} />
    );
  }

  const esBloquejada = resposta.estat === 'bloquejada';

  const titol = esBloquejada
    ? TEXTOS_COMU.estatsEspecials.bloquejadaTitol
    : resposta.estat === 'aclariment'
      ? TEXTOS_COMU.estatsEspecials.aclarimentTitol
      : resposta.estat === 'fora_abast'
        ? TEXTOS_COMU.estatsEspecials.foraAbastTitol
        : TEXTOS_COMU.estatsEspecials.senseDadesTitol;

  const descripcio = esBloquejada
    ? TEXTOS_COMU.estatsEspecials.bloquejadaDescripcio
    : TEXTOS_COMU.estatsEspecials.provaPreguntes;

  const handleSelect = (pregunta: string) => {
    void enviarPregunta(pregunta, {
      onConversesInvalidated: () => {
        void queryClient.invalidateQueries({ queryKey: CONVERSES_QUERY_KEY });
      },
    });
  };

  return (
    <div
      className={
        esBloquejada
          ? 'flex flex-col gap-2.5 rounded-2xl border border-[var(--error-soft)] bg-[var(--error-bg)]/45 p-4'
          : 'flex flex-col gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4'
      }
    >
      <div
        className={
          esBloquejada
            ? 'flex items-center gap-1.5 text-xs font-bold text-[var(--error-text)]'
            : 'flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]'
        }
      >
        {esBloquejada ? (
          <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--error-soft)]" />
        ) : (
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--amber-series)]" />
        )}
        <span>{titol}</span>
      </div>
      <p
        className={
          esBloquejada
            ? 'text-xs text-[var(--error-text)]/85'
            : 'text-xs text-[var(--text-secondary)]'
        }
      >
        {descripcio}
      </p>
      <div className="flex flex-wrap gap-2">
        {opcions.map((opcio) => (
          <button
            key={opcio}
            type="button"
            disabled={Boolean(consultaEnCurs)}
            onClick={() => handleSelect(opcio)}
            className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-left text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {opcio}
          </button>
        ))}
      </div>
    </div>
  );
}
