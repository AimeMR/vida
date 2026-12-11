import { ChevronDown, Download, FileSpreadsheet, FileText, Package } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { EXCEL_CONVERSA_DISPONIBLE, exportUrls } from '@/state/queries/converses';
import { TEXTOS_EXPORT } from '@/theme/textos/export';

// P12-3 (Aimé): descàrregues d'una resposta (xlsx, csv, parquet).

export interface DownloadMenuProps {
  consultaId: string;
  conversaId?: string | null;
}

export function DownloadMenu({ consultaId, conversaId }: DownloadMenuProps) {
  return (
    <DropdownMenu
      trigger={
        <Button variant="outline" size="sm">
          <Download className="h-3.5 w-3.5" />
          {TEXTOS_EXPORT.descarregar}
          <ChevronDown className="h-3 w-3 opacity-60" />
        </Button>
      }
    >
      {(close) => (
        <div className="flex flex-col">
          <DropdownMenuItem href={exportUrls.consulta(consultaId, 'xlsx')} download onClick={close}>
            <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--mint-series)]" />
            {TEXTOS_EXPORT.excelResposta}
          </DropdownMenuItem>
          <DropdownMenuItem href={exportUrls.consulta(consultaId, 'csv')} download onClick={close}>
            <FileText className="h-3.5 w-3.5 text-[var(--sky-series)]" />
            {TEXTOS_EXPORT.csvResposta}
          </DropdownMenuItem>
          <DropdownMenuItem
            href={exportUrls.consulta(consultaId, 'parquet')}
            download
            onClick={close}
          >
            <Package className="h-3.5 w-3.5 text-[var(--peach-series)]" />
            {TEXTOS_EXPORT.parquetResposta}
          </DropdownMenuItem>
          {EXCEL_CONVERSA_DISPONIBLE && conversaId ? (
            <DropdownMenuItem
              href={exportUrls.conversa(conversaId)}
              download
              onClick={close}
              className="mt-1 border-t border-[var(--border-subtle)] pt-2"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--amber-series)]" />
              {TEXTOS_EXPORT.excelConversa}
            </DropdownMenuItem>
          ) : null}
        </div>
      )}
    </DropdownMenu>
  );
}
