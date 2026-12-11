// Esquelet P2 (dueño: Enric — P9 Voz). Cua de frases TTS + AnalyserNode.

export interface AudioQueueItem {
  ordre: number;
  text: string;
  audioUrl: string;
}

export class AudioQueue {
  private readonly items: AudioQueueItem[] = [];
  private onEmptyCallback: (() => void) | null = null;

  enqueue(item: AudioQueueItem): void {
    this.items.push(item);
    this.items.sort((a, b) => a.ordre - b.ordre);
  }

  onEmpty(callback: () => void): void {
    this.onEmptyCallback = callback;
  }

  getLevel(): number {
    return 0;
  }

  isPlaying(): boolean {
    return false;
  }

  clear(): void {
    this.items.length = 0;
    this.onEmptyCallback?.();
  }
}

export const audioQueue = new AudioQueue();
