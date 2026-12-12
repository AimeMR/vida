// Cua de frases TTS (propietari: Enric — P9-4).
//
// - Cada frase es descarrega i es descodifica tan bon punt arriba, i es reprodueix
//   estrictament en ordre (`ordre` 1, 2, 3…), sense forats entre frases.
// - Si una frase no arriba en `ESPERA_MAXIMA_MS` o falla, se salta.
// - Un AnalyserNode dona el nivell de la veu (0–1) per fer bategar l'orbe.
// - `desbloquejar()` s'ha de cridar des d'un gest de l'usuari (el toc a l'orbe): els
//   navegadors no deixen sonar àudio si l'AudioContext no s'ha creat amb un gest.
// - Frases pont (E10): `reproduirPont()` en fa sonar una mentre el pipeline treballa; si
//   mentrestant arriba la resposta, la frase 1 espera que acabi (mai se solapen).
// - «Torna-ho a dir» (E10): `repetir()` torna a fer sonar una resposta sencera.

import { resolveApiUrl } from '@/api/client';

import { nivellDesDeRms, rms } from './nivell';

export interface AudioQueueItem {
  ordre: number;
  text: string;
  audioUrl: string;
}

const ESPERA_MAXIMA_MS = 4000;

type Frase = { item: AudioQueueItem; buffer: Promise<AudioBuffer | null> };

export class AudioQueue {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private dadesNivell: Float32Array<ArrayBuffer> | null = null;
  private pendents = new Map<number, Frase>();
  private seguent = 1;
  private sonant: AudioBufferSourceNode | null = null;
  private ocupada = false; // una sola cadena de reproducció alhora
  private esperant: ReturnType<typeof setTimeout> | null = null;
  private generacio = 0; // invalida reproduccions d'una resposta anterior
  private rafId = 0;
  private onEmptyCallback: (() => void) | null = null;
  private onNivellCallback: ((nivell: number) => void) | null = null;
  // Frases pont: MP3 baixats per endavant i, un cop descodificats, a punt per sonar a l'acte.
  private pontsBaixats = new Map<string, Promise<ArrayBuffer | null>>();
  private pontsDescodificats = new Map<string, AudioBuffer>();

