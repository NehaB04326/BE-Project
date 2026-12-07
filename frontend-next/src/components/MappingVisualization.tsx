'use client';

import React from 'react';
import { ArrowRight, Cpu, Globe2, Stethoscope } from 'lucide-react';
import type { MappingResult } from '@/types/healthcode';
import styles from './MappingVisualization.module.css';

interface MappingVisualizationProps {
  result: MappingResult;
}

export function MappingVisualization({ result }: MappingVisualizationProps) {
  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <h3 className={styles.title}>Mapping Relationship Pipeline</h3>
        <span className={styles.targetPill}>
          Target Module: <strong>{result.icd11.classification}</strong>{' '}
          {result.icd11.classification === 'TM2'
            ? '(Chapter 26 · Traditional Medicine)'
            : '(Biomedical MMS)'}
        </span>
      </div>

      <div className={styles.diagram}>
        {/* Node 1: NAMASTE */}
        <div className={`${styles.node} ${styles.nodeNamaste}`}>
          <div className={styles.nodeBadge}>
            <Stethoscope size={13} />
            <span>NAMASTE ({result.namaste.system})</span>
          </div>
          <div className={`mono ${styles.nodeCode}`}>{result.namaste.code}</div>
          <div className={styles.nodeTitle}>{result.namaste.officialName}</div>
        </div>

        {/* Connector 1 */}
        <div className={styles.connector}>
          <div className={styles.line} />
          <ArrowRight size={16} className={styles.arrowIcon} />
        </div>

        {/* Node 2: Mapping Engine */}
        <div className={`${styles.node} ${styles.nodeEngine}`}>
          <div className={styles.nodeBadge}>
            <Cpu size={13} />
            <span>Mapping Engine</span>
          </div>
          <div className={styles.engineMetric}>{result.confidence.percentage.toFixed(1)}% Match</div>
          <div className={styles.engineSub}>
            {result.confidence.routingPath === 'fast-path-exact'
              ? 'Exact Hash Triage'
              : result.confidence.routingPath === 'icd-reverse-lookup'
              ? 'ICD-11 Reverse Crosswalk'
              : 'MiniLM 384-D Cosine'}
          </div>
        </div>

        {/* Connector 2 */}
        <div className={styles.connector}>
          <div className={styles.line} />
          <ArrowRight size={16} className={styles.arrowIcon} />
        </div>

        {/* Node 3: ICD-11 */}
        <div className={`${styles.node} ${styles.nodeIcd}`}>
          <div className={styles.nodeBadge}>
            <Globe2 size={13} />
            <span>WHO ICD-11 ({result.icd11.classification})</span>
          </div>
          <div className={`mono ${styles.nodeCode}`}>{result.icd11.code}</div>
          <div className={styles.nodeTitle}>{result.icd11.title}</div>
        </div>
      </div>
    </div>
  );
}
