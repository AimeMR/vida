import { useQueryClient } from '@tanstack/react-query';
import {
  ChartColumn,
  FileSpreadsheet,
  Moon,
  PanelLeftClose,
  Search,
  Settings,
  ShieldAlert,
  Sun,
  Trash2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';

import { ChartTypeIconsStrip } from '@/answer/ChartTypeIcon';
import { extreureRespostesAmbGrafic, extreureTipusGrafics } from '@/answer/graficsConversa';
import type { Conversa, Resposta } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Tabs } from '@/components/ui/tabs';
import { Tooltip } from '@/components/ui/tooltip';
import { MiniOrb } from '@/orb/OrbScene';
import {
  conversaDetallQueryKey,
  EXCEL_CONVERSA_DISPONIBLE,
  exportUrls,
  useConsultesBloquejades,
  useConverses,
  useDetallsConverses,
  useEsborrarConversa,
  useEsborrarTotesConverses,
  useObrirConversa,
} from '@/state/queries/converses';
import { useVida } from '@/state/store';
import { formatDataHora } from '@/theme/format';
import { TEXTOS_COMU } from '@/theme/textos/comu';
import { TEXTOS_HISTORIAL } from '@/theme/textos/historial';

// Esquelet P2 (propietari: Aimé — P13 Historial i Configuració).

