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
      iconSrc: '/badges/01-verified-identity.svg',
    },
    {
      id: 'explorer',
      title: 'Lab Explorer',
      subtitle: totalTracked > 0 ? `${totalTracked} algo tracked` : 'Track 1 walkthrough',
      unlocked: totalTracked >= 1,
      tone: 'orange',
      iconSrc: '/badges/02-lab-explorer.svg',
    },
    {
      id: 'bronze-flame',
      title: 'Bronze Flame',
      subtitle: solvedTotal >= 20 ? `${solvedTotal} challenges solved` : `${solvedTotal}/20 solved`,
      unlocked: solvedTotal >= 20,
      tone: 'bronze',
      iconSrc: '/badges/03-bronze-flame.svg',
    },
    {
      id: 'silver-tier',
      title: 'Silver Contender',
      subtitle: solvedTotal >= 100 ? '100+ verified solves' : `${solvedTotal}/100 solved`,
      unlocked: solvedTotal >= 100,
      tone: 'silver',
      iconSrc: '/badges/04-silver-contender.svg',
    },
    {
      id: 'gold-tier',
      title: 'Gold Master',
      subtitle: solvedTotal >= 200 ? '200+ arena master' : `${solvedTotal}/200 solved`,
      unlocked: solvedTotal >= 200,
      tone: 'gold',
      iconSrc: '/badges/05-gold-master.svg',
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
      iconSrc: '/badges/06-certified-scholar.svg',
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
    <section className="p-4 sm:p-6 rounded-2xl border border-[#DED9CE] dark:border-[#383630] bg-[#FFFDF8] dark:bg-[#24231F] shadow-2xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="space-y-0.5">
          <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
            Achievements &amp; Milestones
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base sm:text-lg font-black tracking-tight text-[#24231F] dark:text-[#FFFDF8]">
              Unlocked Learner Badges ({unlockedCount}/{badges.length})
            </h2>
          </div>
        </div>
        <Link
          href="/certificates"
          className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1.5 rounded-lg border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] text-xs font-mono font-bold text-[#28533D] dark:text-[#6EE7B7] hover:border-[#28533D] transition-colors"
        >
          View Official Certificates →
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
        {badges.map((badge) => {
          const palette = getBadgeColors(badge.tone, badge.unlocked);
          return (
            <div
              key={badge.id}
              className={`h-full rounded-xl border p-3 sm:p-4 flex flex-col items-start justify-between gap-3 transition-all duration-200 ${
                badge.unlocked ? 'hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none' : ''
              } ${palette.card}`}
            >
              <div className="w-full flex items-start justify-between gap-1.5">
                <img
                  src={badge.iconSrc}
                  alt={badge.title}
                  width="48"
                  height="48"
                  loading="lazy"
                  style={badge.unlocked ? undefined : { filter: 'grayscale(1) opacity(.45)' }}
                  className="w-10 h-10 sm:w-12 sm:h-12 shrink-0 object-contain drop-shadow-2xs"
                />
                <span className={`shrink-0 whitespace-nowrap text-[9px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/80 dark:bg-black/30 border border-black/5 dark:border-white/10 ${palette.tag}`}>
                  {badge.unlocked ? 'Unlocked' : 'Locked'}
                </span>
              </div>
              <div className="min-w-0 w-full space-y-0.5">
                <p className="text-xs font-black tracking-tight truncate text-[#24231F] dark:text-[#FFFDF8]">
                  {badge.title}
                </p>
                <p className="text-[10px] font-mono text-[#69665F] dark:text-[#A09D95] truncate">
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
