import React from 'react';
import Link from 'next/link';
import { useHidePurchasesInApp } from '../../../lib/platform/appShell';

function formatSchedule(iso) {
  if (!iso) return 'Schedule to be announced';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Schedule to be announced';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  });
}

export default function WebinarCard({ webinar }) {
  const hidePurchasesInApp = useHidePurchasesInApp();
  if (!webinar) return null;

  const outcomes = Array.isArray(webinar.learningOutcomes) ? webinar.learningOutcomes : [];
  const previewOutcomes = outcomes.slice(0, 3);
  const extraCount = Math.max(0, outcomes.length - previewOutcomes.length);

  return (
    <article className="group flex flex-col rounded-2xl overflow-hidden bg-[#FFFDF8] dark:bg-[#22201C] border border-[#DED9CE] dark:border-[#383630] shadow-xs hover:border-[#F15A29]/60 transition-all">
      {/* Thumbnail */}
      <div className="relative aspect-[4/3] bg-[#181714] overflow-hidden">
        <img
          src={
            !webinar.thumbnail || webinar.thumbnail === '/images/automation-academy-banner.png'
              ? '/images/automation-academy-visual.jpg'
              : webinar.thumbnail
          }
          alt={webinar.title}
          width={696}
          height={522}
          loading="eager"
          decoding="async"
          onError={(e) => {
            if (e.currentTarget.src && !e.currentTarget.src.endsWith('/images/automation-academy-visual.jpg')) {
              e.currentTarget.src = '/images/automation-academy-visual.jpg';
            }
          }}
          className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent pointer-events-none" />
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#12110E]/85 border border-[#F15A29]/50 text-[#FF8A5C] text-[10px] font-mono font-bold uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F15A29]" />
            Live Webinar
          </span>
          {webinar.categoryLabel && (
            <span className="px-2.5 py-1 rounded-full bg-[#0B3018]/90 text-[#A8DFBC] text-[10px] font-mono font-semibold">
              {webinar.categoryLabel}
            </span>
          )}
        </div>
        {!hidePurchasesInApp && (
          <div className="absolute bottom-3 right-3 px-3 py-1 rounded-lg bg-[#F15A29] text-white text-xs font-mono font-bold shadow">
            ₹{webinar.price}
          </div>
        )}
      </div>

      {/* Card Body */}
      <div className="flex-1 flex flex-col p-5 space-y-4">
        <div>
          <h3 className="text-lg font-serif font-bold text-[#0B3018] dark:text-[#FFFDF8] leading-snug">
            {webinar.title}
          </h3>
          <p className="mt-2 text-xs sm:text-sm text-[#57544D] dark:text-[#B8B3A8] line-clamp-3 leading-relaxed">
            {webinar.description}
          </p>
        </div>

        {/* Metadata Strip */}
        <div className="grid grid-cols-1 gap-1.5 rounded-xl bg-[#F7F3EB] dark:bg-[#191815] border border-[#E6E0D4] dark:border-[#32302B] p-3 text-[11px] font-mono text-[#45423C] dark:text-[#CEC8BC]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#777268]">Session</span>
            <span className="font-semibold text-right">{formatSchedule(webinar.scheduledAt)}</span>
          </div>
          {webinar.duration && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#777268]">Duration</span>
              <span className="font-semibold">{webinar.duration}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#777268]">Platform</span>
            <span className="font-semibold">{webinar.platformLabel || 'Live Session'}</span>
          </div>
        </div>

        {/* Learning Outcomes Preview */}
        {previewOutcomes.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#777268]">
              What you will learn
            </p>
            <ul className="space-y-1 text-xs text-[#3C3933] dark:text-[#D5D0C5]">
              {previewOutcomes.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="text-[#F15A29] font-bold">✓</span>
                  <span className="line-clamp-1">{item}</span>
                </li>
              ))}
            </ul>
            {extraCount > 0 && (
              <p className="text-[11px] font-mono text-[#777268]">+{extraCount} more modules covered live</p>
            )}
          </div>
        )}

        {/* CTA Footer */}
        <div className="pt-2 mt-auto">
          <Link
            href={`/webinars/${webinar.slug}`}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B3018] hover:bg-[#124926] text-[#FFFDF8] text-xs font-bold transition-colors"
          >
            <span>View Details &amp; Curriculum</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
