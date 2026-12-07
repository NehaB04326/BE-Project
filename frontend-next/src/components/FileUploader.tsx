'use client';

import React, { useRef, useState } from 'react';
import { FileSpreadsheet, UploadCloud, X } from 'lucide-react';
import styles from './FileUploader.module.css';

interface FileUploaderProps {
  onFileSelected: (file: File) => void;
  selectedFile: File | null;
  onClear: () => void;
  accept?: string;
}

export function FileUploader({
  onFileSelected,
  selectedFile,
  onClear,
  accept = '.csv,.xlsx,.xls',
}: FileUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (files && files[0]) {
      onFileSelected(files[0]);
    }
  };

  return (
    <div
      className={`${styles.dropzone} ${dragging ? styles.dragging : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={(e) => handleFiles(e.target.files)}
        className={styles.hiddenInput}
      />

      {selectedFile ? (
        <div className={styles.fileSelected} onClick={(e) => e.stopPropagation()}>
          <div className={styles.fileIcon}>
            <FileSpreadsheet size={24} />
          </div>
          <div className={styles.fileMeta}>
            <div className={styles.fileName}>{selectedFile.name}</div>
            <div className={styles.fileSize}>
              {(selectedFile.size / 1024).toFixed(1)} KB · Ready for validation
            </div>
          </div>
          <button type="button" onClick={onClear} className={styles.clearBtn} aria-label="Remove file">
            <X size={16} />
          </button>
        </div>
      ) : (
        <div className={styles.prompt}>
          <div className={styles.uploadIcon}>
            <UploadCloud size={26} />
          </div>
          <div className={styles.promptTitle}>Drop CSV or Excel (.xlsx / .xls) file here</div>
          <div className={styles.promptSub}>
            Or click to browse local files · Supports NAMASTE codes, disease names, or symptom columns
          </div>
        </div>
      )}
    </div>
  );
}
