import React, { useEffect, useId, useRef, useState } from 'react';
import styles from './VerifiedTick.module.css';
import { VERIFIED_TICK_PATHS, resolveVerifiedTickShape } from './verifiedTickShape';

const SPARK_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

export default function VerifiedTick({ type }) {
  const wrapRef = useRef(null);
  const [isPaused, setIsPaused] = useState(false);
  const uid = useId().replace(/:/g, '');
  const shape = resolveVerifiedTickShape(type);

  const gradId = `am-vt-grad-${uid}`;
  const clipId = `am-vt-clip-${uid}`;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return undefined;
    }

    let inView = true;
    const syncPause = () => {
      setIsPaused(!inView || document.hidden);
    };

    let observer = null;
    if (typeof window.IntersectionObserver === 'function' && wrapRef.current) {
      observer = new window.IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          inView = entry ? entry.isIntersecting : true;
          syncPause();
        },
        { threshold: 0.05 }
      );
      observer.observe(wrapRef.current);
    }

    document.addEventListener('visibilitychange', syncPause);
    return () => {
      document.removeEventListener('visibilitychange', syncPause);
      if (observer) {
        observer.disconnect();
      }
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      className={`${styles.wrap} ${isPaused ? styles.paused : ''}`}
      data-shape={shape.kind}
      data-paused={isPaused ? 'true' : 'false'}
    >
      <svg
        viewBox="0 0 160 160"
        className={styles.svg}
        role="img"
        aria-label="Verified credential"
      >
        <title>Verified credential</title>
        <defs>
          <linearGradient id={gradId} x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor="#6FD0FF" />
            <stop offset="50%" stopColor="#2383F5" />
            <stop offset="100%" stopColor="#0B3FB0" />
          </linearGradient>
          <clipPath id={clipId}>
            <path d={shape.path} />
          </clipPath>
        </defs>

        {/* Slowly rotating orbit rings */}
        <circle
          className={styles.orbitOuter}
          cx="80"
          cy="80"
          r="72"
          fill="none"
          stroke="#2383F5"
          strokeWidth="2.2"
          strokeDasharray="2 7"
          strokeLinecap="round"
          opacity="0.72"
        />
        <circle
          className={styles.orbitInner}
          cx="80"
          cy="80"
          r="62"
          fill="none"
          stroke="#6FD0FF"
          strokeWidth="2.2"
          strokeDasharray="34 64"
          strokeLinecap="round"
          opacity="0.78"
        />

        {/* Two blue rings expand once on appear */}
        <circle
          className={styles.pulseRingOne}
          cx="80"
          cy="80"
          r="56"
          fill="none"
          stroke="#2383F5"
          strokeWidth="2.5"
        />
        <circle
          className={styles.pulseRingTwo}
          cx="80"
          cy="80"
          r="56"
          fill="none"
          stroke="#6FD0FF"
          strokeWidth="2"
        />

        {/* Short sparks burst once on appear */}
        <g aria-hidden="true">
          {SPARK_ANGLES.map((deg) => (
            <g key={deg} transform={`rotate(${deg} 80 80)`}>
              <line
                className={styles.sparkLine}
                x1="80"
                y1="18"
                x2="80"
                y2="27"
                stroke={deg % 90 === 0 ? '#2383F5' : '#6FD0FF'}
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </g>
          ))}
        </g>

        {/* Gentle continuous float + pop-in spin */}
        <g className={styles.floatGroup}>
          <g className={styles.popGroup}>
            {/* 3D depth layer offset 6px downward */}
            <path d={shape.path} transform="translate(0 6)" fill="#082E82" />

            {/* Blue gradient fill + crisp light bevel edge */}
            <path
              d={shape.path}
              fill={`url(#${gradId})`}
              stroke="#BFE6FF"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />

            {/* Glossy shine sweep clipped to badge silhouette */}
            <g clipPath={`url(#${clipId})`}>
              <rect
                className={styles.shineSweep}
                x="48"
                y="16"
                width="32"
                height="132"
                fill="#FFFFFF"
              />
            </g>

            {/* White verified tick draws itself */}
            <path
              className={styles.tickPath}
              d={VERIFIED_TICK_PATHS.tick}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="11"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength="100"
            />
          </g>
        </g>
      </svg>
    </div>
  );
}
