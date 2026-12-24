import React, { forwardRef, useId } from 'react';
import Link from 'next/link';

/**
 * Clean, box-free unticked 18+ & legal policy consent checkbox shared across
 * registration, first-time Google sign-in, internship application, and checkout.
 */
const LegalAgeConsentCheckbox = forwardRef(function LegalAgeConsentCheckbox(
  {
    id,
    checked,
    onChange,
    error = '',
    className = '',
    darkSurface = false,
    testId = 'legal-age-consent-checkbox',
  },
  ref
) {
  const generatedId = useId();
  const inputId = id || `legal-age-consent-${generatedId}`;
  const textId = `${inputId}-text`;
  const errorId = `${inputId}-error`;

  const textColor = darkSurface
    ? 'text-[#24231F] dark:text-[#EAE7DF]'
    : 'text-[#24231F]';
  const linkColor = darkSurface
    ? 'text-[#EF592A] hover:text-[#d64b20] dark:text-[#FF855E]'
    : 'text-[#EF592A] hover:text-[#d64b20]';

  const handleWrapperClick = (e) => {
    if (e.target.closest('a') || e.target.closest('label') || e.target.tagName === 'INPUT') {
      return;
    }
    onChange(!checked);
    if (ref && typeof ref === 'object' && ref.current) {
      ref.current.focus();
    }
  };

  return (
    <div className={`space-y-1.5 text-left ${className}`}>
      <div
        onClick={handleWrapperClick}
        className="flex items-start gap-[10px]"
      >
        <input
          ref={ref}
          id={inputId}
          data-testid={testId}
          type="checkbox"
          checked={Boolean(checked)}
          onChange={(e) => onChange(e.target.checked)}
          aria-labelledby={textId}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? errorId : undefined}
          className="mt-[2px] h-[18px] w-[18px] shrink-0 rounded border border-[#9E978B] dark:border-[#69665F] accent-[#EF592A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EF592A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFDF8] dark:focus-visible:ring-offset-[#24231F] cursor-pointer"
        />
        <span
          id={textId}
          className={`text-[14px] leading-[1.45] select-none ${textColor}`}
        >
          <label htmlFor={inputId} className="cursor-pointer">
            I am 18 or older and agree to the{' '}
          </label>
          <Link
            href="/terms"
            target="_blank"
            rel="noopener noreferrer"
            className={`font-medium underline ${linkColor}`}
          >
            Terms
          </Link>
          <label htmlFor={inputId} className="cursor-pointer">
            {' '}
            and{' '}
          </label>
          <Link
            href="/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className={`font-medium underline ${linkColor}`}
          >
            Privacy Policy
          </Link>
          <label htmlFor={inputId} className="cursor-pointer">
            .
          </label>
        </span>
      </div>

      {error && (
        <p
          id={errorId}
          role="alert"
          aria-live="polite"
          className="text-xs font-medium text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      )}
    </div>
  );
});

export default LegalAgeConsentCheckbox;
