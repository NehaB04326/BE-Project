'use client';

import React, { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { useToast } from './ToastProvider';
import styles from './FHIRJsonViewer.module.css';

interface FHIRJsonViewerProps {
  jsonString: string;
  bundleId?: string;
}

function highlightJsonLine(line: string) {
  // Lightweight safe token highlighter for JSON syntax
  const keyMatch = line.match(/^(\s*)"([^"]+)"(\s*:\s*)(.*)$/);
  if (keyMatch) {
    const [, indent, key, colon, rest] = keyMatch;
    return (
      <>
        <span>{indent}</span>
        <span className={styles.jsonKey}>&quot;{key}&quot;</span>
        <span className={styles.jsonPunct}>{colon}</span>
        <span className={classifyValue(rest)}>{rest}</span>
      </>
    );
  }
  return <span className={classifyValue(line)}>{line}</span>;
}

function classifyValue(val: string) {
  const trimmed = val.trim().replace(/,$/, '');
  if (trimmed.startsWith('"')) return styles.jsonStr;
  if (trimmed === 'true' || trimmed === 'false' || trimmed === 'null') return styles.jsonBool;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return styles.jsonNum;
  return styles.jsonPunct;
}

export function FHIRJsonViewer({ jsonString, bundleId = 'fhir-bundle' }: FHIRJsonViewerProps) {
  const [copied, setCopied] = useState(false);
  const { showToast } = useToast();

  const lines = useMemo(() => jsonString.split('\n'), [jsonString]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jsonString);
      setCopied(true);
      showToast({ title: 'FHIR JSON Copied', description: 'Bundle copied to clipboard.', variant: 'success' });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast({ title: 'Copy Failed', description: 'Clipboard unavailable.', variant: 'error' });
    }
  };

  const handleDownload = () => {
    const blob = new Blob([jsonString], { type: 'application/fhir+json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${bundleId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast({ title: 'FHIR Bundle Downloaded', description: `Saved ${bundleId}.json`, variant: 'success' });
  };

  return (
    <div className={styles.viewer}>
      <div className={styles.toolbar}>
        <span className={`mono ${styles.fileTitle}`}>{bundleId}.fhir.json</span>
        <div className={styles.actions}>
          <button type="button" onClick={handleCopy} className={styles.toolBtn}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? 'Copied' : 'Copy JSON'}</span>
          </button>
          <button type="button" onClick={handleDownload} className={styles.toolBtn}>
            <Download size={14} />
            <span>Download JSON</span>
          </button>
        </div>
      </div>

      <pre className={`mono ${styles.codeArea}`}>
        {lines.map((line, i) => (
          <div key={i} className={styles.line}>
            <span className={styles.lineNo}>{i + 1}</span>
            <span className={styles.lineContent}>{highlightJsonLine(line)}</span>
          </div>
        ))}
      </pre>
    </div>
  );
}
