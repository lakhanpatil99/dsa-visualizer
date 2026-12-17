import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { parseMarkdownBlocks } from './markdownParser';
import styles from './ChatMarkdown.module.css';

function renderInlineTokens(tokens, keyPrefix, onInternalNavigate) {
  if (!Array.isArray(tokens)) return null;

  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (!token) return null;

    switch (token.type) {
      case 'text':
        return <React.Fragment key={key}>{token.value}</React.Fragment>;

      case 'code':
        return (
          <code key={key} className={styles['am-chat-inline-code']}>
            {token.value}
          </code>
        );

      case 'strong':
        return (
          <strong key={key} className={styles['am-chat-strong']}>
            {renderInlineTokens(token.children, key, onInternalNavigate)}
          </strong>
        );

      case 'em':
        return (
          <em key={key} className={styles['am-chat-em']}>
            {renderInlineTokens(token.children, key, onInternalNavigate)}
          </em>
        );

      case 'link': {
        const labelNodes = renderInlineTokens(token.children, key, onInternalNavigate);
        if (!token.isExternal) {
          if (token.href?.startsWith('/labs/system-design')) {
            return (
              <a
                key={key}
                href={token.href}
                onClick={() => onInternalNavigate?.()}
                className={styles['am-chat-link']}
              >
                {labelNodes}
              </a>
            );
          }
          return (
            <Link
              key={key}
              href={token.href}
              onClick={() => onInternalNavigate?.()}
              className={styles['am-chat-link']}
            >
              {labelNodes}
            </Link>
          );
        }
        return (
          <a
            key={key}
            href={token.href}
            target="_blank"
            rel="noopener noreferrer"
            className={styles['am-chat-link']}
          >
            {labelNodes}
          </a>
        );
      }

      default:
        return null;
    }
  });
}

function CodeBlockCard({ lang, code }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        setCopied(true);
        return;
      }
    } catch {
      // Clipboard API blocked or unavailable; ignore gracefully
    }
  };

  return (
    <div className={styles['am-chat-code-card']}>
      <div className={styles['am-chat-code-head']}>
        <span className={styles['am-chat-code-lang']}>{lang || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? 'Copied code' : 'Copy code'}
          className={styles['am-chat-copy-btn']}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className={styles['am-chat-pre']}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

export default function MarkdownMessage({ content, onInternalNavigate }) {
  const blocks = parseMarkdownBlocks(content);

  if (blocks.length === 0) {
    return (
      <div className={styles['am-chat-root']}>
        <p className={styles['am-chat-p']}>{content || ''}</p>
      </div>
    );
  }

  return (
    <div className={styles['am-chat-root']}>
      {blocks.map((block, idx) => {
        const key = `b-${idx}`;

        switch (block.type) {
          case 'heading': {
            const HeadingTag = block.level <= 2 ? 'h3' : 'h4';
            const className = block.level <= 2 ? styles['am-chat-h'] : styles['am-chat-h-sub'];
            return (
              <HeadingTag key={key} className={className}>
                {renderInlineTokens(block.children, key, onInternalNavigate)}
              </HeadingTag>
            );
          }

          case 'paragraph':
            return (
              <p key={key} className={styles['am-chat-p']}>
                {block.lines.map((lineTokens, lineIdx) => (
                  <React.Fragment key={`${key}-l-${lineIdx}`}>
                    {lineIdx > 0 && <br />}
                    {renderInlineTokens(lineTokens, `${key}-l-${lineIdx}`, onInternalNavigate)}
                  </React.Fragment>
                ))}
              </p>
            );

          case 'ul':
            return (
              <ul key={key} className={styles['am-chat-ul']}>
                {block.items.map((itemTokens, itemIdx) => (
                  <li key={`${key}-i-${itemIdx}`} className={styles['am-chat-li']}>
                    {renderInlineTokens(itemTokens, `${key}-i-${itemIdx}`, onInternalNavigate)}
                  </li>
                ))}
              </ul>
            );

          case 'ol':
            return (
              <ol key={key} className={styles['am-chat-ol']}>
                {block.items.map((itemTokens, itemIdx) => (
                  <li key={`${key}-i-${itemIdx}`} className={styles['am-chat-li']}>
                    {renderInlineTokens(itemTokens, `${key}-i-${itemIdx}`, onInternalNavigate)}
                  </li>
                ))}
              </ol>
            );

          case 'codeBlock':
            return <CodeBlockCard key={key} lang={block.lang} code={block.code} />;

          case 'table':
            return (
              <div key={key} className={styles['am-chat-table-wrap']}>
                <table className={styles['am-chat-table']}>
                  <thead>
                    <tr className={styles['am-chat-tr']}>
                      {block.headers.map((headerTokens, hIdx) => (
                        <th key={`${key}-h-${hIdx}`} className={styles['am-chat-th']}>
                          {renderInlineTokens(headerTokens, `${key}-h-${hIdx}`, onInternalNavigate)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, rIdx) => (
                      <tr key={`${key}-r-${rIdx}`} className={styles['am-chat-tr']}>
                        {row.map((cellTokens, cIdx) => (
                          <td key={`${key}-r-${rIdx}-c-${cIdx}`} className={styles['am-chat-td']}>
                            {renderInlineTokens(
                              cellTokens,
                              `${key}-r-${rIdx}-c-${cIdx}`,
                              onInternalNavigate
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );

          case 'blockquote':
            return (
              <blockquote key={key} className={styles['am-chat-blockquote']}>
                {block.lines.map((lineTokens, lineIdx) => (
                  <React.Fragment key={`${key}-q-${lineIdx}`}>
                    {lineIdx > 0 && <br />}
                    {renderInlineTokens(lineTokens, `${key}-q-${lineIdx}`, onInternalNavigate)}
                  </React.Fragment>
                ))}
              </blockquote>
            );

          case 'hr':
            return <hr key={key} className={styles['am-chat-hr']} />;

          default:
            return null;
        }
      })}
    </div>
  );
}
