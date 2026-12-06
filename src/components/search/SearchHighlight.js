import React from 'react';
import { getHighlightSegments } from '../../../lib/search/catalogSearch';

export default function SearchHighlight({ text, query, className = '' }) {
  const segments = getHighlightSegments(text, query);

  return (
    <span className={className}>
      {segments.map((seg, idx) =>
        seg.match ? (
          <mark
            key={idx}
            className="bg-[#EF592A]/20 dark:bg-[#EF592A]/30 text-[#24231F] dark:text-[#FFFDF8] rounded px-0.5 font-semibold"
          >
            {seg.text}
          </mark>
        ) : (
          <React.Fragment key={idx}>{seg.text}</React.Fragment>
        )
      )}
    </span>
  );
}
