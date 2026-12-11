import { apiClient, resolveApiUrl, USE_MOCKS } from './client';
import { runMockSseStream } from './mocks/mockService';
import type {
  EventAudio,
  EventError,
  EventEstat,
  EventFi,
  EventResultat,
  EventTranscripcio,
} from './types';

export interface SseHandlers {
  onTranscripcio: (event: EventTranscripcio) => void;
  onEstat: (event: EventEstat) => void;
  onAudio: (event: EventAudio) => void;
  onResultat: (event: EventResultat) => void;
  onFi: (event: EventFi) => void;
  onError: (event: EventError) => void;
}

const MAX_RETRIES = 2;
const POLL_INTERVAL_MS = 1000;

function parseJson<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function subscribeConsultaEvents(
  consultaId: string,
  eventsUrl: string,
  handlers: SseHandlers,
): () => void {
  if (USE_MOCKS) {
    return runMockSseStream(consultaId, handlers);
  }

  let closed = false;
  let retries = 0;
  let source: EventSource | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let pollTimer: ReturnType<typeof setInterval> | null = null;

  const cleanup = () => {
    closed = true;
    if (source) {
      source.close();
      source = null;
    }
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  };

  const startPollingFallback = () => {
    if (closed || pollTimer) return;

    pollTimer = setInterval(() => {
      void (async () => {
        if (closed) return;
        try {
          const estat = await apiClient.getConsulta(consultaId);
          if (closed) return;

          if (estat.ultim_estat) {
            handlers.onEstat({ estat: estat.ultim_estat, missatge: null });
          }

          if (estat.estat === 'acabada' && estat.resposta) {
            handlers.onResultat(estat.resposta);
            handlers.onFi({ consulta_id: consultaId });
            cleanup();
          } else if (estat.estat === 'error') {
            handlers.onError(
              estat.error ?? {
                error: {
                  codi: 'ERROR_INTERN',
                  missatge: 'No s’ha pogut completar la consulta.',
                  consulta_id: consultaId,
                },
              },
            );
            cleanup();
          }
        } catch {
          if (closed) return;
          handlers.onError({
            error: {
              codi: 'ERROR_INTERN',
              missatge: 'S’ha perdut la connexió amb el servidor.',
              consulta_id: consultaId,
            },
          });
          cleanup();
        }
      })();
    }, POLL_INTERVAL_MS);
  };

  const connect = () => {
    if (closed) return;

    const url = resolveApiUrl(eventsUrl);
    const es = new EventSource(url);
    source = es;

    es.addEventListener('transcripcio', (ev: MessageEvent<string>) => {
      const data = parseJson<EventTranscripcio>(ev.data);
      if (data) handlers.onTranscripcio(data);
    });

    es.addEventListener('estat', (ev: MessageEvent<string>) => {
      const data = parseJson<EventEstat>(ev.data);
      if (data) handlers.onEstat(data);
    });

    es.addEventListener('audio', (ev: MessageEvent<string>) => {
      const data = parseJson<EventAudio>(ev.data);
      if (data) handlers.onAudio(data);
    });

    es.addEventListener('resultat', (ev: MessageEvent<string>) => {
      const data = parseJson<EventResultat>(ev.data);
      if (data) handlers.onResultat(data);
    });

    es.addEventListener('fi', (ev: MessageEvent<string>) => {
      const data = parseJson<EventFi>(ev.data) ?? { consulta_id: consultaId };
      handlers.onFi(data);
      cleanup();
    });

    es.addEventListener('error', (ev: Event) => {
      if (closed) return;

      const msgEv = ev as MessageEvent<string>;
      if (typeof msgEv.data === 'string' && msgEv.data.length > 0) {
        const parsed = parseJson<EventError>(msgEv.data);
        if (parsed) {
          handlers.onError(parsed);
          cleanup();
          return;
        }
      }

      es.close();
      source = null;

      if (retries < MAX_RETRIES) {
        retries += 1;
        retryTimer = setTimeout(connect, 500 * retries);
      } else {
        startPollingFallback();
      }
    });
  };

  connect();

  return cleanup;
}
