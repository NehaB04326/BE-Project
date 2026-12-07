'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import type { MappingResult } from '@/types/healthcode';
import styles from './DiseaseDescription.module.css';

interface DiseaseDescriptionProps {
  result: MappingResult;
}

export function DiseaseDescription({ result }: DiseaseDescriptionProps) {
  const [expanded, setExpanded] = useState(true);
  const [speechSupported] = useState(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window
  );
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [activeSegment, setActiveSegment] = useState<string | null>(null);
  const [rate, setRate] = useState<number>(1.0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>('');
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }

    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) {
        setVoices(list);
        const preferred =
          list.find((v) => v.lang.startsWith('en-IN')) ||
          list.find((v) => v.lang.startsWith('en')) ||
          list[0];
        if (preferred && !selectedVoiceURI) {
          setSelectedVoiceURI(preferred.voiceURI);
        }
      }
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      cancelledRef.current = true;
      window.speechSynthesis.cancel();
    };
  }, [selectedVoiceURI]);

  // Stop speech when result changes
  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [result.id]);

  const stopSpeech = () => {
    cancelledRef.current = true;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsPaused(false);
    setActiveSegment(null);
  };

  const startNarration = () => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    cancelledRef.current = false;
    setExpanded(true);

    const segments = [
      {
        key: 'header',
        text: `Clinical summary for ${result.namaste.officialName}. NAMASTE code ${result.namaste.code} in the ${result.namaste.system} system, mapped to WHO ICD-11 ${result.icd11.classification} code ${result.icd11.code}, ${result.icd11.title}.`,
      },
      {
        key: 'confidence',
        text: `Confidence level is ${result.confidence.level} at ${result.confidence.percentage.toFixed(1)} percent similarity.`,
      },
      {
        key: 'whatIsIt',
        text: `What is the disease: ${result.clinicalDescription.whatIsIt}`,
      },
      {
        key: 'traditional',
        text: `Traditional medicine perspective: ${result.clinicalDescription.traditionalPerspective}`,
      },
      {
        key: 'mapping',
        text: `Mapping relationship and difference: ${result.clinicalDescription.namasteVsIcdDifference} ${result.clinicalDescription.mappingExplanation}`,
      },
      {
        key: 'considerations',
        text: `Clinical considerations: ${result.clinicalDescription.clinicalConsiderations}`,
      },
    ];

    const chosenVoice = voices.find((v) => v.voiceURI === selectedVoiceURI);

    const speakIndex = (idx: number) => {
      if (cancelledRef.current || idx >= segments.length) {
        setIsSpeaking(false);
        setIsPaused(false);
        setActiveSegment(null);
        return;
      }

      const seg = segments[idx];
      setActiveSegment(seg.key);
      const utterance = new SpeechSynthesisUtterance(seg.text);
      utterance.rate = rate;
      if (chosenVoice) utterance.voice = chosenVoice;

      utterance.onend = () => {
        if (!cancelledRef.current) {
          speakIndex(idx + 1);
        }
      };
      utterance.onerror = () => {
        setIsSpeaking(false);
        setIsPaused(false);
        setActiveSegment(null);
      };

      window.speechSynthesis.speak(utterance);
    };

    setIsSpeaking(true);
    setIsPaused(false);
    speakIndex(0);
  };

  const pauseSpeech = () => {
    if ('speechSynthesis' in window && isSpeaking && !isPaused) {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  };

  const resumeSpeech = () => {
    if ('speechSynthesis' in window && isSpeaking && isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    }
  };

  const desc = result.clinicalDescription;

  return (
    <div className={styles.container}>
      {/* Top Bar */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className={styles.toggleBtn}
            aria-expanded={expanded}
          >
            <BookOpen size={17} className={styles.bookIcon} />
            <span className={styles.title}>Clinical Description</span>
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          <span className={styles.verifiedTag}>
            {desc.isOfficialData ? 'Official Registry Metadata' : 'Supplementary Summary'}
          </span>
        </div>

        {/* Voice Explanation Controls */}
        <div className={styles.voiceControls}>
          {!isSpeaking ? (
            <button
              type="button"
              onClick={startNarration}
              disabled={!speechSupported}
              className={styles.listenBtn}
            >
              <Volume2 size={15} />
              <span>Listen to Clinical Description</span>
            </button>
          ) : (
            <div className={styles.activePlayer}>
              {isPaused ? (
                <button type="button" onClick={resumeSpeech} className={styles.ctrlBtn}>
                  <Play size={14} /> Resume
                </button>
              ) : (
                <button type="button" onClick={pauseSpeech} className={styles.ctrlBtn}>
                  <Pause size={14} /> Pause
                </button>
              )}
              <button type="button" onClick={stopSpeech} className={styles.ctrlStopBtn}>
                <Square size={13} /> Stop
              </button>
              <button type="button" onClick={startNarration} className={styles.ctrlBtn} title="Restart">
                <RotateCcw size={13} />
              </button>
            </div>
          )}

          <select
            value={rate}
            onChange={(e) => setRate(parseFloat(e.target.value))}
            aria-label="Speaking speed"
            className={styles.miniSelect}
          >
            <option value={0.8}>0.8x Speed</option>
            <option value={1.0}>1.0x Normal</option>
            <option value={1.2}>1.2x Fast</option>
            <option value={1.4}>1.4x Faster</option>
          </select>

          {voices.length > 0 && (
            <select
              value={selectedVoiceURI}
              onChange={(e) => setSelectedVoiceURI(e.target.value)}
              aria-label="Narrator voice"
              className={styles.voiceSelect}
            >
              {voices.slice(0, 15).map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Expandable Clinical Content */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22 }}
            className={styles.body}
          >
            <div className={styles.grid}>
              <div className={`${styles.sectionCard} ${activeSegment === 'whatIsIt' ? styles.speakingNow : ''}`}>
                <div className={styles.secHead}>
                  <h4>What is the disease?</h4>
                  <span className={styles.officialBadge}>Official Registry</span>
                </div>
                <p>{desc.whatIsIt}</p>
              </div>

              <div className={`${styles.sectionCard} ${activeSegment === 'traditional' ? styles.speakingNow : ''}`}>
                <div className={styles.secHead}>
                  <h4>Traditional Medicine Perspective ({result.namaste.system})</h4>
                  <span className={styles.officialBadge}>Official Registry</span>
                </div>
                <p>{desc.traditionalPerspective}</p>
              </div>

              <div className={styles.sectionCard}>
                <div className={styles.secHead}>
                  <h4>Commonly Associated Signs &amp; Descriptors</h4>
                  <span className={styles.officialBadge}>Dataset Clauses</span>
                </div>
                <ul className={styles.signList}>
                  {desc.associatedSigns.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>

              <div className={styles.sectionCard}>
                <div className={styles.secHead}>
                  <h4>Relevant Terminology &amp; Synonyms</h4>
                  <span className={styles.officialBadge}>Verified Synonyms</span>
                </div>
                <div className={styles.termChips}>
                  {desc.relevantTerminology.length > 0 ? (
                    desc.relevantTerminology.map((t, i) => (
                      <span key={i} className={styles.termChip}>
                        {t}
                      </span>
                    ))
                  ) : (
                    <span className={styles.muted}>No additional synonyms listed.</span>
                  )}
                </div>
              </div>

              <div className={`${styles.sectionCard} ${activeSegment === 'mapping' ? styles.speakingNow : ''}`}>
                <div className={styles.secHead}>
                  <h4>Difference Between NAMASTE &amp; ICD-11 Concepts</h4>
                  <span className={styles.systemBadge}>System Explanation</span>
                </div>
                <p>{desc.namasteVsIcdDifference}</p>
              </div>

              <div className={`${styles.sectionCard} ${activeSegment === 'mapping' ? styles.speakingNow : ''}`}>
                <div className={styles.secHead}>
                  <h4>Mapping Explanation</h4>
                  <span className={styles.systemBadge}>Engine Provenance</span>
                </div>
                <p>{desc.mappingExplanation}</p>
              </div>
            </div>

            <div className={`${styles.considerationsBox} ${activeSegment === 'considerations' ? styles.speakingNow : ''}`}>
              <div className={styles.secHead}>
                <h4>Important Clinical Considerations</h4>
                <span className={styles.systemBadge}>Advisory Note</span>
              </div>
              <p>{desc.clinicalConsiderations}</p>
            </div>

            <div className={styles.sourcesBar}>
              <strong>Verified Sources:</strong> {desc.sources.join(' · ')}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
