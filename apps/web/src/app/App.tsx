import { Moon, PanelLeftOpen, Plus, Sun, Volume2, VolumeX } from 'lucide-react';
import { LayoutGroup } from 'motion/react';
import { useLayoutEffect } from 'react';

import { ArtifactOverlay } from '@/answer/ArtifactOverlay';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import { InformeDialog } from '@/export/InformeDialog';
import { HistoryDrawer } from '@/history/HistoryDrawer';
import { MiniOrb } from '@/orb/OrbScene';
import { useDreceraVeu } from '@/orb/useDreceraVeu';
import { useVida } from '@/state/store';
import { TEXTOS_COMU } from '@/theme/textos/comu';
import { TEXTOS_HISTORIAL } from '@/theme/textos/historial';

import { ConnexioBadge } from './ConnexioBadge';
import { LayoutConversa } from './LayoutConversa';
import { LayoutInici } from './LayoutInici';
import { MockChartSimulator } from './MockChartSimulator';
import { MockDisparateSimulator } from './MockDisparateSimulator';

const IS_MOCK_MODE = import.meta.env.VITE_USE_MOCKS === 'true';

export function App() {
  const layout = useVida((s) => s.layout);
  const sidebarOberta = useVida((s) => s.sidebarOberta);
  const toggleSidebar = useVida((s) => s.toggleSidebar);
  const novaConversa = useVida((s) => s.novaConversa);
  const midaFont = useVida((s) => s.midaFont);
  const tema = useVida((s) => s.tema);
  const toggleTema = useVida((s) => s.toggleTema);
  const respostaVeu = useVida((s) => s.respostaVeu);
  const setRespostaVeu = useVida((s) => s.setRespostaVeu);
  useDreceraVeu(); // Espai per parlar, Esc per acabar (Enric)

  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-font-size', midaFont);
  }, [midaFont]);

  useLayoutEffect(() => {
    document.documentElement.setAttribute('data-theme', tema);
  }, [tema]);

  return (
    <LayoutGroup>
      <div className="flex h-screen w-screen overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <HistoryDrawer />

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <header className="flex h-[72px] shrink-0 items-center justify-between px-5">
            <div className="flex items-center gap-2.5">
              {!sidebarOberta ? (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={toggleSidebar}
                    title={TEXTOS_HISTORIAL.obrirBarra}
                  >
                    <PanelLeftOpen className="h-4 w-4 text-[var(--text-secondary)]" />
                  </Button>
                  <MiniOrb size={29} />
                  <span className="text-[1.3rem] font-extrabold leading-none tracking-tight">
                    {TEXTOS_COMU.marca}
                  </span>
                </>
              ) : null}

              {IS_MOCK_MODE ? (
                <Tooltip side="bottom" align="start" content={TEXTOS_COMU.modeMocksTooltip}>
                  <Badge variant="amber">{TEXTOS_COMU.modeMocksBadge}</Badge>
                </Tooltip>
              ) : (
                <ConnexioBadge />
              )}
            </div>

            <div className="flex items-center gap-2">
              {IS_MOCK_MODE ? (
                <>
                  <MockChartSimulator />
                  <MockDisparateSimulator />
                </>
              ) : null}

              <Tooltip
                side="bottom"
                align="end"
                content={
                  tema === 'dark'
                    ? TEXTOS_COMU.temaToggle.canviarAClar
                    : TEXTOS_COMU.temaToggle.canviarAFosc
                }
              >
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={toggleTema}
                  aria-label={
                    tema === 'dark'
                      ? TEXTOS_COMU.temaToggle.canviarAClar
                      : TEXTOS_COMU.temaToggle.canviarAFosc
                  }
                  className="h-9 w-9 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  {tema === 'dark' ? (
                    <Sun className="h-4 w-4 text-[var(--accent-primary)]" />
                  ) : (
                    <Moon className="h-4 w-4" />
                  )}
                </Button>
              </Tooltip>

              <Tooltip
                side="bottom"
                align="end"
                content={
                  respostaVeu
                    ? TEXTOS_COMU.veuToggle.tooltipActiva
                    : TEXTOS_COMU.veuToggle.tooltipSilenciada
                }
              >
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-pressed={respostaVeu}
                  onClick={() => setRespostaVeu(!respostaVeu)}
                  className={
                    respostaVeu
                      ? 'h-9 border-[var(--orb-shadow)] bg-[var(--accent-primary)]/45 px-3 text-[var(--text-primary)] hover:bg-[var(--accent-primary)]/65'
                      : 'h-9 px-3 text-[var(--text-secondary)]'
                  }
                >
                  {respostaVeu ? (
                    <Volume2 className="h-4 w-4 text-[var(--text-primary)]" />
                  ) : (
                    <VolumeX className="h-4 w-4 text-[var(--text-secondary)]" />
                  )}
                  <span className="hidden sm:inline">
                    {respostaVeu ? TEXTOS_COMU.veuToggle.activa : TEXTOS_COMU.veuToggle.silenciada}
                  </span>
                </Button>
              </Tooltip>

              <Button variant="default" size="sm" onClick={novaConversa} className="h-9 px-4">
                <Plus className="h-4 w-4" />
                {TEXTOS_COMU.novaConversa}
              </Button>
            </div>
          </header>

          {layout === 'inici' ? <LayoutInici /> : <LayoutConversa />}
        </div>

        <ArtifactOverlay />
        <InformeDialog />
      </div>
    </LayoutGroup>
  );
}
