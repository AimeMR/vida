import type {
  ConsultaBloquejada,
  ConsultaCreada,
  Conversa,
  ConversaResum,
  EstatConsulta,
  EstatInforme,
  EventAudio,
  EventError,
  EventEstat,
  EventFi,
  EventResultat,
  EventTranscripcio,
  Font,
  FrasePont,
  InformeCreat,
  NovaConsulta,
  NouInforme,
  Resposta,
  Salut,
} from '../types';
import { FIXTURE_RESPOSTA_PASTIS, FIXTURE_RESPOSTA_TREEMAP } from './chartFixtures';
import {
  FIXTURE_BLOQUEJADES,
  FIXTURE_CONVERSES,
  FIXTURE_EVENTS_VEU_SSE,
  FIXTURE_FONTS,
  FIXTURE_FRASES_PONT,
  FIXTURE_RESPOSTA_BARRES,
  FIXTURE_RESPOSTA_LINIA,
  FIXTURE_RESPOSTA_MAPA,
  FIXTURE_RESPOSTA_XIFRA_UNICA,
  FIXTURE_SALUT,
  type MockFixtureVariant,
  seleccionarFixtureMock,
} from './fixtures';

export type { MockFixtureVariant };

interface ParsedSseEvent {
  event: string;
  data: unknown;
}

function clonarRespostaMock(
  resposta: Resposta,
  conversaId: string,
  consultaId: string,
  creada: string,
): Resposta {
  return {
    ...resposta,
    conversa_id: conversaId,
    consulta_id: consultaId,
    creada,
  };
}

const mockConverses = new Map<string, Conversa>([
  [
    'cv_03',
    {
      conversa_id: 'cv_03',
      titol: 'Població puntual de Barcelona',
      consultes: [
        clonarRespostaMock(
          FIXTURE_RESPOSTA_XIFRA_UNICA,
          'cv_03',
          'cq_mock_cv03_xifra',
          '2026-12-11T09:30:00Z',
        ),
      ],
    },
  ],
  [
    'cv_01',
    {
      conversa_id: 'cv_01',
      titol: FIXTURE_CONVERSES[0]?.titol ?? 'Població del Vallès Occidental',
      consultes: [
        clonarRespostaMock(
          FIXTURE_RESPOSTA_BARRES,
          'cv_01',
          'cq_mock_cv01_barres',
          '2026-12-11T10:14:00Z',
        ),
        clonarRespostaMock(
          FIXTURE_RESPOSTA_XIFRA_UNICA,
          'cv_01',
          'cq_mock_cv01_xifra',
          '2026-12-11T10:15:00Z',
        ),
        clonarRespostaMock(
          FIXTURE_RESPOSTA_MAPA,
          'cv_01',
          'cq_mock_cv01_mapa',
          '2026-12-11T10:16:00Z',
        ),
      ],
    },
  ],
  [
    'cv_02',
    {
      conversa_id: 'cv_02',
      titol: 'Anàlisi socioeconòmica de Catalunya',
      consultes: [
        clonarRespostaMock(
          FIXTURE_RESPOSTA_BARRES,
          'cv_02',
          'cq_mock_cv02_barres',
          '2026-12-11T11:05:00Z',
        ),
        clonarRespostaMock(
          FIXTURE_RESPOSTA_LINIA,
          'cv_02',
          'cq_mock_cv02_linia',
          '2026-12-11T11:07:00Z',
        ),
        clonarRespostaMock(
          FIXTURE_RESPOSTA_PASTIS,
          'cv_02',
          'cq_mock_cv02_pastis',
          '2026-12-11T11:09:00Z',
        ),
        clonarRespostaMock(
          FIXTURE_RESPOSTA_TREEMAP,
          'cv_02',
          'cq_mock_cv02_treemap',
          '2026-12-11T11:11:00Z',
        ),
        clonarRespostaMock(
          FIXTURE_RESPOSTA_MAPA,
          'cv_02',
          'cq_mock_cv02_mapa',
          '2026-12-11T11:13:00Z',
        ),
      ],
    },
  ],
]);

const mockRespostesPendents = new Map<string, { resposta: Resposta; respostaVeu: boolean }>();
const mockInformes = new Map<string, { creatEn: number }>();

let pendingMockVariant: MockFixtureVariant = 'equilibrat';

export function setPendingMockVariant(variant: MockFixtureVariant): void {
  pendingMockVariant = variant;
}

function consumePendingMockVariant(): MockFixtureVariant {
  const variant = pendingMockVariant;
  pendingMockVariant = 'equilibrat';
  return variant;
}

function parseSseText(raw: string): ParsedSseEvent[] {
  const blocks = raw.split(/\r?\n\r?\n/);
  const events: ParsedSseEvent[] = [];

  for (const block of blocks) {
    const lines = block
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith(':'));

    let event = 'message';
    const dataLines: string[] = [];

    for (const line of lines) {
      if (line.startsWith('event:')) {
        event = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length > 0) {
      try {
        events.push({ event, data: JSON.parse(dataLines.join('\n')) as unknown });
      } catch {
        // Ignora blocs mal formats als mocks
      }
    }
  }

  return events;
}

export async function mockCrearConsulta(payload: NovaConsulta): Promise<ConsultaCreada> {
  const conversaId = payload.conversa_id ?? `cv_${Date.now()}`;
  const variant = consumePendingMockVariant();
  const resposta = {
    ...seleccionarFixtureMock(payload.pregunta, payload.tipus_preferit, variant, {
      nivells: payload.nivells,
      consultaOrigenId: payload.consulta_origen_id,
      preguntarNivells: payload.preguntar_nivells,
      mode: payload.mode,
    }),
    conversa_id: conversaId,
  };

  mockRespostesPendents.set(resposta.consulta_id, {
    resposta,
    respostaVeu: payload.resposta_veu,
  });

  const existing = mockConverses.get(conversaId);
  if (existing) {
    existing.consultes = [...existing.consultes, resposta];
  } else {
    mockConverses.set(conversaId, {
      conversa_id: conversaId,
      titol: payload.pregunta.slice(0, 60),
      consultes: [resposta],
    });
  }

  return {
    consulta_id: resposta.consulta_id,
    conversa_id: conversaId,
    events_url: `/api/v1/consultes/${resposta.consulta_id}/events`,
  };
}

