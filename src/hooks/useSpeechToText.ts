import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: ((this: SpeechRecognitionLike, ev: Event) => void) | null;
  onend: ((this: SpeechRecognitionLike, ev: Event) => void) | null;
  onerror: ((this: SpeechRecognitionLike, ev: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((this: SpeechRecognitionLike, ev: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export interface UseSpeechToTextOptions {
  lang?: string;
  onTranscriptChange?: (combinedTranscript: string, isFinal: boolean) => void;
  onFinalTranscript?: (finalTranscript: string) => void;
}

export function useSpeechToText({
  lang = 'en-NG',
  onTranscriptChange,
  onFinalTranscript,
}: UseSpeechToTextOptions = {}) {
  const [isSupported, setIsSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionConstructor()));
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const finalAccumRef = useRef('');
  const latestInterimRef = useRef('');
  const onTranscriptChangeRef = useRef(onTranscriptChange);
  const onFinalTranscriptRef = useRef(onFinalTranscript);

  useEffect(() => {
    onTranscriptChangeRef.current = onTranscriptChange;
    onFinalTranscriptRef.current = onFinalTranscript;
  }, [onTranscriptChange, onFinalTranscript]);

  useEffect(() => {
    setIsSupported(Boolean(getSpeechRecognitionConstructor()));
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore cleanup errors
      }
      recognitionRef.current = null;
    };
  }, []);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore if already stopped
    }
    setIsListening(false);
  }, []);

  const cancelListening = useCallback(() => {
    finalAccumRef.current = '';
    latestInterimRef.current = '';
    setInterimTranscript('');
    setFinalTranscript('');
    setError(null);
    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionConstructor();
    setIsSupported(Boolean(Ctor));
    if (!Ctor) {
      setError(
        'Web Speech API is not supported in this browser. Try Chrome, Edge, or Safari, or use the Demo Voice Prompt button below.'
      );
      return false;
    }

    setError(null);
    finalAccumRef.current = '';
    latestInterimRef.current = '';
    setFinalTranscript('');
    setInterimTranscript('');

    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }

    const recognition = new Ctor();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.lang = lang;

    recognition.onstart = () => {
      setIsListening(true);
      setError(null);
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let interim = '';
      let finalSegment = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        const transcript = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalSegment += transcript;
        } else {
          interim += transcript;
        }
      }

      if (finalSegment) {
        finalAccumRef.current = `${finalAccumRef.current} ${finalSegment}`.replace(/\s+/g, ' ').trim();
        setFinalTranscript(finalAccumRef.current);
      }

      latestInterimRef.current = interim.trim();
      setInterimTranscript(latestInterimRef.current);

      const combined = `${finalAccumRef.current} ${latestInterimRef.current}`.replace(/\s+/g, ' ').trim();
      if (combined) {
        onTranscriptChangeRef.current?.(combined, Boolean(finalSegment && !interim));
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      const code = event.error;
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setError(
          'Microphone permission was denied. Allow microphone access in your browser settings or try the Demo Voice Prompt.'
        );
      } else if (code === 'no-speech') {
        setError('No speech detected. Tap the microphone and speak clearly near your device.');
      } else if (code === 'audio-capture') {
        setError('No microphone device was found. Connect a microphone or try the Demo Voice Prompt.');
      } else if (code !== 'aborted') {
        setError(`Voice recognition stopped (${code}). You can type your request or try again.`);
      }
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
      const completed = `${finalAccumRef.current} ${latestInterimRef.current}`.replace(/\s+/g, ' ').trim();
      setInterimTranscript('');
      if (completed) {
        onFinalTranscriptRef.current?.(completed);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      return true;
    } catch {
      setError('Could not start voice recognition. Please try again.');
      setIsListening(false);
      return false;
    }
  }, [lang]);

  return {
    isSupported,
    isListening,
    interimTranscript,
    finalTranscript,
    error,
    clearError: () => setError(null),
    startListening,
    stopListening,
    cancelListening,
  };
}
