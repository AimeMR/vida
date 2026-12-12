import { BarChart3, Check, ChevronDown, Copy, Download } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { exportUrls } from '@/state/queries/converses';
import { TEXTOS_EXPORT } from '@/theme/textos/export';

// Esquelet P2 (propietari: Aimé — P12 Extra Power BI).

export function PowerBiMenu({ consultaId }: { consultaId: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopyUrl = async (close: () => void) => {
    try {
      await navigator.clipboard.writeText(exportUrls.dadesCsv(consultaId));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Portapapers no disponible
    }
    close();
  };

  return (
    <DropdownMenu
      trigger={
        <Button variant="ghost" size="sm">
          <BarChart3 className="h-3.5 w-3.5" />
          {TEXTOS_EXPORT.powerBi}
          <ChevronDown className="h-3 w-3 opacity-60" />
        </Button>
      }
    >
      {(close) => (
        <div className="flex flex-col">
          <DropdownMenuItem onClick={() => void handleCopyUrl(close)}>
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[var(--mint-series)]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? TEXTOS_EXPORT.urlCopiada : TEXTOS_EXPORT.copiarUrlCsv}
          </DropdownMenuItem>
          <DropdownMenuItem href={exportUrls.powerBiPbids(consultaId)} download onClick={close}>
            <Download className="h-3.5 w-3.5" />
            {TEXTOS_EXPORT.descarregarPbids}
          </DropdownMenuItem>
        </div>
      )}
    </DropdownMenu>
  );
}