export async function mockGetConsulta(consultaId: string): Promise<EstatConsulta> {
  const pending = mockRespostesPendents.get(consultaId);
  if (pending) {
    return {
      consulta_id: consultaId,
      estat: 'acabada',
      ultim_estat: 'dibuixant',
      resposta: pending.resposta,
      error: null,
    };
  }

  return {
    consulta_id: consultaId,
    estat: 'acabada',
    ultim_estat: 'dibuixant',
    resposta: FIXTURE_RESPOSTA_BARRES,
    error: null,
  };
}

export interface MockStreamCallbacks {
  onTranscripcio?: (ev: EventTranscripcio) => void;
  onEstat?: (ev: EventEstat) => void;
  onAudio?: (ev: EventAudio) => void;
  onResultat?: (ev: EventResultat) => void;
  onFi?: (ev: EventFi) => void;
  onError?: (ev: EventError) => void;
}

export function runMockSseStream(consultaId: string, callbacks: MockStreamCallbacks): () => void {
  const pending = mockRespostesPendents.get(consultaId);
  const resposta = pending?.resposta ?? FIXTURE_RESPOSTA_BARRES;
  const respostaVeu = pending?.respostaVeu ?? false;

  const baseEvents = parseSseText(FIXTURE_EVENTS_VEU_SSE);
  const timers: ReturnType<typeof setTimeout>[] = [];
  let cancelled = false;

  let delay = 220;

  for (const item of baseEvents) {
    if (!respostaVeu && (item.event === 'transcripcio' || item.event === 'audio')) {
      continue;
    }
    if (!respostaVeu && item.event === 'estat' && (item.data as EventEstat).estat === 'parlant') {
      continue;
    }

    const scheduledDelay = delay;
    delay += item.event === 'resultat' ? 280 : 340;

    const timer = setTimeout(() => {
      if (cancelled) return;

      switch (item.event) {
        case 'transcripcio':
          callbacks.onTranscripcio?.({ text: resposta.pregunta });
          break;
        case 'estat':
          callbacks.onEstat?.(item.data as EventEstat);
          break;
        case 'audio':
          callbacks.onAudio?.(item.data as EventAudio);
          break;
        case 'resultat':
          callbacks.onResultat?.(resposta);
          break;
        case 'fi':
          callbacks.onFi?.({ consulta_id: resposta.consulta_id });
          break;
        case 'error':
          callbacks.onError?.(item.data as EventError);
          break;
      }
    }, scheduledDelay);

    timers.push(timer);
  }

  return () => {
    cancelled = true;
    for (const timer of timers) {
      clearTimeout(timer);
    }
  };
}

export async function mockLlistarConverses(cerca?: string): Promise<ConversaResum[]> {
  const list: ConversaResum[] = Array.from(mockConverses.values()).map((c) => {
    const first = c.consultes[0];
    const last = c.consultes[c.consultes.length - 1];
    return {
      conversa_id: c.conversa_id,
      titol: c.titol,
      creada: first?.creada ?? new Date().toISOString(),
      actualitzada: last?.creada ?? new Date().toISOString(),
      n_consultes: c.consultes.length,
    };
  });

  if (!cerca?.trim()) {
    return list.reverse();
  }

  const term = cerca.trim().toLowerCase();
  return list.filter((item) => item.titol.toLowerCase().includes(term)).reverse();
}

export async function mockGetConversa(conversaId: string): Promise<Conversa> {
  const found = mockConverses.get(conversaId);
  if (found) {
    return found;
  }
  return {
    conversa_id: conversaId,
    titol: FIXTURE_RESPOSTA_BARRES.pregunta.slice(0, 60),
    consultes: [FIXTURE_RESPOSTA_BARRES],
  };
}

export async function mockEsborrarConversa(conversaId: string): Promise<void> {
  mockConverses.delete(conversaId);
}

export async function mockEsborrarTotesConverses(): Promise<void> {
  mockConverses.clear();
}

export async function mockLlistarFonts(): Promise<Font[]> {
  return FIXTURE_FONTS;
}

export async function mockGetSalut(): Promise<Salut> {
  return FIXTURE_SALUT;
}

export async function mockLlistarFrasesPont(): Promise<FrasePont[]> {
  return FIXTURE_FRASES_PONT;
}

export async function mockLlistarBloquejades(): Promise<ConsultaBloquejada[]> {
  return FIXTURE_BLOQUEJADES;
}

export async function mockCrearInforme(payload: NouInforme): Promise<InformeCreat> {
  void payload;
  const informeId = `inf_mock_${Date.now()}`;
  mockInformes.set(informeId, { creatEn: Date.now() });
  return { informe_id: informeId };
}

export async function mockGetInforme(informeId: string): Promise<EstatInforme> {
  const entry = mockInformes.get(informeId);
  const elapsed = entry ? Date.now() - entry.creatEn : 5000;
  if (elapsed < 1800) {
    return {
      informe_id: informeId,
      estat: 'generant',
      fitxer_url: null,
      error: null,
    };
  }
  return {
    informe_id: informeId,
    estat: 'llest',
    fitxer_url: `/api/v1/informes/${informeId}/fitxer`,
    error: null,
  };
}
