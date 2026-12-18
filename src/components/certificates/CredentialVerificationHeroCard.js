import React, { useId, useRef } from 'react';
import styles from './CertificateVerification.module.css';
import { getCredentialHeroPresentation } from './heroPresentation';

function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function CredentialVerificationHeroCard({ certificate }) {
  const stageRef = useRef(null);
  const cardRef = useRef(null);
  const uid = useId().replace(/:/g, '');

  const hero = getCredentialHeroPresentation(certificate);
  const badgeFontSize = hero.badgeText.length > 3 ? 24 : hero.badgeText.length > 2 ? 30 : 34;

  const handlePointerMove = (e) => {
    if (prefersReducedMotion()) return;
    const stage = stageRef.current;
    const card = cardRef.current;
    if (!stage || !card) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    card.style.animation = 'none';
    card.style.transform = `rotateY(${x * 46}deg) rotateX(${-y * 36}deg)`;
    card.style.setProperty('--gx', `${50 + x * 100}%`);
    card.style.setProperty('--gy', `${50 + y * 100}%`);
  };

  const handlePointerLeave = () => {
    const card = cardRef.current;
    if (!card) return;
    card.style.transform = '';
    card.style.animation = '';
  };

  const handleFlip = () => {
    if (prefersReducedMotion()) return;
    const card = cardRef.current;
    if (!card || typeof card.animate !== 'function') return;
    try {
      card.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(360deg)' }], {
        duration: 1050,
        easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      });
    } catch {
      // Progressive enhancement fallback: ignore if Web Animations API rejects
    }
  };

  const hxGradId = `am-cert-hx-${uid}`;
  const hiGradId = `am-cert-hi-${uid}`;
  const tgGradId = `am-cert-tg-${uid}`;

  return (
    <div aria-hidden="true">
      <div
        ref={stageRef}
        className={styles.stage}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={handleFlip}
      >
        <div
          ref={cardRef}
          className={styles.card}
          data-theme-key={hero.themeKey}
          style={{
            '--a1': hero.palette[0],
            '--a2': hero.palette[1],
            '--a3': hero.palette[2],
          }}
        >
          <div className={styles.cardBg} />
          <div className={styles.cardInner}>
            <div className={styles.cardHeader}>
              <div className={styles.emblem}>
                <svg viewBox="0 0 120 120" className={styles.emblemSvg}>
                  <defs>
                    <linearGradient id={hxGradId} x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0" stopColor="var(--a1)" />
                      <stop offset="0.5" stopColor="var(--a2)" />
                      <stop offset="1" stopColor="var(--a3)" />
                    </linearGradient>
                    <linearGradient id={hiGradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#1a2b23" />
                      <stop offset="1" stopColor="#070d0a" />
                    </linearGradient>
                    <linearGradient id={tgGradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="var(--a1)" />
                      <stop offset="1" stopColor="var(--a2)" />
                    </linearGradient>
                  </defs>
                  <circle
                    className={styles.ring}
                    cx="60"
                    cy="60"
                    r="57"
                    fill="none"
                    stroke="var(--a1)"
                    strokeWidth="1.4"
                    strokeDasharray="2 6"
                    strokeLinecap="round"
                  />
                  <polygon points="60,8 106,34 106,86 60,112 14,86 14,34" fill={`url(#${hxGradId})`} />
                  <polygon points="60,20 96,40 96,80 60,100 24,80 24,40" fill={`url(#${hiGradId})`} />
                  <g stroke="#ffffff" strokeOpacity="0.12">
                    <path d="M60 60L60 20M60 60L96 40M60 60L96 80M60 60L60 100M60 60L24 80M60 60L24 40" />
                  </g>
                  <polygon points="60,8 106,34 60,58 14,34" fill="#ffffff" opacity="0.22" />
                  <text
                    x="60"
                    y="67"
                    textAnchor="middle"
                    fontFamily="Georgia, serif"
                    fontWeight="900"
                    fontSize={badgeFontSize}
                    fill={`url(#${tgGradId})`}
                  >
                    {hero.badgeText}
                  </text>
                  <text
                    x="60"
                    y="84"
                    textAnchor="middle"
                    fontFamily="Trebuchet MS, system-ui, sans-serif"
                    fontWeight="800"
                    fontSize="8"
                    letterSpacing="1.6"
                    fill="var(--a1)"
                  >
                    {hero.badgeSubtext}
                  </text>
                </svg>
              </div>
              <div className={styles.heroMeta}>
                <small className={styles.heroMetaKind}>{hero.kindLabel}</small>
                <strong className={styles.heroMetaTier}>{hero.tierWord}</strong>
                <i className={styles.heroMetaCheck}>✓ Verified credential</i>
              </div>
            </div>

            <div className={styles.cardNameBlock}>
              <small className={styles.cardNameLabel}>ISSUED TO</small>
              <b className={styles.cardRecipient}>{certificate?.recipientName}</b>
            </div>

            <div className={styles.cardBottom}>
              <div className={styles.chipFoil} />
              <code className={styles.cardShortId}>{hero.shortId}</code>
              <span className={styles.cardValidPill}>✓ VALID</span>
            </div>
          </div>
        </div>
      </div>
      <div className={styles.floor} />
    </div>
  );
}
