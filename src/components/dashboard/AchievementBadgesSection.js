import React from 'react';
import Link from 'next/link';

/**
 * Achievement & Milestone Badges Strip driven 100% by real verified user metrics.
 */
export default function AchievementBadgesSection({
  emailVerified = false,
  totalTracked = 0,
  completedCount = 0,
  masteredCount = 0,
  uniqueSolvedCount = 0,
  certificatesCount = 0,
}) {
  const solvedTotal = Math.max(0, Number(uniqueSolvedCount) || 0);
  const completedPlusMastered = (Number(completedCount) || 0) + (Number(masteredCount) || 0);

  const badges = [
    {
      id: 'verified',
      title: 'Verified Identity',
      subtitle: emailVerified ? 'Email confirmed' : 'Verification pending',
      unlocked: Boolean(emailVerified),
      tone: 'forest',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
        </svg>
      ),
    },
    {
      id: 'explorer',
      title: 'Lab Explorer',
      subtitle: totalTracked > 0 ? `${totalTracked} algo tracked` : 'Track 1 walkthrough',
      unlocked: totalTracked >= 1,
      tone: 'orange',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
      ),
    },
    {
      id: 'bronze-flame',
      title: 'Bronze Flame',
      subtitle: solvedTotal >= 20 ? `${solvedTotal} challenges solved` : `${solvedTotal}/20 solved`,
      unlocked: solvedTotal >= 20,
      tone: 'bronze',
      icon: (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M12.9 2.2c.4 2.4-.5 4.2-1.8 5.8-1.1 1.3-1.6 2.5-1.2 4 .2.7.7 1.3 1.4 1.6-.4-1.5.2-2.9 1.4-4 1.6-1.5 2.7-3.4 2.7-5.8 2.9 2.1 4.6 5.4 4.6 8.8 0 5-3.8 9.2-8.8 9.4C6.1 22.2 2 18.2 2 13.1c0-3.7 2.1-7.1 5.4-9.1.4 2.2 1.6 3.5 2.9 4.5.2-2.2 1.1-4.3 2.6-6.3z" />
        </svg>
      ),
    },
    {
      id: 'silver-tier',
      title: 'Silver Contender',
      subtitle: solvedTotal >= 100 ? '100+ verified solves' : `${solvedTotal}/100 solved`,
      unlocked: solvedTotal >= 100,
      tone: 'silver',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.1} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 15l-3.5 2 .9-3.9L6 10.3l4-.3L12 6.3l2 3.7 4 .3-3.4 2.8.9 3.9L12 15z" />
        </svg>
      ),
    },
    {
      id: 'gold-tier',
      title: 'Gold Master',
      subtitle: solvedTotal >= 200 ? '200+ arena master' : `${solvedTotal}/200 solved`,
      unlocked: solvedTotal >= 200,
      tone: 'gold',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.1} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm2 3h10" />
        </svg>
      ),
    },
    {
      id: 'certified',
      title: 'Certified Scholar',
      subtitle:
        certificatesCount > 0
          ? `${certificatesCount} credential${certificatesCount > 1 ? 's' : ''} issued`
          : completedPlusMastered > 0
            ? `${completedPlusMastered} algo completed`
            : 'Earn a certificate',
      unlocked: certificatesCount > 0 || completedPlusMastered >= 3,
      tone: 'forest',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.1} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 14l9-5-9-5-9 5 9 5zm0 0v6m0-6l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
        </svg>
      ),
    },
  ];

  const unlockedCount = badges.filter((b) => b.unlocked).length;

  const getBadgeColors = (tone, unlocked) => {
    if (!unlocked) {
      return {
        card: 'bg-[#FAF8F3]/75 dark:bg-[#1C1B18]/75 border-[#DED9CE]/80 dark:border-[#383630]/80 opacity-75',
        icon: 'bg-[#ECEAE4] dark:bg-[#2A2823] text-[#8E8B83]',
        tag: 'text-[#8E8B83]',
      };
    }
    switch (tone) {
      case 'bronze':
        return {
          card: 'bg-gradient-to-br from-[#FFF8F1] to-[#F7EAE0] dark:from-[#2C211B] dark:to-[#241C17] border-[#C97B42]/45 shadow-xs',
          icon: 'bg-gradient-to-br from-[#EF592A] to-[#B45309] text-white shadow-sm',
          tag: 'text-[#9A4212] dark:text-[#FDBA74]',
        };
      case 'silver':
        return {
          card: 'bg-gradient-to-br from-[#F8FAFC] to-[#E2E8F0] dark:from-[#242930] dark:to-[#1C2026] border-[#64748B]/45 shadow-xs',
          icon: 'bg-gradient-to-br from-[#64748B] to-[#334155] text-white shadow-sm',
          tag: 'text-[#475569] dark:text-[#CBD5E1]',
        };
      case 'gold':
        return {
          card: 'bg-gradient-to-br from-[#FFFBEB] to-[#FEF3C7] dark:from-[#2D2614] dark:to-[#241E0F] border-[#D97706]/50 shadow-xs',
          icon: 'bg-gradient-to-br from-[#F59E0B] to-[#B45309] text-white shadow-sm',
          tag: 'text-[#92400E] dark:text-[#FCD34D]',
        };
      case 'orange':
        return {
          card: 'bg-[#FFF7F3] dark:bg-[#2D1F19] border-[#EF592A]/40 shadow-xs',
          icon: 'bg-[#EF592A] text-white shadow-sm',
          tag: 'text-[#EF592A] dark:text-[#FF9E7D]',
        };
      default:
        return {
          card: 'bg-[#F2F6EE] dark:bg-[#223026] border-[#28533D]/35 shadow-xs',
          icon: 'bg-[#28533D] text-white shadow-sm',
          tag: 'text-[#28533D] dark:text-[#6EE7B7]',
        };
    }
  };

  return (
    <section className="p-5 sm:p-6 rounded-2xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
            Achievements & Milestones
          </p>
          <h2 className="text-base sm:text-lg font-black tracking-tight text-[#24231F] dark:text-[#FFFDF8]">
            Unlocked Learner Badges ({unlockedCount}/{badges.length})
          </h2>
        </div>
        <Link
          href="/certificates"
          className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#28533D] dark:text-[#6EE7B7] hover:underline"
        >
          View Official Certificates →
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {badges.map((badge) => {
          const palette = getBadgeColors(badge.tone, badge.unlocked);
          return (
            <div
              key={badge.id}
              className={`rounded-xl border p-3.5 flex flex-col items-start justify-between gap-2.5 transition-all ${palette.card}`}
            >
              <div className="w-full flex items-center justify-between gap-2">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${palette.icon}`}>
                  {badge.icon}
                </div>
                <span className={`text-[9px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-white/70 dark:bg-black/25 ${palette.tag}`}>
                  {badge.unlocked ? 'Unlocked' : 'Locked'}
                </span>
              </div>
              <div className="min-w-0 w-full">
                <p className="text-xs font-black tracking-tight truncate text-[#24231F] dark:text-[#FFFDF8]">
                  {badge.title}
                </p>
                <p className="text-[10px] font-mono text-[#69665F] dark:text-[#A09D95] truncate mt-0.5">
                  {badge.subtitle}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
