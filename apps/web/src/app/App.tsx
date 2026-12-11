import { PanelLeftOpen, Plus } from 'lucide-react';
import { LayoutGroup } from 'motion/react';
import { useEffect } from 'react';

import { ArtifactOverlay } from '@/answer/ArtifactOverlay';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { InformeDialog } from '@/export/InformeDialog';
import { HistoryDrawer } from '@/history/HistoryDrawer';
import { MiniOrb } from '@/orb/OrbScene';
import { useVida } from '@/state/store';
import { TEXTOS_COMU } from '@/theme/textos/comu';
import { TEXTOS_HISTORIAL } from '@/theme/textos/historial';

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

  useEffect(() => {
    document.documentElement.setAttribute('data-font-size', midaFont);
  }, [midaFont]);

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
                  <MiniOrb size={22} />
                  <span className="text-base font-extrabold tracking-tight">
                    {TEXTOS_COMU.marca}
                  </span>
                </>
              ) : null}

              {IS_MOCK_MODE ? <Badge variant="amber">{TEXTOS_COMU.modeMocksBadge}</Badge> : null}
            </div>

            <div className="flex items-center gap-2">
              {IS_MOCK_MODE ? (
                <>
                  <MockChartSimulator />
                  <MockDisparateSimulator />
                </>
              ) : null}
              <Button variant="outline" size="sm" onClick={novaConversa} className="h-9 px-4">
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
