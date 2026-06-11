// Speech recognition service with pluggable implementations
// Currently uses Web Speech API (free), but interface allows swapping to paid services

export interface SpeechRecognitionResult {
  transcript: string;
  confidence: number;
}

export interface SpeechService {
  isAvailable(): Promise<boolean>;
  startListening(onResult: (result: SpeechRecognitionResult) => void, onError: (error: string) => void): void;
  stopListening(): void;
}

// Web Speech API implementation (free, built into browser)
class WebSpeechService implements SpeechService {
  private recognition: any = null;

  async isAvailable(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    return !!SpeechRecognition;
  }

  startListening(onResult: (result: SpeechRecognitionResult) => void, onError: (error: string) => void): void {
    if (typeof window === 'undefined') {
      onError('Web Speech API not available');
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      onError('Speech recognition not supported');
      return;
    }

    this.recognition = new SpeechRecognition();
    this.recognition.continuous = false;
    this.recognition.interimResults = true;
    this.recognition.lang = 'zh-CN';

    this.recognition.onresult = (event: any) => {
      const result = event.results[0][0];
      onResult({
        transcript: result.transcript,
        confidence: result.confidence,
      });
    };

    this.recognition.onerror = (event: any) => {
      onError(event.error);
    };

    this.recognition.start();
  }

  stopListening(): void {
    if (this.recognition) {
      this.recognition.stop();
      this.recognition = null;
    }
  }
}

// Placeholder for paid service (e.g., Whisper, 讯飞)
// class PaidSpeechService implements SpeechService { ... }

let currentService: SpeechService = new WebSpeechService();

export function setSpeechService(service: SpeechService): void {
  currentService = service;
}

export const speechService: SpeechService = {
  async isAvailable(): Promise<boolean> {
    return currentService.isAvailable();
  },
  startListening(onResult: (result: SpeechRecognitionResult) => void, onError: (error: string) => void): void {
    currentService.startListening(onResult, onError);
  },
  stopListening(): void {
    currentService.stopListening();
  },
};
