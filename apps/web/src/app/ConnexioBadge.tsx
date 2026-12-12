import { Tooltip } from '@/components/ui/tooltip';
import { useSalut } from '@/state/queries/salut';
import { TEXTOS_COMU } from '@/theme/textos/comu';

type EstatModel = 'ok' | 'degradat' | 'caigut';

function modelDotClass(estat: EstatModel): string {
  if (estat === 'ok') return 'bg-[#46c989]';
  if (estat === 'degradat') return 'bg-[#f4c430]';
  return 'bg-[var(--error-soft)]';
}

export function ConnexioBadge() {
  const { data, isLoading, isError } = useSalut();
  const textos = TEXTOS_COMU.connexio;

  if (isLoading && !data) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)]">
        <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--text-secondary)]" />
        <span>{textos.comprovant}</span>
      </span>
    );
  }

  if (isError || !data) {
    return (
      <Tooltip side="bottom" align="start" content={textos.senseConnexioTooltip}>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--error-soft)] bg-[var(--error-bg)]/60 px-2.5 py-1 text-xs font-semibold text-[var(--error-text)]">
          <span className="h-2 w-2 rounded-full bg-[var(--error-soft)] ring-2 ring-[var(--error-bg)]" />
          <span>{textos.senseConnexio}</span>
        </span>
      </Tooltip>
    );
  }

  const fakes = data.fakes ?? [];
  const teFakes = fakes.length > 0;
  const models = Object.entries(data.models ?? {});
  const algunNoOk = data.estat === 'degradat' || models.some(([, estat]) => estat !== 'ok');
  const esRealOk = !teFakes && !algunNoOk;

  const etiqueta = esRealOk ? textos.apiReal : teFakes ? textos.apiFakes : textos.degradat;
  const pillClass = esRealOk
    ? 'border-[var(--mint-ring)] bg-[var(--mint-bg)]/55 text-[var(--mint-text)]'
    : 'border-[var(--amber-series)]/50 bg-[var(--amber-bg)]/60 text-[var(--amber-text)]';
  const dotClass = esRealOk
    ? 'bg-[#2eab6d] ring-2 ring-[var(--mint-bg)]'
    : 'bg-[var(--amber-series)] ring-2 ring-[var(--amber-bg)]';

  const tooltipContent = (
    <div className="flex flex-col gap-1.5 text-left">
      <div className="flex items-center justify-between gap-4 border-b border-current/15 pb-1 text-[11px] font-bold">
        <span>{textos.modelsTitol}</span>
        <span className="opacity-70">v{data.versio}</span>
      </div>
      <div className="flex flex-col gap-1">
        {models.map(([nom, estat]) => (
          <div key={nom} className="flex items-center justify-between gap-4 text-[11px]">
            <span className="font-mono opacity-90">{nom}</span>
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <span className={`h-1.5 w-1.5 rounded-full ${modelDotClass(estat)}`} />
              {textos.estatModel[estat]}
            </span>
          </div>
        ))}
      </div>
      {teFakes ? (
        <div className="border-t border-current/15 pt-1 text-[10px] opacity-85">
          <span className="font-bold">{textos.fakesTitol}:</span> {fakes.join(', ')}
        </div>
      ) : null}
    </div>
  );

  return (
    <Tooltip side="bottom" align="start" content={tooltipContent}>
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${pillClass}`}
      >
        <span className={`h-2 w-2 rounded-full ${dotClass}`} />
        <span>{etiqueta}</span>
      </span>
    </Tooltip>
  );
}
