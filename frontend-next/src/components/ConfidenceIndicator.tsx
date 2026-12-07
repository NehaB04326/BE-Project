'use client';

import React from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { MappingResult } from '@/types/healthcode';
import styles from './ConfidenceIndicator.module.css';

interface ConfidenceIndicatorProps {
  confidence: MappingResult['confidence'];
}

export function ConfidenceIndicator({ confidence }: ConfidenceIndicatorProps) {
  const tierClass =
    confidence.level === 'High'
      ? styles.high
      : confidence.level === 'Medium'
      ? styles.medium
      : styles.low;

  return (
    <div className={`${styles.card} ${tierClass}`}>
      <div className={styles.top}>
        <div className={styles.badgeWrap}>
          {confidence.level === 'High' && <CheckCircle2 size={18} />}
          {confidence.level === 'Medium' && <AlertTriangle size={18} />}
          {confidence.level === 'Low' && <ShieldAlert size={18} />}
          <span className={styles.tierLabel}>{confidence.level} Confidence</span>
        </div>

        <div className={styles.scoreBlock}>
          <span className={styles.percentage}>{confidence.percentage.toFixed(1)}%</span>
          <span className={`mono ${styles.rawScore}`}>Score: {confidence.score.toFixed(4)}</span>
        </div>
      </div>

      <div className={styles.barTrack}>
        <div
          className={styles.barFill}
          style={{ width: `${Math.min(100, Math.max(4, confidence.percentage))}%` }}
        />
      </div>

      <div className={styles.metaRow}>
        <span className={styles.metaPill}>
          Routing:{' '}
          <strong>
            {confidence.routingPath === 'fast-path-exact'
              ? 'Fast-Path Exact Code Lookup'
              : confidence.routingPath === 'icd-reverse-lookup'
              ? 'ICD-11 Reverse Crosswalk'
              : confidence.routingPath === 'semantic-vector'
              ? '384-D Semantic Vector Match'
              : 'Lexical & Canonical Match'}
          </strong>
        </span>
        <span className={styles.metaPill}>
          Engine: <strong>{confidence.backendSource}</strong>
        </span>
      </div>

      <div className={styles.disclaimer}>
        <Info size={14} className={styles.disclaimerIcon} />
        <span>{confidence.explanation}</span>
      </div>
    </div>
  );
}
