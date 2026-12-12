import { Download, FileText, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { getInformeFitxerUrl, useCrearInforme, useEstatInforme } from '@/state/queries/informes';
import { useVida } from '@/state/store';
import { TEXTOS_COMU } from '@/theme/textos/comu';
import { TEXTOS_INFORME } from '@/theme/textos/informe';

// Informe PDF (propietari: Aimé, cedit per Gerard — D61).

export function InformeDialog() {
  const consultaId = useVida((s) => s.informeDialogConsultaId);
  const informeId = useVida((s) => s.informeActiuId);
  const tancarInformeDialog = useVida((s) => s.tancarInformeDialog);
  const setInformeActiu = useVida((s) => s.setInformeActiu);

  const crearInforme = useCrearInforme();
  const estatInforme = useEstatInforme(informeId);

  const open = Boolean(consultaId);
  const isGenerating = crearInforme.isPending || estatInforme.data?.estat === 'generant';
  const isReady = estatInforme.data?.estat === 'llest' && Boolean(informeId);
  const isError = crearInforme.isError || estatInforme.data?.estat === 'error';

  const handleGenerar = async () => {
    if (!consultaId) return;
    const res = await crearInforme.mutateAsync({ consulta_ids: [consultaId] });
    setInformeActiu(res.informe_id);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          crearInforme.reset();
          tancarInformeDialog();
        }
      }}
      title={TEXTOS_INFORME.titolDialog}
      description={TEXTOS_INFORME.descripcio}
      closeLabel={TEXTOS_COMU.tanca}
    >
      <div className="flex flex-col gap-4">
        {isGenerating ? (
          <div className="flex items-center gap-3 rounded-2xl bg-[var(--bg-canvas)] p-4 text-sm text-[var(--text-primary)]">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--amber-series)]" />
            <span>{TEXTOS_INFORME.generant}</span>
          </div>
        ) : null}

        {isReady && informeId ? (
          <div className="flex flex-col gap-3 rounded-2xl bg-[var(--mint-bg)]/50 p-4">
            <p className="text-sm font-semibold text-[var(--mint-text)]">{TEXTOS_INFORME.llest}</p>
            <a
              href={getInformeFitxerUrl(informeId)}
              download
              className="inline-flex w-fit items-center gap-2 rounded-full bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-[var(--accent-primary-foreground)] hover:bg-[var(--accent-primary-hover)] transition-colors"
            >
              <Download className="h-4 w-4" />
              {TEXTOS_INFORME.descarregarPdf}
            </a>
          </div>
        ) : null}

        {isError ? (
          <div className="rounded-2xl bg-[var(--error-bg)] p-4 text-sm text-[var(--error-text)]">
            {estatInforme.data?.error?.error.missatge ?? TEXTOS_INFORME.error}
          </div>
        ) : null}

        {!isGenerating && !isReady ? (
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={tancarInformeDialog}>
              {TEXTOS_COMU.tanca}
            </Button>
            <Button onClick={() => void handleGenerar()}>
              <FileText className="h-4 w-4" />
              {TEXTOS_INFORME.generar}
            </Button>
          </div>
        ) : null}
      </div>
    </Dialog>
  );
}
