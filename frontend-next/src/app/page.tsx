'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeftRight,
  ArrowUpRight,
  CheckCircle2,
  Database,
  FileCode2,
  Flag,
  Globe2,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardLayout } from '@/components/DashboardLayout';
import { StatCard } from '@/components/StatCard';
import { ActivityTimeline } from '@/components/ActivityTimeline';
import type { DashboardMetrics } from '@/types/healthcode';
import styles from './page.module.css';

const CONF_COLORS: Record<string, string> = {
  High: '#059669',
  Medium: '#d97706',
  Low: '#dc2626',
};

const MOD_COLORS = ['#0d9488', '#0284c7'];

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/dashboard')
      .then((r) => r.json())
      .then((data) => setMetrics(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout
      title="Clinical Overview"
      subtitle="Real-time AYUSH NAMASTE to WHO ICD-11 interoperability metrics"
    >
      {/* Welcome Banner */}
      <section className={styles.heroCard}>
        <div className={styles.heroText}>
          <span className={styles.heroPill}>
            <Sparkles size={13} /> HL7 FHIR R4 · ABDM Interoperability
          </span>
          <h2 className={styles.heroTitle}>Welcome to HealthCode Bridge</h2>
          <p className={styles.heroSubtitle}>
            Connecting Traditional Medicine with Global Healthcare Standards.
          </p>
        </div>

        <div className={styles.heroActions}>
          <Link href="/translate" className={styles.primaryBtn}>
            <ArrowLeftRight size={16} />
            <span>Open Translation Workspace</span>
          </Link>
          <Link href="/explorer" className={styles.secondaryBtn}>
            <Database size={16} />
            <span>Explore Codes</span>
          </Link>
        </div>
      </section>

      {/* Top KPI Cards */}
      <section className={styles.statsGrid} aria-label="Key Metrics">
        <StatCard
          label="Total NAMASTE Codes"
          value={metrics ? metrics.totalNamasteCodes.toLocaleString() : '4,442'}
          sublabel={
            metrics
              ? `Ayurveda ${metrics.systemBreakdown.Ayurveda.toLocaleString()} · Siddha ${metrics.systemBreakdown.Siddha.toLocaleString()} · Unani ${metrics.systemBreakdown.Unani.toLocaleString()}`
              : 'Ayurveda, Siddha & Unani'
          }
          icon={Stethoscope}
          tone="teal"
          loading={loading}
        />
        <StatCard
          label="Total ICD-11 Codes"
          value={metrics ? metrics.totalIcd11Codes.toLocaleString() : '648'}
          sublabel="WHO ICD-11 Chapter 26 TM2 & MMS"
          icon={Globe2}
          tone="blue"
          loading={loading}
        />
        <StatCard
          label="Successful Mappings"
          value={metrics ? metrics.totalSuccessfulMappings.toLocaleString() : '0'}
          sublabel="Verified & completed translation runs"
          icon={CheckCircle2}
          tone="emerald"
          loading={loading}
        />
        <StatCard
          label="Pending Clinical Reviews"
          value={metrics ? metrics.totalPendingReviews.toLocaleString() : '0'}
          sublabel="Flagged or low-confidence cases"
          icon={Flag}
          tone="amber"
          loading={loading}
        />
      </section>

      {/* Charts Grid */}
      <section className={styles.chartsGrid}>
        {/* Confidence Distribution */}
        <div className={styles.chartCard}>
          <div className={styles.cardHeader}>
            <div>
              <h3 className={styles.cardTitle}>Confidence Score Distribution</h3>
              <p className={styles.cardSub}>
                Breakdown of logged mappings across High, Medium, and Low tiers
              </p>
            </div>
          </div>

          <div className={styles.chartBox}>
            {loading ? (
              <div className="skeleton" style={{ width: '100%', height: 220 }} />
            ) : (
              <ResponsiveContainer width="100%" height={230}>
                <BarChart data={metrics?.confidenceDistribution || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2eaf4" vertical={false} />
                  <XAxis dataKey="level" stroke="#64748b" fontSize={12} />
                  <YAxis stroke="#64748b" fontSize={12} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 10,
                      border: '1px solid #e2eaf4',
                      boxShadow: '0 8px 20px rgba(11,31,58,0.08)',
                    }}
                  />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={56}>
                    {(metrics?.confidenceDistribution || []).map((entry) => (
                      <Cell key={entry.level} fill={CONF_COLORS[entry.level] || '#0d9488'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* TM2 vs MMS Distribution */}
        <div className={styles.chartCard}>
          <div className={styles.cardHeader}>
            <div>
              <h3 className={styles.cardTitle}>TM2 vs. MMS Classification</h3>
              <p className={styles.cardSub}>
                Indexed WHO ICD-11 target modules across canonical corpus
              </p>
            </div>
          </div>

          <div className={styles.chartBox}>
            {loading ? (
              <div className="skeleton" style={{ width: '100%', height: 220 }} />
            ) : (
              <ResponsiveContainer width="100%" height={230}>
                <PieChart>
                  <Pie
                    data={metrics?.classificationDistribution || []}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={86}
                    paddingAngle={4}
                  >
                    {(metrics?.classificationDistribution || []).map((_, index) => (
                      <Cell key={index} fill={MOD_COLORS[index % MOD_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          {metrics && (
            <div className={styles.legendRow}>
              {metrics.classificationDistribution.map((item, idx) => (
                <div key={item.name} className={styles.legendItem}>
                  <span
                    className={styles.legendDot}
                    style={{ background: MOD_COLORS[idx % MOD_COLORS.length] }}
                  />
                  <span>
                    {item.name}: <strong>{item.value}</strong>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Bottom Grid: Recent Activity + Quick Interoperability Links */}
      <section className={styles.bottomGrid}>
        <div className={styles.activityCard}>
          <div className={styles.cardHeader}>
            <div>
              <h3 className={styles.cardTitle}>Recent Translation &amp; System Activity</h3>
              <p className={styles.cardSub}>
                Live clinical events and clearly labeled demonstration seed entries
              </p>
            </div>
            <Link href="/logs" className={styles.viewAllLink}>
              View All <ArrowUpRight size={14} />
            </Link>
          </div>
          <ActivityTimeline logs={metrics?.recentLogs || []} loading={loading} />
        </div>

        <div className={styles.sidePanel}>
          <div className={styles.cardHeader}>
            <div>
              <h3 className={styles.cardTitle}>AYUSH System Coverage</h3>
              <p className={styles.cardSub}>Canonical NAMASTE registry distribution</p>
            </div>
          </div>

          <div className={styles.sysBars}>
            {(['Ayurveda', 'Siddha', 'Unani'] as const).map((sys) => {
              const count = metrics?.systemBreakdown?.[sys] || 0;
              const pct = metrics?.totalNamasteCodes
                ? Math.round((count / metrics.totalNamasteCodes) * 100)
                : 0;
              return (
                <div key={sys} className={styles.sysRow}>
                  <div className={styles.sysTop}>
                    <span>{sys}</span>
                    <span className="mono">
                      {count.toLocaleString()} ({pct}%)
                    </span>
                  </div>
                  <div className={styles.sysTrack}>
                    <div className={styles.sysFill} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className={styles.quickBox}>
            <h4>Interoperability Quick Tools</h4>
            <div className={styles.quickLinks}>
              <Link href="/fhir" className={styles.quickTile}>
                <FileCode2 size={16} />
                <span>Validate FHIR R4 Bundle</span>
              </Link>
              <Link href="/bulk" className={styles.quickTile}>
                <ArrowUpRight size={16} />
                <span>Bulk CSV/Excel Translation</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </DashboardLayout>
  );
}
