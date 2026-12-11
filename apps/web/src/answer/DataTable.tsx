import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';
import { useMemo } from 'react';

import type { Camp, Fila, Taula } from '@/api/types';
import { Badge } from '@/components/ui/badge';
import { useVida } from '@/state/store';
import { formatEnter, formatValor } from '@/theme/format';
import { TEXTOS_COMU } from '@/theme/textos/comu';

export interface DataTableProps {
  consultaId: string;
  taula: Taula;
  compact?: boolean;
}

function isNumericCamp(camp: Camp): boolean {
  return camp.tipus === 'enter' || camp.tipus === 'decimal' || camp.tipus === 'percentatge';
}

export function DataTable({ consultaId, taula, compact = false }: DataTableProps) {
  const cerca = useVida((s) => s.artefactes[consultaId]?.cercaTaula ?? '');
  const ordre = useVida((s) => s.artefactes[consultaId]?.ordreTaula ?? null);
  const setCercaTaula = useVida((s) => s.setCercaTaula);
  const setOrdreTaula = useVida((s) => s.setOrdreTaula);

  const sorting: SortingState = useMemo(
    () => (ordre ? [{ id: ordre.camp, desc: ordre.desc }] : []),
    [ordre],
  );

  const columns = useMemo<ColumnDef<Fila>[]>(
    () =>
      taula.columnes.map((camp) => ({
        id: camp.camp,
        accessorFn: (row) => row[camp.camp],
        header: camp.etiqueta,
        meta: { camp },
        cell: ({ getValue }) => {
          const val = getValue() as Fila[string];
          return (
            <span className={isNumericCamp(camp) ? 'tabular-nums font-medium' : ''}>
              {formatValor(val, camp)}
            </span>
          );
        },
      })),
    [taula.columnes],
  );

  const table = useReactTable({
    data: taula.files,
    columns,
    state: {
      sorting,
      globalFilter: cerca,
    },
    onSortingChange: (updater) => {
      const next = typeof updater === 'function' ? updater(sorting) : updater;
      const first = next[0];
      setOrdreTaula(consultaId, first ? { camp: first.id, desc: first.desc } : null);
    },
    onGlobalFilterChange: (val) => {
      setCercaTaula(consultaId, String(val ?? ''));
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  const rows = table.getRowModel().rows;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
          <input
            type="text"
            value={cerca}
            onChange={(ev) => setCercaTaula(consultaId, ev.target.value)}
            placeholder={TEXTOS_COMU.taula.cercaPlaceholder}
            className="h-8 w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] outline-none focus:border-[var(--orb-mid)]"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="tabular-nums text-[11px] font-medium text-[var(--text-secondary)]">
            {TEXTOS_COMU.taula.filesTotals(rows.length, taula.files_totals)}
          </span>
          {taula.truncada ? <Badge variant="amber">{TEXTOS_COMU.taula.truncadaAvis}</Badge> : null}
        </div>
      </div>

      <div
        className={`overflow-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] ${
          compact ? 'max-h-64' : 'max-h-[420px]'
        }`}
      >
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 bg-[var(--bg-sidebar)] text-[var(--text-secondary)]">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="border-b border-[var(--border-subtle)]">
                {hg.headers.map((header) => {
                  const camp = (header.column.columnDef.meta as { camp?: Camp } | undefined)?.camp;
                  const numeric = camp ? isNumericCamp(camp) : false;
                  const sorted = header.column.getIsSorted();

                  return (
                    <th
                      key={header.id}
                      onClick={header.column.getToggleSortingHandler()}
                      className={`select-none px-3.5 py-2.5 font-semibold cursor-pointer hover:text-[var(--text-primary)] ${
                        numeric ? 'text-right' : 'text-left'
                      }`}
                    >
                      <span
                        className={`inline-flex items-center gap-1 ${
                          numeric ? 'flex-row-reverse' : ''
                        }`}
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {sorted === 'asc' ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : sorted === 'desc' ? (
                          <ArrowDown className="h-3 w-3" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </span>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={taula.columnes.length}
                  className="px-4 py-6 text-center text-xs text-[var(--text-secondary)]"
                >
                  {TEXTOS_COMU.taula.senseResultats}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-[var(--border-grid)] last:border-b-0 hover:bg-[var(--bg-canvas)]"
                >
                  {row.getVisibleCells().map((cell) => {
                    const camp = (cell.column.columnDef.meta as { camp?: Camp } | undefined)?.camp;
                    const numeric = camp ? isNumericCamp(camp) : false;
                    return (
                      <td
                        key={cell.id}
                        className={`px-3.5 py-2 text-[var(--text-primary)] ${
                          numeric ? 'text-right tabular-nums' : 'text-left'
                        }`}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {taula.truncada ? (
        <p className="text-[11px] text-[var(--text-secondary)]">
          Total al servidor: {formatEnter(taula.files_totals)} files.
        </p>
      ) : null}
    </div>
  );
}
