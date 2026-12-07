'use client';

import React from 'react';
import { ChevronDown } from 'lucide-react';
import type { AgenticInsight } from '@/types/healthcode';
import styles from './AgentPipelinePanel.module.css';

interface AgentPipelinePanelProps {
  agentic: AgenticInsight;
  selectedCode: string;
  selectedIcd: string;
}

export function AgentPipelinePanel({ agentic, selectedCode, selectedIcd }: AgentPipelinePanelProps) {
  const verdicts = [...agentic.judgeVerdicts].sort((a, b) => b.final_score - a.final_score);
  const modeOf = (agent: string) => agentic.auditTrail.find((s) => s.agent === agent)?.mode;

  const steps = [
    { label: 'Understand the term', ai: modeOf('Linguistic_Triage_Agent') === 'llm' },
    { label: 'Search the codes', ai: false },
    { label: 'Judge the matches', ai: modeOf('Clinical_Auditor_Agent') === 'llm' },
    { label: 'Build FHIR record', ai: false },
  ];

  return (
    <details className={styles.panel}>
      <summary className={styles.summary}>
        <span className={styles.summaryTitle}>How this was decided</span>
        <span className={styles.summaryHint}>{agentic.llmUsed ? 'AI-assisted' : 'Rule-based'}</span>
        <ChevronDown size={16} className={styles.chevron} />
      </summary>

      <div className={styles.body}>
        <ol className={styles.steps}>
          {steps.map((s, i) => (
            <li key={s.label} className={styles.stepItem}>
              <span className={styles.stepNum}>{i + 1}</span>
              <span>{s.label}</span>
              {s.ai && <span className={styles.aiTag}>AI</span>}
            </li>
          ))}
        </ol>

        {agentic.englishMeaning && (
          <p className={styles.line}>
            <span className={styles.lineLabel}>Understood as</span>
            {agentic.systemDetected} term meaning <strong>&ldquo;{agentic.englishMeaning}&rdquo;</strong>
            {agentic.expandedQueries.length > 0 && (
              <>, also searched for {agentic.expandedQueries.join(', ')}</>
            )}
          </p>
        )}

        {agentic.retryCount > 0 && (
          <p className={styles.line}>
            <span className={styles.lineLabel}>Retried</span>
            The first search was not convincing, so a wider search was run.
          </p>
        )}

        {verdicts.length > 0 && (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Match</th>
                  <th>AI score</th>
                  <th>Text match</th>
                  <th>Final</th>
                  <th>Why</th>
                </tr>
              </thead>
              <tbody>
                {verdicts.map((v) => {
                  const chosen = v.namaste_code === selectedCode && v.icd11_code === selectedIcd;
                  return (
                    <tr key={v.id} className={chosen ? styles.chosenRow : ''}>
                      <td className="mono">
                        {v.namaste_code} → {v.icd11_code}
                      </td>
                      <td>{v.llm_score === null ? '–' : `${Math.round(v.llm_score * 100)}%`}</td>
                      <td>{Math.round(v.vector_score * 100)}%</td>
                      <td>
                        <strong>{Math.round(v.final_score * 100)}%</strong>
                      </td>
                      <td className={styles.reason}>{v.reason}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className={styles.foot}>Final score = 60% AI score + 40% text match.</p>

        {agentic.fhirIssues.length > 0 && (
          <div className={styles.issues}>FHIR check: {agentic.fhirIssues.join('; ')}</div>
        )}
      </div>
    </details>
  );
}