  /** Crear o reprendre l'AudioContext dins d'un gest de l'usuari. */
  desbloquejar(): void {
    if (!this.ctx) {
      const Ctx = window.AudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.connect(this.ctx.destination);
      this.dadesNivell = new Float32Array(this.analyser.fftSize);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  /** Nova resposta: atura el que soni i torna a esperar la frase 1. */
  reiniciar(): void {
    this.aturar();
    this.seguent = 1;
  }

  enqueue(item: AudioQueueItem): void {
    if (item.ordre < this.seguent || this.pendents.has(item.ordre)) return;
    this.desbloquejar();
    this.pendents.set(item.ordre, { item, buffer: this.carregar(item.audioUrl) });
    if (!this.ocupada) void this.reproduirSeguent();
  }

  /** Baixa les frases pont per endavant (es descodifiquen en sonar el primer cop). */
  precarregarPonts(urls: string[]): void {
    for (const url of urls) {
      if (this.pontsBaixats.has(url)) continue;
      this.pontsBaixats.set(
        url,
        fetch(resolveApiUrl(url))
          .then((r) => (r.ok ? r.arrayBuffer() : null))
          .catch(() => null),
      );
    }
  }

  /**
   * Fa sonar una frase pont ara mateix, només si no sona res ni hi ha cap frase de la
   * resposta esperant. Les frases que arribin mentrestant esperen que acabi.
   */
  async reproduirPont(url: string): Promise<void> {
    if (this.ocupada || this.pendents.size > 0 || !this.ctx || !this.analyser) return;
    this.ocupada = true;
    const generacio = this.generacio;

    let buffer = this.pontsDescodificats.get(url) ?? null;
    if (!buffer) {
      const baixat = this.pontsBaixats.get(url);
      const dades = await (baixat ?? Promise.resolve(null));
      // decodeAudioData buida l'ArrayBuffer: es descodifica una còpia i es desa el resultat.
      buffer = dades ? await this.descodificar(dades.slice(0)) : null;
      if (buffer) this.pontsDescodificats.set(url, buffer);
    }

    if (generacio !== this.generacio) return; // l'han aturat mentre es descodificava
    if (!buffer || !this.ctx || !this.analyser) {
      void this.reproduirSeguent(); // si ha arribat la resposta, que soni
      return;
    }
    this.sonar(buffer, generacio);
  }

  /** «Torna-ho a dir»: atura el que soni i fa sonar la resposta sencera (URL o MP3). */
  repetir(font: string | Promise<ArrayBuffer | null>): void {
    this.desbloquejar();
    this.reiniciar();
    const buffer =
      typeof font === 'string'
        ? this.carregar(font)
        : font.then((dades) => (dades ? this.descodificar(dades) : null));
    this.pendents.set(1, { item: { ordre: 1, text: '', audioUrl: '' }, buffer });
    void this.reproduirSeguent();
  }

  onEmpty(callback: () => void): void {
    this.onEmptyCallback = callback;
  }

  onNivell(callback: (nivell: number) => void): void {
    this.onNivellCallback = callback;
  }

  getLevel(): number {
    if (!this.analyser || !this.dadesNivell || !this.sonant) return 0;
    this.analyser.getFloatTimeDomainData(this.dadesNivell);
    return nivellDesDeRms(rms(this.dadesNivell));
  }

  isPlaying(): boolean {
    return this.ocupada || this.pendents.size > 0;
  }

  /** Atura i buida la cua (p. ex. l'usuari torna a tocar l'orbe per parlar). */
  clear(): void {
    const sonava = this.isPlaying();
    this.aturar();
    if (sonava) this.onEmptyCallback?.();
  }

  // ── intern ─────────────────────────────────────────────────────────────

  private aturar(): void {
    this.generacio += 1;
    this.pendents.clear();
    if (this.esperant) clearTimeout(this.esperant);
    this.esperant = null;
    if (this.sonant) {
      this.sonant.onended = null;
      try {
        this.sonant.stop();
      } catch {
        // ja s'havia aturat
      }
    }
    this.sonant = null;
    this.ocupada = false;
    this.aturarNivell();
  }

  private async carregar(url: string): Promise<AudioBuffer | null> {
    try {
      const resposta = await fetch(resolveApiUrl(url));
      if (!resposta.ok) return null;
      return await this.descodificar(await resposta.arrayBuffer());
    } catch {
      return null;
    }
  }

  private async descodificar(dades: ArrayBuffer): Promise<AudioBuffer | null> {
    if (!this.ctx) return null;
    try {
      return await this.ctx.decodeAudioData(dades);
    } catch {
      return null;
    }
  }

  private async reproduirSeguent(): Promise<void> {
    const generacio = this.generacio;
    const frase = this.pendents.get(this.seguent);

    if (!frase) {
      this.ocupada = false;
      if (this.pendents.size === 0) {
        this.acabar();
        return;
      }
      // Hi ha frases posteriors però no la que toca: espera-la una estona i després salta.
      if (!this.esperant) {
        this.esperant = setTimeout(() => {
          this.esperant = null;
          if (generacio !== this.generacio || this.ocupada) return;
          this.seguent = Math.min(...this.pendents.keys());
          void this.reproduirSeguent();
        }, ESPERA_MAXIMA_MS);
      }
      return;
    }

    this.ocupada = true;
    if (this.esperant) clearTimeout(this.esperant);
    this.esperant = null;
    this.pendents.delete(this.seguent);
    this.seguent += 1;

    const buffer = await frase.buffer;
    if (generacio !== this.generacio) return; // ha arribat una resposta nova mentrestant
    if (!buffer || !this.ctx || !this.analyser) {
      void this.reproduirSeguent(); // frase que no s'ha pogut carregar: se salta
      return;
    }
    this.sonar(buffer, generacio);
  }

  /** Fa sonar un buffer i, quan acaba, passa a la frase següent de la cua. */
  private sonar(buffer: AudioBuffer, generacio: number): void {
    if (!this.ctx || !this.analyser) return;
    const font = this.ctx.createBufferSource();
    font.buffer = buffer;
    font.connect(this.analyser);
    font.onended = () => {
      if (generacio !== this.generacio) return;
      this.sonant = null;
      void this.reproduirSeguent();
    };
    this.sonant = font;
    font.start();
    this.iniciarNivell();
  }

  private acabar(): void {
    this.sonant = null;
    this.ocupada = false;
    this.aturarNivell();
    this.onEmptyCallback?.();
  }

  private iniciarNivell(): void {
    if (this.rafId || !this.onNivellCallback) return;
    const bucle = () => {
      this.onNivellCallback?.(this.getLevel());
      this.rafId = requestAnimationFrame(bucle);
    };
    this.rafId = requestAnimationFrame(bucle);
  }

  private aturarNivell(): void {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    this.onNivellCallback?.(0);
  }
}

export const audioQueue = new AudioQueue();
