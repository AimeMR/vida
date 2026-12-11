import createClient from 'openapi-fetch';

import {
  mockCrearConsulta,
  mockCrearInforme,
  mockEsborrarConversa,
  mockEsborrarTotesConverses,
  mockGetConsulta,
  mockGetConversa,
  mockGetInforme,
  mockGetSalut,
  mockLlistarBloquejades,
  mockLlistarConverses,
  mockLlistarFonts,
  mockLlistarFrasesPont,
} from './mocks/mockService';
import type { paths } from './schema.d';
import type {
  ConsultaBloquejada,
  ConsultaCreada,
  Conversa,
  ConversaResum,
  EstatConsulta,
  EstatInforme,
  Font,
  FrasePont,
  InformeCreat,
  NovaConsulta,
  NouInforme,
  Salut,
} from './types';

export const API_BASE_URL: string = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

export const USE_MOCKS: boolean = import.meta.env.VITE_USE_MOCKS === 'true';

const httpClient = createClient<paths>({
  baseUrl: API_BASE_URL,
});

function extractErrorMessage(err: unknown, fallback: string): string {
  if (
    typeof err === 'object' &&
    err !== null &&
    'error' in err &&
    typeof (err as { error?: { missatge?: unknown } }).error?.missatge === 'string'
  ) {
    return (err as { error: { missatge: string } }).error.missatge;
  }
  return fallback;
}

export function resolveApiUrl(pathOrUrl: string): string {
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) {
    return pathOrUrl;
  }
  const baseOrigin = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
  if (pathOrUrl.startsWith('/api/')) {
    return `${baseOrigin}${pathOrUrl}`;
  }
  const normalizedBase = API_BASE_URL.replace(/\/$/, '');
  const normalizedPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${normalizedBase}${normalizedPath}`;
}

export const apiUrls = {
  exportConsulta: (consultaId: string, format: 'xlsx' | 'csv' | 'parquet'): string =>
    `${API_BASE_URL.replace(/\/$/, '')}/consultes/${encodeURIComponent(consultaId)}/export?format=${format}`,
  exportConversa: (conversaId: string): string =>
    `${API_BASE_URL.replace(/\/$/, '')}/converses/${encodeURIComponent(conversaId)}/export?format=xlsx`,
  dadesCsv: (consultaId: string): string =>
    `${API_BASE_URL.replace(/\/$/, '')}/consultes/${encodeURIComponent(consultaId)}/dades.csv`,
  powerBiPbids: (consultaId: string): string =>
    `${API_BASE_URL.replace(/\/$/, '')}/consultes/${encodeURIComponent(consultaId)}/powerbi.pbids`,
  informeFitxer: (informeId: string): string =>
    `${API_BASE_URL.replace(/\/$/, '')}/informes/${encodeURIComponent(informeId)}/fitxer`,
};

export const apiClient = {
  async crearConsulta(payload: NovaConsulta): Promise<ConsultaCreada> {
    if (USE_MOCKS) {
      return mockCrearConsulta(payload);
    }
    const { data, error } = await httpClient.POST('/consultes', { body: payload });
    if (error || !data) {
      throw new Error(extractErrorMessage(error, 'No s’ha pogut enviar la consulta.'));
    }
    return data;
  },

  async getConsulta(consultaId: string): Promise<EstatConsulta> {
    if (USE_MOCKS) {
      return mockGetConsulta(consultaId);
    }
    const { data, error } = await httpClient.GET('/consultes/{consulta_id}', {
      params: { path: { consulta_id: consultaId } },
    });
    if (error || !data) {
      throw new Error(
        extractErrorMessage(error, 'No s’ha pogut recuperar l’estat de la consulta.'),
      );
    }
    return data;
  },

  async llistarConverses(cerca?: string): Promise<ConversaResum[]> {
    if (USE_MOCKS) {
      return mockLlistarConverses(cerca);
    }
    const { data, error } = await httpClient.GET('/converses', {
      params: { query: cerca ? { cerca } : {} },
    });
    if (error || !data) {
      throw new Error(extractErrorMessage(error, 'No s’ha pogut carregar l’historial.'));
    }
    return data;
  },

  async getConversa(conversaId: string): Promise<Conversa> {
    if (USE_MOCKS) {
      return mockGetConversa(conversaId);
    }
    const { data, error } = await httpClient.GET('/converses/{conversa_id}', {
      params: { path: { conversa_id: conversaId } },
    });
    if (error || !data) {
      throw new Error(extractErrorMessage(error, 'No s’ha pogut obrir la conversa.'));
    }
    return data;
  },

  async esborrarConversa(conversaId: string): Promise<void> {
    if (USE_MOCKS) {
      return mockEsborrarConversa(conversaId);
    }
    const { error } = await httpClient.DELETE('/converses/{conversa_id}', {
      params: { path: { conversa_id: conversaId } },
    });
    if (error) {
      throw new Error(extractErrorMessage(error, 'No s’ha pogut esborrar la conversa.'));
    }
  },

  async esborrarTotesConverses(): Promise<void> {
    if (USE_MOCKS) {
      return mockEsborrarTotesConverses();
    }
    const { error } = await httpClient.DELETE('/converses');
    if (error) {
      throw new Error(extractErrorMessage(error, 'No s’ha pogut esborrar l’historial.'));
    }
  },

  async llistarFonts(): Promise<Font[]> {
    if (USE_MOCKS) {
      return mockLlistarFonts();
    }
    const { data, error } = await httpClient.GET('/fonts');
    if (error || !data) {
      throw new Error(extractErrorMessage(error, 'No s’han pogut carregar les fonts.'));
    }
    return data;
  },

  async getSalut(): Promise<Salut> {
    if (USE_MOCKS) {
      return mockGetSalut();
    }
    const { data, error } = await httpClient.GET('/salut');
    if (error || !data) {
      throw new Error(extractErrorMessage(error, 'El servidor no respon.'));
    }
    return data;
  },

  async llistarFrasesPont(): Promise<FrasePont[]> {
    if (USE_MOCKS) {
      return mockLlistarFrasesPont();
    }
    const { data, error } = await httpClient.GET('/audio/pont');
    if (error || !data) {
      throw new Error(extractErrorMessage(error, 'No s’han pogut carregar les frases pont.'));
    }
    return data;
  },

  async llistarBloquejades(): Promise<ConsultaBloquejada[]> {
    if (USE_MOCKS) {
      return mockLlistarBloquejades();
    }
    const { data, error } = await httpClient.GET('/seguretat/bloquejades');
    if (error || !data) {
      throw new Error(
        extractErrorMessage(error, 'No s’han pogut carregar les consultes bloquejades.'),
      );
    }
    return data;
  },

  async crearInforme(payload: NouInforme): Promise<InformeCreat> {
    if (USE_MOCKS) {
      return mockCrearInforme(payload);
    }
    const { data, error } = await httpClient.POST('/informes', { body: payload });
    if (error || !data) {
      throw new Error(extractErrorMessage(error, 'No s’ha pogut sol·licitar l’informe PDF.'));
    }
    return data;
  },

  async getInforme(informeId: string): Promise<EstatInforme> {
    if (USE_MOCKS) {
      return mockGetInforme(informeId);
    }
    const { data, error } = await httpClient.GET('/informes/{informe_id}', {
      params: { path: { informe_id: informeId } },
    });
    if (error || !data) {
      throw new Error(extractErrorMessage(error, 'No s’ha pogut comprovar l’estat de l’informe.'));
    }
    return data;
  },
};
