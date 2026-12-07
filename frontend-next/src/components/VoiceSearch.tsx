'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, Check, Globe, Mic, MicOff, RotateCcw, Square } from 'lucide-react';
import styles from './VoiceSearch.module.css';

interface VoiceSearchProps {
  onConfirmQuery: (text: string) => void;
}

const EXAMPLE_COMMANDS = [
  'Find the NAMASTE code for Amavata.',
  'Search for a disease associated with joint pain and inflammation.',
  'Find the ICD-11 mapping for Cephalalgia disorder.',
];

const SUPPORTED_LANGUAGES = [
  { code: 'en-IN', label: 'English (India) — Primary' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'hi-IN', label: 'Hindi (hi-IN) — Experimental' },
];

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function VoiceSearch({ onConfirmQuery }: VoiceSearchProps) {
  const [supported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [listening, setListening] = useState<boolean>(false);
  const [language, setLanguage] = useState<string>('en-IN');
  const [transcript, setTranscript] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore cleanup
        }
      }
    };
  }, []);

  const startListening = () => {
    setErrorMsg(null);
    const SpeechRecognition = getSpeechRecognitionCtor();
    if (!SpeechRecognition) {
      setErrorMsg('Speech recognition is not supported in this browser. Please use Chrome or Edge, or use the text input below.');
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = language;
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setListening(true);
        setErrorMsg(null);
      };

      recognition.onresult = (event) => {
        let combined = '';
        for (let i = 0; i < event.results.length; i++) {
          combined += event.results[i][0].transcript;
        }
        setTranscript(combined.trim());
      };

      recognition.onerror = (event) => {
        setListening(false);
        const code = event?.error || 'unknown';
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setErrorMsg(
            'Microphone access was denied. Please enable microphone permissions in your browser site settings and click Retry.'
          );
        } else if (code === 'no-speech') {
          setErrorMsg('No speech was detected. Please speak clearly into your microphone and try again.');
        } else if (code === 'audio-capture') {
          setErrorMsg('No microphone hardware was detected on this device.');
        } else {
          setErrorMsg(`Voice recognition error (${code}). You can retry or type your query below.`);
        }
      };

      recognition.onend = () => {
        setListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: unknown) {
      setListening(false);
      const msg = err instanceof Error ? err.message : 'Unable to start speech recognition.';
      setErrorMsg(msg);
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setListening(false);
  };

  const retryListening = () => {
    setTranscript('');
    setErrorMsg(null);
    startListening();
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transcript.trim()) return;
    onConfirmQuery(transcript.trim());
  };

  return (
    <div className={styles.container}>
      <div className={styles.topRow}>
        <div className={styles.micSection}>
          <button
            type="button"
            onClick={listening ? stopListening : startListening}
            disabled={!supported}
            className={`${styles.micButton} ${listening ? styles.micListening : ''}`}
            aria-label={listening ? 'Stop voice recognition' : 'Start voice recognition'}
          >
            {listening ? <MicOff size={24} /> : <Mic size={24} />}
          </button>

          <div className={styles.statusText}>
            <div className={styles.statusHeadline}>
              {listening
                ? 'Listening... Speak the disease name or symptoms.'
                : supported
                ? 'Voice Command Ready'
                : 'Voice Input Unavailable — Text Fallback Active'}
            </div>
            <div className={styles.statusSub}>
              {listening
                ? 'Click Stop when finished. You will review and confirm the text before translation.'
                : 'Click the microphone and speak a diagnosis, symptom, or natural clinical request.'}
            </div>
          </div>
        </div>

        <div className={styles.langBox}>
          <Globe size={14} />
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            aria-label="Speech recognition language"
            className={styles.langSelect}
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Animated Waveform when listening */}
      {listening && (
        <div className={styles.waveformBar} aria-live="polite">
          <div className={styles.waves}>
            {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
              <motion.span
                key={idx}
                className={styles.waveStick}
                animate={{ scaleY: [0.35, 1.4, 0.5, 1.15, 0.4] }}
                transition={{
                  repeat: Infinity,
                  duration: 0.9,
                  delay: idx * 0.08,
                  ease: 'easeInOut',
                }}
              />
            ))}
          </div>
          <div className={styles.waveControls}>
            <button type="button" onClick={stopListening} className={styles.stopBtn}>
              <Square size={13} /> Stop
            </button>
          </div>
        </div>
      )}

      {/* Microphone Error Banner */}
      {errorMsg && (
        <div className={styles.errorBanner} role="alert">
          <AlertCircle size={16} />
          <span>{errorMsg}</span>
          <button type="button" onClick={retryListening} className={styles.retryLink}>
            <RotateCcw size={13} /> Retry
          </button>
        </div>
      )}

      {/* Editable Confirmation Box (Never auto-submits!) */}
      <form onSubmit={handleConfirm} className={styles.confirmBox}>
        <label htmlFor="voice-transcript-input" className={styles.confirmLabel}>
          Recognized Clinical Query (Edit or confirm before translating):
        </label>
        <div className={styles.confirmRow}>
          <input
            id="voice-transcript-input"
            type="text"
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            placeholder="Recognized speech appears here — or type directly as fallback..."
            className={styles.confirmInput}
          />
          {transcript && (
            <button
              type="button"
              onClick={retryListening}
              className={styles.retryBtn}
              title="Clear and retry voice"
            >
              <RotateCcw size={15} />
              <span>Retry</span>
            </button>
          )}
          <button
            type="submit"
            disabled={!transcript.trim()}
            className={styles.confirmBtn}
          >
            <Check size={16} />
            <span>Confirm &amp; Translate</span>
          </button>
        </div>
      </form>

      {/* Example Voice Prompts */}
      <div className={styles.examples}>
        <span className={styles.examplesLabel}>Try saying or testing:</span>
        <div className={styles.exampleChips}>
          {EXAMPLE_COMMANDS.map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => setTranscript(cmd)}
              className={styles.exampleChip}
            >
              “{cmd}”
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
