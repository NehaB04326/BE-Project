'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Menu, Search, Server } from 'lucide-react';
import styles from './TopNavbar.module.css';

interface TopNavbarProps {
  title: string;
  subtitle?: string;
  onOpenMobileMenu: () => void;
}

export function TopNavbar({ title, subtitle, onOpenMobileMenu }: TopNavbarProps) {
  const [health, setHealth] = useState<{ express: boolean; fastapi: boolean } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/dashboard')
      .then((r) => r.json())
      .then((data) => {
        if (active && data?.backendHealth) {
          setHealth({
            express: Boolean(data.backendHealth.express),
            fastapi: Boolean(data.backendHealth.fastapi),
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <header className={styles.navbar}>
      <div className={styles.left}>
        <button
          type="button"
          className={styles.menuBtn}
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>
        <div>
          <h1 className={styles.title}>{title}</h1>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>
      </div>

      <div className={styles.right}>
        <Link href="/translate" className={styles.quickAction}>
          <Search size={14} />
          <span>Quick Translate</span>
        </Link>

        <div className={styles.statusGroup} title="Live Backend Microservices Status">
          <span className={styles.statusBadge}>
            <Server size={12} />
            <span>Express</span>
            <span
              className={`${styles.dot} ${
                health === null ? styles.dotPending : health.express ? styles.dotOn : styles.dotOff
              }`}
            />
          </span>
          <span className={styles.statusBadge}>
            <span>FastAPI</span>
            <span
              className={`${styles.dot} ${
                health === null ? styles.dotPending : health.fastapi ? styles.dotOn : styles.dotOff
              }`}
            />
          </span>
        </div>
      </div>
    </header>
  );
}