export function HistoryDrawer() {
  const sidebarOberta = useVida((s) => s.sidebarOberta);
  const toggleSidebar = useVida((s) => s.toggleSidebar);
  const conversaIdActiva = useVida((s) => s.conversaId);
  const vistaConversa = useVida((s) => s.vistaConversa);
  const setVistaConversa = useVida((s) => s.setVistaConversa);
  const missatges = useVida((s) => s.missatges);
  const carregarConversa = useVida((s) => s.carregarConversa);
  const novaConversa = useVida((s) => s.novaConversa);
  const midaFont = useVida((s) => s.midaFont);
  const setMidaFont = useVida((s) => s.setMidaFont);
  const tema = useVida((s) => s.tema);
  const setTema = useVida((s) => s.setTema);
  const mostrarBarretina = useVida((s) => s.mostrarBarretina);
  const setMostrarBarretina = useVida((s) => s.setMostrarBarretina);
  const queryClient = useQueryClient();

  const [cercaInput, setCercaInput] = useState('');
  const [cercaDebounced, setCercaDebounced] = useState('');
  const [configOberta, setConfigOberta] = useState(false);
  const [confirmEsborrar, setConfirmEsborrar] = useState(false);
  const [seguretatOberta, setSeguretatOberta] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setCercaDebounced(cercaInput), 250);
    return () => clearTimeout(t);
  }, [cercaInput]);

  const { data: converses = [], isLoading } = useConverses(cercaDebounced);
  const conversaIds = useMemo(() => converses.map((c) => c.conversa_id), [converses]);
  const detallsConverses = useDetallsConverses(conversaIds);
  const obrirConversa = useObrirConversa();
  const esborrarConversa = useEsborrarConversa();
  const esborrarTotes = useEsborrarTotesConverses();
  const { data: bloquejades = [] } = useConsultesBloquejades(seguretatOberta);

  const respostesActives = useMemo<Resposta[]>(() => {
    const resultat: Resposta[] = [];
    for (const msg of missatges) {
      if (msg.rol === 'assistent') {
        resultat.push(msg.resposta);
      }
    }
    return resultat;
  }, [missatges]);

  useEffect(() => {
    if (!conversaIdActiva || respostesActives.length === 0) return;
    queryClient.setQueryData<Conversa>(conversaDetallQueryKey(conversaIdActiva), (anterior) => ({
      conversa_id: conversaIdActiva,
      titol: anterior?.titol ?? respostesActives[0]?.pregunta.slice(0, 60) ?? '',
      consultes: respostesActives,
    }));
  }, [conversaIdActiva, queryClient, respostesActives]);

  const handleObrir = async (id: string) => {
    if (id === conversaIdActiva) {
      setVistaConversa('xat');
      return;
    }
    const conversa = await obrirConversa.mutateAsync(id);
    carregarConversa(conversa, 'xat');
  };

  const handleObrirGrafics = async (id: string) => {
    if (id === conversaIdActiva) {
      setVistaConversa('grafics');
      return;
    }
    const conversa = await obrirConversa.mutateAsync(id);
    carregarConversa(conversa, 'grafics');
  };

  const handleEsborrarUna = async (id: string) => {
    await esborrarConversa.mutateAsync(id);
    if (conversaIdActiva === id) {
      novaConversa();
    }
  };

  const handleEsborrarTotes = async () => {
    await esborrarTotes.mutateAsync();
    novaConversa();
    setConfirmEsborrar(false);
    setConfigOberta(false);
  };

  return (
    <>
      <AnimatePresence initial={false}>
        {sidebarOberta ? (
          <motion.aside
            key="vida-sidebar"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 272, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="flex h-full shrink-0 flex-col overflow-hidden border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)]"
          >
            <div className="flex h-[72px] shrink-0 items-center justify-between px-4">
              <div className="flex items-center gap-2.5">
                <MiniOrb size={29} />
                <span className="text-[1.3rem] font-extrabold leading-none tracking-tight text-[var(--text-primary)]">
                  {TEXTOS_COMU.marca}
                </span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleSidebar}
                title={TEXTOS_HISTORIAL.plegarBarra}
              >
                <PanelLeftClose className="h-4 w-4 text-[var(--text-secondary)]" />
              </Button>
            </div>

            <div className="px-3 pb-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
                <input
                  type="text"
                  value={cercaInput}
                  onChange={(ev) => setCercaInput(ev.target.value)}
                  placeholder={TEXTOS_HISTORIAL.cercaPlaceholder}
                  className="h-9 w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] outline-none focus:border-[var(--orb-mid)]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-3 pb-3">
              {isLoading ? (
                <p className="px-2 py-4 text-xs text-[var(--text-secondary)]">
                  {TEXTOS_HISTORIAL.carregant}
                </p>
              ) : converses.length === 0 ? (
                <p className="px-2 py-4 text-xs text-[var(--text-secondary)]">
                  {TEXTOS_HISTORIAL.buit}
                </p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {converses.map((conv) => {
                    const active = conv.conversa_id === conversaIdActiva;
                    const consultes: readonly Resposta[] = active
                      ? respostesActives
                      : (detallsConverses[conv.conversa_id]?.consultes ?? []);
                    const tipusGrafics = extreureTipusGrafics(consultes);
                    const nGrafics = extreureRespostesAmbGrafic(consultes).length;
                    const graficsActius = active && vistaConversa === 'grafics';

                    return (
                      <li
                        key={conv.conversa_id}
                        className={`group flex items-start justify-between gap-1.5 rounded-xl px-2.5 py-2 transition-colors ${
                          active ? 'bg-[var(--bg-user-bubble)]' : 'hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => void handleObrir(conv.conversa_id)}
                            className="w-full text-left cursor-pointer"
                          >
                            <div className="truncate text-xs font-semibold text-[var(--text-primary)]">
                              {conv.titol}
                            </div>
                            <div className="mt-0.5 text-[10px] text-[var(--text-secondary)]">
                              {formatDataHora(conv.actualitzada)} · {conv.n_consultes}
                            </div>
                          </button>

                          {tipusGrafics.length > 0 ? (
                            <ChartTypeIconsStrip tipus={tipusGrafics} className="mt-1.5" />
                          ) : null}
                        </div>

                        <div className="flex shrink-0 items-center gap-0.5 pt-0.5">
                          {nGrafics > 0 ? (
                            <Tooltip
                              portal
                              side="top"
                              align="end"
                              content={TEXTOS_HISTORIAL.veureGrafics}
                            >
                              <button
                                type="button"
                                onClick={() => void handleObrirGrafics(conv.conversa_id)}
                                aria-label={TEXTOS_HISTORIAL.veureGrafics}
                                className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors cursor-pointer ${
                                  graficsActius
                                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-foreground)] shadow-xs'
                                    : 'text-[var(--text-secondary)] opacity-75 hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] group-hover:opacity-100'
                                }`}
                              >
                                <ChartColumn className="h-3.5 w-3.5" />
                              </button>
                            </Tooltip>
                          ) : null}

                          <div className="flex items-center opacity-0 transition-opacity group-hover:opacity-100">
                            {EXCEL_CONVERSA_DISPONIBLE ? (
                              <a
                                href={exportUrls.conversa(conv.conversa_id)}
                                download
                                title={TEXTOS_HISTORIAL.exportarExcel}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                              >
                                <FileSpreadsheet className="h-3.5 w-3.5" />
                              </a>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => void handleEsborrarUna(conv.conversa_id)}
                              title={TEXTOS_HISTORIAL.esborrarConversa}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--error-bg)] hover:text-[var(--error-text)] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="border-t border-[var(--border-subtle)] p-3">
              <Button
                variant="ghost"
                className="w-full justify-start rounded-xl px-3"
                onClick={() => setConfigOberta(true)}
              >
                <Settings className="h-4 w-4 text-[var(--text-secondary)]" />
                <span className="text-xs font-semibold">{TEXTOS_HISTORIAL.configuracio}</span>
              </Button>
            </div>
          </motion.aside>
        ) : null}
      </AnimatePresence>

      <Dialog
        open={configOberta}
        onOpenChange={(open) => {
          setConfigOberta(open);
          if (!open) setConfirmEsborrar(false);
        }}
        title={TEXTOS_HISTORIAL.configuracio}
        description={TEXTOS_HISTORIAL.configuracioDesc}
        closeLabel={TEXTOS_COMU.tanca}
      >
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-semibold">{TEXTOS_HISTORIAL.midaFont}</span>
            <Tabs
              value={midaFont}
              onChange={setMidaFont}
              options={[
                { value: 'small', label: TEXTOS_HISTORIAL.fontPetita },
                { value: 'large', label: TEXTOS_HISTORIAL.fontGran },
              ]}
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-semibold">{TEXTOS_HISTORIAL.tema}</span>
            <Tabs
              value={tema}
              onChange={setTema}
              options={[
                {
                  value: 'light',
                  label: TEXTOS_HISTORIAL.temaClar,
                  icon: <Sun className="h-3.5 w-3.5" />,
                },
                {
                  value: 'dark',
                  label: TEXTOS_HISTORIAL.temaFosc,
                  icon: <Moon className="h-3.5 w-3.5" />,
                },
              ]}
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {TEXTOS_HISTORIAL.barretina}
              </div>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {TEXTOS_HISTORIAL.barretinaDesc}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={mostrarBarretina}
              aria-label={TEXTOS_HISTORIAL.barretina}
              onClick={() => setMostrarBarretina(!mostrarBarretina)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                mostrarBarretina
                  ? 'border-[var(--orb-shadow)] bg-[var(--accent-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-sidebar)]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full shadow-xs transition-transform ${
                  mostrarBarretina
                    ? 'translate-x-5 bg-[var(--accent-primary-foreground)]'
                    : 'translate-x-1 bg-[var(--text-secondary)]'
                }`}
              />
            </button>
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-4">
            {!confirmEsborrar ? (
              <Button variant="destructive" size="sm" onClick={() => setConfirmEsborrar(true)}>
                <Trash2 className="h-3.5 w-3.5" />
                {TEXTOS_HISTORIAL.esborrarHistorial}
              </Button>
            ) : (
              <div className="flex flex-col gap-2.5 rounded-2xl bg-[var(--error-bg)]/60 p-3">
                <p className="text-xs font-semibold text-[var(--error-text)]">
                  {TEXTOS_HISTORIAL.confirmarEsborrar}
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setConfirmEsborrar(false)}>
                    {TEXTOS_HISTORIAL.cancelar}
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => void handleEsborrarTotes()}
                  >
                    {TEXTOS_HISTORIAL.confirmar}
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-3">
            <Button
              variant="ghost"
              size="sm"
              className="text-[var(--text-secondary)]"
              onClick={() => {
                setConfigOberta(false);
                setSeguretatOberta(true);
              }}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              {TEXTOS_HISTORIAL.seguretatBoto}
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={seguretatOberta}
        onOpenChange={setSeguretatOberta}
        title={TEXTOS_HISTORIAL.seguretatTitol}
        closeLabel={TEXTOS_COMU.tanca}
      >
        <div className="flex max-h-80 flex-col gap-2.5 overflow-y-auto">
          {bloquejades.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)]">{TEXTOS_HISTORIAL.seguretatBuit}</p>
          ) : (
            bloquejades.map((item) => (
              <div
                key={item.consulta_id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                  <span className="font-mono">{item.consulta_id}</span>
                  <span>{formatDataHora(item.data)}</span>
                </div>
                <pre className="mt-1.5 overflow-x-auto rounded-lg bg-[var(--bg-surface)] p-2 font-mono text-xs text-[var(--error-text)]">
                  {item.sql}
                </pre>
                <p className="mt-1.5 text-xs text-[var(--text-primary)]">{item.motiu}</p>
              </div>
            ))
          )}
        </div>
      </Dialog>
    </>
  );
}
