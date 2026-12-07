'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import type { MappingResult } from '@/types/healthcode';
import styles from './DiseaseDescription.module.css';

interface DiseaseDescriptionProps {
  result: MappingResult;
}

export function DiseaseDescription({ result }: DiseaseDescriptionProps) {
  const [speechSupported] = useState(
    () => typeof window !== 'undefined' && 'speechSynthesis' in window
  );
  const [isSpeaking, setIsSpeaking] = useState(false);
  const cancelledRef = useRef(false);

  // Stop reading aloud when the result changes or the page closes
  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [result.id]);

  const stop = () => {
    cancelledRef.current = true;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  };

  const listen = () => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    cancelledRef.current = false;

    const desc = result.clinicalDescription;
    const parts = [
      `${result.namaste.officialName}. NAMASTE code ${result.namaste.code} maps to ICD-11 code ${result.icd11.code}, ${result.icd11.title}.`,
      desc.whatIsIt,
      desc.traditionalPerspective,
      desc.clinicalConsiderations,
    ];

    const speak = (i: number) => {
      if (cancelledRef.current || i >= parts.length) {
        setIsSpeaking(false);
        return;
      }
      const u = new SpeechSynthesisUtterance(parts[i]);
      u.onend = () => speak(i + 1);
      u.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(u);
    };

    setIsSpeaking(true);
    speak(0);
  };

  const desc = result.clinicalDescription;

  return (
    <section className={styles.container}>
      <div className={styles.header}>
        <h3 className={styles.title}>About</h3>
        {speechSupported &&
          (isSpeaking ? (
            <button type="button" onClick={stop} className={styles.listenBtn}>
              <Square size={13} /> Stop
            </button>
          ) : (
            <button type="button" onClick={listen} className={styles.listenBtn}>
              <Volume2 size={15} /> Listen
            </button>
          ))}
      </div>

      <div className={styles.item}>
        <h4>Meaning</h4>
        <p>{desc.whatIsIt}</p>
      </div>

      <div className={styles.item}>
        <h4>In {result.namaste.system} medicine</h4>
        <p>{desc.traditionalPerspective}</p>
      </div>


    </section>
  );
}
