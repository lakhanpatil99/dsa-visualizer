import React from 'react';
import styles from './AuthAction.module.css';

/**
 * Lightweight CSS + SVG editorial background for AlgoMania Firebase email actions.
 * Zero WebGL/Three.js overhead — loads instantaneously from email links on mobile
 * and respects prefers-reduced-motion automatically.
 */
export default function ActionBackground() {
  return (
    <div className={styles['am-auth-bg']} aria-hidden="true">
      <div className={styles['am-auth-grid']} />
      <div className={styles['am-auth-orb-orange']} />
      <div className={styles['am-auth-orb-green']} />

      {/* Subtle algorithmic node-edge topology */}
      <svg
        className={styles['am-auth-graph-svg']}
        viewBox="0 0 1200 800"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
      >
        <path
          d="M90 160 L260 110 L420 210 L210 310 Z"
          stroke="#DED9CE"
          strokeWidth="1.25"
          className={styles['am-auth-edge-flow']}
        />
        <path
          d="M840 540 L1020 470 L1110 640 L910 700 Z"
          stroke="#DED9CE"
          strokeWidth="1.25"
          className={styles['am-auth-edge-flow']}
        />
        <path
          d="M260 110 C520 70, 740 240, 1020 470"
          stroke="rgba(40, 83, 61, 0.14)"
          strokeWidth="1.2"
          strokeDasharray="4 6"
        />

        <circle cx="90" cy="160" r="4" fill="#EF592A" fillOpacity="0.35" />
        <circle cx="260" cy="110" r="5" fill="#28533D" fillOpacity="0.32" />
        <circle cx="420" cy="210" r="4" fill="#DED9CE" />
        <circle cx="210" cy="310" r="4.5" fill="#EF592A" fillOpacity="0.28" />

        <circle cx="840" cy="540" r="4.5" fill="#28533D" fillOpacity="0.32" />
        <circle cx="1020" cy="470" r="5.5" fill="#EF592A" fillOpacity="0.35" />
        <circle cx="1110" cy="640" r="4" fill="#DED9CE" />
        <circle cx="910" cy="700" r="4" fill="#28533D" fillOpacity="0.28" />
      </svg>
    </div>
  );
}
