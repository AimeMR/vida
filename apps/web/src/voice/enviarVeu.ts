// POST /consultes/veu (propietari: Enric — P9-3).
// Capa api/voice: el slice de veu la fa servir; cap component la crida directament.

import { API_BASE_URL, USE_MOCKS } from '@/api/client';
import { mockCrearConsulta } from '@/api/mocks/mockService';
import type { ConsultaCreada } from '@/api/types';
import { TEXTOS_VEU } from '@/theme/textos/veu';

export interface OpcionsVeu {
  conversaId: string | null;
  respostaVeu: boolean;
}

export async function enviarConsultaVeu(wav: Blob, opcions: OpcionsVeu): Promise<ConsultaCreada> {
  if (USE_MOCKS) {
    return mockCrearConsulta({
      pregunta: 'Pregunta per veu',
      conversa_id: opcions.conversaId,
      resposta_veu: opcions.respostaVeu,
      tipus_preferit: null,
      font_preferida: null,
    });
  }

  const form = new FormData();
  form.append('audio', wav, 'pregunta.wav');
  if (opcions.conversaId) form.append('conversa_id', opcions.conversaId);
  form.append('resposta_veu', String(opcions.respostaVeu));

  let resposta: Response;
  try {
    resposta = await fetch(`${API_BASE_URL}/consultes/veu`, { method: 'POST', body: form });
  } catch {
    throw new Error(TEXTOS_VEU.errorEnviament);
  }
  if (!resposta.ok) {
    throw new Error(await missatgeDeError(resposta));
  }
  return (await resposta.json()) as ConsultaCreada;
}

/** POST /tts: MP3 d'un text («Torna-ho a dir» d'una resposta sense veu). `null` si no es pot. */
export async function sintetitzarText(text: string): Promise<ArrayBuffer | null> {
  if (USE_MOCKS) return null;
  try {
    const resposta = await fetch(`${API_BASE_URL}/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text.slice(0, 1000) }), // el contracte en permet 1.000
    });
    return resposta.ok ? await resposta.arrayBuffer() : null;
  } catch {
    return null;
  }
}

async function missatgeDeError(resposta: Response): Promise<string> {
  try {
    const cos = (await resposta.json()) as { error?: { missatge?: unknown } };
    if (typeof cos.error?.missatge === 'string') return cos.error.missatge;
  } catch {
    // cos no JSON
  }
  return TEXTOS_VEU.errorEnviament;
}
