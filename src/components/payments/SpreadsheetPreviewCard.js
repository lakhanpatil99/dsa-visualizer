import React, { useState } from 'react';
import { APP_UNAVAILABLE_NOTICE, useHidePurchasesInApp } from '../../../lib/platform/appShell';

const SAMPLE_TRACKER_ROWS = [
  { id: 1, name: '[Hiring Manager / Lead]', channel: 'careers@[company].com', role: 'Software Engineer (Backend)', company: '[Target Company A]', location: 'India', status: 'Not Contacted' },
  { id: 2, name: '[Alumni / Peer Engineer]', channel: 'LinkedIn / Referral', role: 'Full Stack Developer', company: '[Target Company B]', location: 'India', status: 'Follow-Up Day 4' },
  { id: 3, name: '[Engineering Recruiter]', channel: 'jobs@[company].io', role: 'SDE-1 / New Grad', company: '[Target Company C]', location: 'Bengaluru', status: 'Not Contacted' },
  { id: 4, name: '[Platform Team Lead]', channel: 'Referral Request', role: 'Platform Engineer', company: '[Target Company D]', location: 'Hyderabad', status: 'Replied' },
  { id: 5, name: '[Talent Team]', channel: 'careers@[company].in', role: 'Associate SDE', company: '[Target Company E]', location: 'Pune', status: 'Not Contacted' },
  { id: 6, name: '[Tech Lead]', channel: 'GitHub / Cold Note', role: 'Systems Engineer', company: '[Target Company F]', location: 'Remote', status: 'Not Contacted' },
];

const WEEKLY_PLAN_ROWS = [
  { week: 'Week 1', task: 'Finalize 1-page ATS resume with clear project metrics & links', done: 'Yes' },
  { week: 'Week 1', task: 'Polish flagship GitHub repositories and architecture READMEs', done: 'No' },
  { week: 'Week 2', task: 'Shortlist 20 target engineering teams from official career pages', done: 'No' },
  { week: 'Week 2', task: 'Send 5 custom 3-sentence outreach notes per day cleanly', done: 'No' },
  { week: 'Week 3', task: 'Log replies and send polite Day-4 value-add bumps', done: 'No' },
  { week: 'Week 4', task: 'Review reply rates and prepare for referral interviews', done: 'No' },
];

