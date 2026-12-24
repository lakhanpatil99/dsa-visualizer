import React from 'react';
import Link from 'next/link';

/**
 * Shared unticked 18+ & legal policy consent checkbox for sign-up,
 * first-time Google sign-in, internship application, and payment checkout.
 */
export default function LegalAgeConsentCheckbox({
  id,
  checked,
  onChange,
  error = '',
  className = '',
  darkSurface = false,
  testId = 'legal-age-consent-checkbox',
}) {
  const inputId = id || 'legal-age-consent';
  const labelColor = darkSurface
    ? 'text-[#24231F] dark:text-[#EAE7DF]'
    : 'text-[#24231F]';
  const linkColor = darkSurface
    ? 'text-[#EF592A] hover:text-[#d64b20] dark:text-[#FF855E]'
    : 'text-[#EF592A] hover:text-[#d64b20]';

  return (
    <div className={`space-y-1.5 ${className}`}>
      <label
        htmlFor={inputId}
        className={`flex items-start gap-3 min-h-[44px] py-1.5 px-3 rounded-xl border cursor-pointer select-none transition-colors ${
          error
            ? 'border-red-500 bg-red-50/70 dark:bg-red-950/20'
            : darkSurface
            ? 'border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] hover:border-[#EF592A]/60'
            : 'border-[#DED9CE] bg-[#FAF8F3] hover:border-[#EF592A]/60'
        }`}
      >
        <input
          id={inputId}
          data-testid={testId}
          type="checkbox"
          checked={Boolean(checked)}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={error ? 'true' : 'false'}
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#C7C1B5] text-[#EF592A] focus:ring-[#EF592A] cursor-pointer"
        />
        <span className={`text-xs leading-relaxed ${labelColor}`}>
          I am 18 or older and agree to the{' '}
          <Link
            href="/terms"
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className={`font-semibold underline ${linkColor}`}
          >
            Terms
          </Link>{' '}
          and{' '}
          <Link
            href="/privacy"
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className={`font-semibold underline ${linkColor}`}
          >
            Privacy Policy
          </Link>
        </span>
      </label>

      {error && (
        <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
