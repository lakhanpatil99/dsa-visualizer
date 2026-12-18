import React, { useId } from 'react';
import Link from 'next/link';
import Logo from '../Logo';
import styles from './AuthAction.module.css';

// Fixed deterministic heights so SSR and client hydration always match cleanly
const BAR_HEIGHTS = [62, 34, 88, 46, 102, 28, 74, 52, 114, 40, 82, 30, 96, 58, 68, 44];
const SORTED_BAR_HEIGHTS = [...BAR_HEIGHTS].sort((a, b) => a - b);

const DEFAULT_TRUST_BULLETS = [
  'Your reset link works only once',
  'All old reset links are cancelled',
  'Your solved problems stay safe',
];

export function PasswordStepIndicator({ steps }) {
  return (
    <nav className={styles['am-pf-steps']} aria-label="Progress">
      {steps.map((step, index) => {
        const isDone = step.status === 'done';
        const isCurrent = step.status === 'current';
        const stepClass = isDone
          ? `${styles['am-pf-step']} ${styles['am-pf-step-dn']}`
          : isCurrent
          ? `${styles['am-pf-step']} ${styles['am-pf-step-cu']}`
          : styles['am-pf-step'];

        return (
          <React.Fragment key={step.label}>
            <div className={stepClass} aria-current={isCurrent ? 'step' : undefined}>
              <em>{isDone ? '✓' : index + 1}</em>
              <span>{step.label}</span>
            </div>
            {index < steps.length - 1 && (
              <hr
                aria-hidden="true"
                className={`${styles['am-pf-step-line']} ${
                  isDone ? styles['am-pf-step-line-dn'] : ''
                }`}
              />
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}

export default function PasswordFlowLayout({
  isSuccess = false,
  headlineLine1 = 'Secure your',
  headlineLine2 = 'algorithm workspace.',
  trustBullets = DEFAULT_TRUST_BULLETS,
  backHref = '/login',
  backLabel = 'Back to Sign In',
  onBackClick,
  children,
}) {
  const uid = useId().replace(/:/g, '');
  const shieldGradId = `am-pf-g1-${uid}`;
  const lockGradId = `am-pf-g2-${uid}`;
  const activeHeights = isSuccess ? SORTED_BAR_HEIGHTS : BAR_HEIGHTS;

  return (
    <div className={`${styles['am-pf-shell']} ${isSuccess ? styles['am-pf-done'] : ''}`}>
      {/* Left Dark-Green Brand Panel on Desktop (>=900px) / Slim Brand Header on Mobile (<900px) */}
      <aside className={styles['am-pf-brand']}>
        <div className={styles['am-pf-vz']} aria-hidden="true">
          {activeHeights.map((heightPx, idx) => (
            <i
              key={idx}
              style={{
                '--h': `${heightPx}px`,
                '--d': `${(idx * 0.14).toFixed(2)}s`,
              }}
            />
          ))}
        </div>

        <div className={styles['am-pf-logo-wrap']}>
          <Logo variant="internal" href="/" />
        </div>

        {/* 3D Animated Shield & Padlock (Desktop >= 900px only, hidden on mobile) */}
        <div className={styles['am-pf-stage']} aria-hidden="true">
          <svg className={styles['am-pf-shield']} viewBox="0 0 160 180">
            <defs>
              <linearGradient id={shieldGradId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#2f7a58" />
                <stop offset="0.5" stopColor="#1f4d3a" />
                <stop offset="1" stopColor="#0c2419" />
              </linearGradient>
              <linearGradient id={lockGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ff8a5c" />
                <stop offset="1" stopColor="#d9441a" />
              </linearGradient>
            </defs>
            <circle
              className={styles['am-pf-orbit']}
              cx="80"
              cy="90"
              r="76"
              fill="none"
              stroke="#f15a29"
              strokeOpacity="0.6"
              strokeWidth="1.5"
              strokeDasharray="3 8"
              strokeLinecap="round"
            />
            <path
              d="M80 8 L142 32 V88 C142 128 114 156 80 172 C46 156 18 128 18 88 V32 Z"
              fill={`url(#${shieldGradId})`}
              stroke="#6fe0a8"
              strokeOpacity="0.5"
              strokeWidth="2"
            />
            <path
              d="M80 8 L142 32 V60 L80 84 L18 60 V32 Z"
              fill="#ffffff"
              opacity="0.12"
            />
            <path
              className={styles['am-pf-shk']}
              d="M62 76 V62 a18 18 0 0 1 36 0 V76"
              fill="none"
              stroke="#f3e6d4"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <rect
              className={styles['am-pf-lk']}
              x="50"
              y="74"
              width="60"
              height="48"
              rx="11"
              fill={`url(#${lockGradId})`}
            />
            <circle cx="80" cy="93" r="6.5" fill="#3b1405" />
            <rect x="77" y="95" width="6" height="15" rx="3" fill="#3b1405" />
            <rect x="55" y="78" width="50" height="9" rx="4.5" fill="#ffffff" opacity="0.25" />
          </svg>
        </div>

        <div className={styles['am-pf-copy']}>
          <h2>
            {headlineLine1}
            <br />
            {headlineLine2}
          </h2>
          <ul>
            {trustBullets.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </aside>

      {/* Main Content Panel */}
      <main className={styles['am-pf-panel']}>
        <div className={styles['am-pf-wrap']}>
          <Link
            href={backHref}
            onClick={onBackClick}
            className={`${styles['am-pf-back']} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A]`}
          >
            <span aria-hidden="true">←</span>
            <span>{backLabel}</span>
          </Link>

          <div className={styles['am-pf-card']}>{children}</div>

          <footer className={styles['am-pf-foot']}>
            AlgoMania • A Visual Lab for Computer Science
          </footer>
        </div>
      </main>
    </div>
  );
}