export default function SpreadsheetPreviewCard({ unlocked = false }) {
  const [activeTab, setActiveTab] = useState('tracker');
  const hidePurchasesInApp = useHidePurchasesInApp();

  return (
    <div className="rounded-3xl bg-white dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] shadow-sm overflow-hidden">
      {/* Spreadsheet Title & Sheet Switcher */}
      <div className="px-5 py-3.5 bg-[#FAF8F3] dark:bg-[#1D1C19] border-b border-[#DED9CE] dark:border-[#383630] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#0B3018] dark:text-[#88C49F]">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#F15A29]" />
          <span>Spreadsheet Preview (.xlsx)</span>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-mono">
          <button
            type="button"
            onClick={() => setActiveTab('tracker')}
            className={`px-3 py-1 rounded-lg font-bold transition-colors ${
              activeTab === 'tracker'
                ? 'bg-[#0B3018] text-white'
                : 'bg-white dark:bg-[#2A2823] text-[#57544D] dark:text-[#B8B3A8] border border-[#DED9CE] dark:border-[#383630]'
            }`}
          >
            Outreach Tracker
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('weekly')}
            className={`px-3 py-1 rounded-lg font-bold transition-colors ${
              activeTab === 'weekly'
                ? 'bg-[#F15A29] text-white'
                : 'bg-white dark:bg-[#2A2823] text-[#57544D] dark:text-[#B8B3A8] border border-[#DED9CE] dark:border-[#383630]'
            }`}
          >
            Weekly Plan
          </button>
        </div>
      </div>

      {/* Excel Workbook Canvas Mirror */}
      <div className="relative select-none">
        {/* AlgoMania Banner Row inside Sheet */}
        <div className="bg-[#FAF6EE] dark:bg-[#1B1A16] border-b-2 border-[#F15A29] px-6 py-4 text-center">
          <div className="text-xl sm:text-2xl font-serif font-bold tracking-tight">
            <span className="text-[#0B3018] dark:text-[#88C49F]">Algo</span>
            <span className="text-[#F15A29]">Mania</span>
          </div>
          <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#F15A29] mt-0.5">
            All The Best • Outreach &amp; Weekly Execution Sheet
          </div>
        </div>

        {/* Table Header + Rows */}
        <div className="overflow-x-auto">
          {activeTab === 'tracker' ? (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0B3018] text-white font-mono text-[11px]">
                  <th className="py-2.5 px-3 border-r border-white/15 w-10">#</th>
                  <th className="py-2.5 px-3 border-r border-white/15">Contact / Role</th>
                  <th className="py-2.5 px-3 border-r border-white/15">Channel</th>
                  <th className="py-2.5 px-3 border-r border-white/15">Target Title</th>
                  <th className="py-2.5 px-3 border-r border-white/15">Company</th>
                  <th className="py-2.5 px-3 border-r border-white/15">Location</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE7DC] dark:divide-[#32302B]">
                {SAMPLE_TRACKER_ROWS.map((row, index) => {
                  const isBlurred = !unlocked && index >= 2;
                  return (
                    <tr
                      key={row.id}
                      className={`bg-white dark:bg-[#24231F] ${
                        isBlurred ? 'blur-[5px] opacity-60 pointer-events-none' : ''
                      }`}
                    >
                      <td className="py-2 px-3 font-mono text-[#69665F] border-r border-[#EFECE4] dark:border-[#32302B]">
                        {row.id}
                      </td>
                      <td className="py-2 px-3 font-medium text-[#24231F] dark:text-[#FFFDF8] border-r border-[#EFECE4] dark:border-[#32302B] whitespace-nowrap">
                        {row.name}
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] text-[#57544D] dark:text-[#B8B3A8] border-r border-[#EFECE4] dark:border-[#32302B] whitespace-nowrap">
                        {row.channel}
                      </td>
                      <td className="py-2 px-3 text-[#24231F] dark:text-[#EAE7DF] border-r border-[#EFECE4] dark:border-[#32302B] whitespace-nowrap">
                        {row.role}
                      </td>
                      <td className="py-2 px-3 text-[#24231F] dark:text-[#EAE7DF] border-r border-[#EFECE4] dark:border-[#32302B] whitespace-nowrap">
                        {row.company}
                      </td>
                      <td className="py-2 px-3 text-[#57544D] dark:text-[#B8B3A8] border-r border-[#EFECE4] dark:border-[#32302B] whitespace-nowrap">
                        {row.location}
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] text-[#57544D] dark:text-[#B8B3A8] whitespace-nowrap">
                        {row.status}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0B3018] text-white font-mono text-[11px]">
                  <th className="py-2.5 px-3 border-r border-white/15 w-24">Week</th>
                  <th className="py-2.5 px-3 border-r border-white/15">Execution Task</th>
                  <th className="py-2.5 px-3 w-24">Done?</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE7DC] dark:divide-[#32302B]">
                {WEEKLY_PLAN_ROWS.map((row, index) => {
                  const isBlurred = !unlocked && index >= 2;
                  return (
                    <tr
                      key={index}
                      className={`bg-white dark:bg-[#24231F] ${
                        isBlurred ? 'blur-[5px] opacity-60 pointer-events-none' : ''
                      }`}
                    >
                      <td className="py-2 px-3 font-mono font-bold text-[#F15A29] border-r border-[#EFECE4] dark:border-[#32302B]">
                        {row.week}
                      </td>
                      <td className="py-2 px-3 text-[#24231F] dark:text-[#FFFDF8] border-r border-[#EFECE4] dark:border-[#32302B]">
                        {row.task}
                      </td>
                      <td className="py-2 px-3 font-mono text-[#57544D] dark:text-[#B8B3A8]">
                        {row.done}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Locked 50% Blur Frosted Overlay */}
        {!unlocked && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-[#F7F3EB] via-[#F7F3EB]/85 to-transparent dark:from-[#1E1D19] dark:via-[#1E1D19]/85 flex flex-col items-center justify-end pb-6 px-4 text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/95 dark:bg-[#24231F]/95 border border-[#DED9CE] dark:border-[#383630] shadow-md text-xs font-bold text-[#0B3018] dark:text-[#FFFDF8]">
              <span aria-hidden="true">🔒</span>
              <span>
                {hidePurchasesInApp
                  ? `Locked Preview — ${APP_UNAVAILABLE_NOTICE}`
                  : 'Locked Preview (50% Blurred) — Unlock for Rs. 30 to Download .xlsx'}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
