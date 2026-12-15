/**
 * Safe, dependency-free Markdown parser for AlgoMania Assistant AI replies.
 * Produces structured AST nodes for React rendering (never raw HTML strings).
 */

const SAFE_EXTERNAL_PROTOCOL_RE = /^(?:https?:\/\/|mailto:)/i;
const SAFE_INTERNAL_PATH_RE = /^\/(?!\/)/;

export function sanitizeMarkdownHref(rawHref) {
  if (typeof rawHref !== 'string') return null;
  let cleaned = rawHref.trim();
  if (!cleaned) return null;

  if (cleaned.startsWith('<') && cleaned.endsWith('>')) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  // Strip control / whitespace characters that could smuggle scripts
  if (/[\u0000-\u001f\u007f]/.test(cleaned)) return null;

  if (SAFE_INTERNAL_PATH_RE.test(cleaned)) {
    return { href: cleaned, isExternal: false };
  }

  if (SAFE_EXTERNAL_PROTOCOL_RE.test(cleaned)) {
    return { href: cleaned, isExternal: true };
  }

  return null;
}

function isBoundaryWordBoundary(str, idx) {
  if (idx < 0 || idx >= str.length) return true;
  return /[\s([{"'.,!?;:/\-]/.test(str[idx]);
}

/**
 * Parses inline Markdown spans safely while tolerating imperfect model markers
 * such as unbalanced "*Title**" or "**Title*".
 */
export function parseInlineMarkdown(rawText) {
  if (typeof rawText !== 'string' || rawText.length === 0) return [];

  const tokens = [];
  let buffer = '';
  let i = 0;

  const flushBuffer = () => {
    if (buffer.length > 0) {
      tokens.push({ type: 'text', value: buffer });
      buffer = '';
    }
  };

  while (i < rawText.length) {
    const ch = rawText[i];

    // 1. Escaped character
    if (ch === '\\' && i + 1 < rawText.length) {
      const next = rawText[i + 1];
      if ('\\`*_{}[]()#+-.!|>~'.includes(next)) {
        buffer += next;
        i += 2;
        continue;
      }
    }

    // 2. Inline code `...`
    if (ch === '`') {
      let tickCount = 1;
      while (rawText[i + tickCount] === '`') tickCount += 1;
      const closingFence = '`'.repeat(tickCount);
      const closeIdx = rawText.indexOf(closingFence, i + tickCount);
      if (closeIdx !== -1) {
        flushBuffer();
        const codeContent = rawText.slice(i + tickCount, closeIdx).trim();
        tokens.push({ type: 'code', value: codeContent });
        i = closeIdx + tickCount;
        continue;
      }
      // Stray backtick without closing pair — emit literally without crashing
      buffer += closingFence;
      i += tickCount;
      continue;
    }

    // 3. Markdown link [label](url) (supports balanced parentheses in URLs)
    if (ch === '[') {
      const closeBracket = rawText.indexOf(']', i + 1);
      if (closeBracket !== -1 && rawText[closeBracket + 1] === '(') {
        let depth = 1;
        let scan = closeBracket + 2;
        while (scan < rawText.length && depth > 0) {
          if (rawText[scan] === '(') depth += 1;
          else if (rawText[scan] === ')') depth -= 1;
          if (depth === 0) break;
          scan += 1;
        }
        const closeParen = depth === 0 ? scan : -1;
        if (closeParen !== -1) {
          const label = rawText.slice(i + 1, closeBracket);
          const hrefRaw = rawText.slice(closeBracket + 2, closeParen);
          const safeLink = sanitizeMarkdownHref(hrefRaw);
          flushBuffer();
          if (safeLink) {
            tokens.push({
              type: 'link',
              href: safeLink.href,
              isExternal: safeLink.isExternal,
              children: parseInlineMarkdown(label),
            });
          } else {
            tokens.push(...parseInlineMarkdown(label));
          }
          i = closeParen + 1;
          continue;
        }
      }
    }

    // 4. Bare https:// or http:// URL
    if (
      (rawText.startsWith('https://', i) || rawText.startsWith('http://', i)) &&
      (i === 0 || isBoundaryWordBoundary(rawText, i - 1))
    ) {
      const rest = rawText.slice(i);
      const urlMatch = rest.match(/^https?:\/\/[^\s<>"')\]]+/i);
      if (urlMatch) {
        let candidateUrl = urlMatch[0];
        let trailing = '';
        while (/[.,!?;:]$/.test(candidateUrl)) {
          trailing = candidateUrl.slice(-1) + trailing;
          candidateUrl = candidateUrl.slice(0, -1);
        }
        const safeLink = sanitizeMarkdownHref(candidateUrl);
        if (safeLink) {
          flushBuffer();
          tokens.push({
            type: 'link',
            href: safeLink.href,
            isExternal: true,
            children: [{ type: 'text', value: candidateUrl }],
          });
          if (trailing) buffer += trailing;
          i += urlMatch[0].length;
          continue;
        }
      }
    }

    // 5. Bold **...** (and tolerant fallback for mismatched **...* before newline)
    if (rawText.startsWith('**', i)) {
      const restAfter = rawText.slice(i + 2);
      const closeDouble = restAfter.indexOf('**');
      if (closeDouble > 0 && !/^\s/.test(restAfter)) {
        const inner = restAfter.slice(0, closeDouble);
        flushBuffer();
        tokens.push({ type: 'strong', children: parseInlineMarkdown(inner) });
        i += 2 + closeDouble + 2;
        continue;
      }
      // Tolerant fallback for "**Title*"
      const closeSingle = restAfter.search(/\*(?![*\w])/);
      if (closeSingle > 0 && !/^\s/.test(restAfter) && !restAfter.slice(0, closeSingle).includes('\n')) {
        const inner = restAfter.slice(0, closeSingle);
        flushBuffer();
        tokens.push({ type: 'strong', children: parseInlineMarkdown(inner) });
        i += 2 + closeSingle + 1;
        continue;
      }
      // Unclosed stray "**": skip raw symbol instead of leaking **
      i += 2;
      continue;
    }

    // 6. Bold __...__
    if (rawText.startsWith('__', i) && isBoundaryWordBoundary(rawText, i - 1)) {
      const closeIdx = rawText.indexOf('__', i + 2);
      if (closeIdx > i + 2 && !/^\s/.test(rawText.slice(i + 2))) {
        flushBuffer();
        tokens.push({
          type: 'strong',
          children: parseInlineMarkdown(rawText.slice(i + 2, closeIdx)),
        });
        i = closeIdx + 2;
        continue;
      }
    }

    // 7. Italic *...* OR imperfect unbalanced "*Title**" -> strong
    if (ch === '*') {
      const afterStar = rawText.slice(i + 1);
      if (afterStar.length > 0 && !/^\s/.test(afterStar)) {
        const nextNewline = afterStar.indexOf('\n');
        const searchWindow = nextNewline === -1 ? afterStar : afterStar.slice(0, nextNewline);
        const matchDouble = searchWindow.match(/^([^*]+?)\*\*/);
        const matchSingle = searchWindow.match(/^([^*]+?)\*(?!\*)/);

        if (matchSingle && (!matchDouble || matchSingle[0].length <= matchDouble[0].length)) {
          flushBuffer();
          tokens.push({ type: 'em', children: parseInlineMarkdown(matchSingle[1]) });
          i += 1 + matchSingle[0].length;
          continue;
        }
        if (matchDouble) {
          flushBuffer();
          tokens.push({ type: 'strong', children: parseInlineMarkdown(matchDouble[1]) });
          i += 1 + matchDouble[0].length;
          continue;
        }
      }
      buffer += ch;
      i += 1;
      continue;
    }

    // 8. Italic _..._ (only at word boundaries so snake_case is preserved)
    if (ch === '_' && isBoundaryWordBoundary(rawText, i - 1)) {
      const afterUnder = rawText.slice(i + 1);
      if (afterUnder.length > 0 && !/^\s/.test(afterUnder)) {
        const closeMatch = afterUnder.match(/^([^_\n]+?)_(?=$|[\s([{"'.,!?;:/\-])/);
        if (closeMatch) {
          flushBuffer();
          tokens.push({ type: 'em', children: parseInlineMarkdown(closeMatch[1]) });
          i += 1 + closeMatch[0].length;
          continue;
        }
      }
    }

    buffer += ch;
    i += 1;
  }

  flushBuffer();
  return tokens;
}

function splitTableRow(line) {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|') && !trimmed.endsWith('\\|')) trimmed = trimmed.slice(0, -1);

  const cells = [];
  let current = '';
  for (let i = 0; i < trimmed.length; i += 1) {
    if (trimmed[i] === '\\' && trimmed[i + 1] === '|') {
      current += '|';
      i += 1;
      continue;
    }
    if (trimmed[i] === '|') {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += trimmed[i];
  }
  cells.push(current.trim());
  return cells;
}

function isTableSeparatorLine(line) {
  if (!line || !line.includes('-')) return false;
  return /^\s*\|?\s*:?-{2,}:?(?:\s*\|\s*:?-{2,}:?)*\s*\|?\s*$/.test(line);
}

function parseHeadingLine(line) {
  // Match `# Heading` or `##Heading` while ignoring `#1` / `#123`
  const match = line.match(/^\s*(#{1,6})(?:\s+|(?=[A-Za-z]))(.+?)\s*#*$/);
  if (!match) return null;
  let text = match[2].trim();
  // Clean outer unbalanced heading asterisks like `## *Title**` or `## **Title`
  text = text.replace(/^\*{1,2}([^*\n]+?)\*{1,2}$/, '$1').trim();
  return {
    type: 'heading',
    level: match[1].length,
    children: parseInlineMarkdown(text),
  };
}

function isUnorderedListItem(line) {
  return /^\s*[-*•]\s+(.+)$/.test(line);
}

function isOrderedListItem(line) {
  return /^\s*\d+[.)]\s+(.+)$/.test(line);
}

function isHorizontalRule(line) {
  return /^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line);
}

/**
 * Parses assistant Markdown into block AST nodes.
 */
export function parseMarkdownBlocks(rawMarkdown) {
  if (typeof rawMarkdown !== 'string') return [];
  const normalized = rawMarkdown.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Skip blank lines
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // 1. Fenced code block (```lang or ~~~lang)
    const fenceMatch = line.match(/^\s*(```+|~~~+)\s*([a-zA-Z0-9_+-]*)\s*$/);
    if (fenceMatch) {
      const fenceChar = fenceMatch[1][0];
      const fenceLen = fenceMatch[1].length;
      const lang = fenceMatch[2] || '';
      const codeLines = [];
      i += 1;
      while (i < lines.length) {
        const closeMatch = lines[i].match(/^\s*(```+|~~~+)\s*$/);
        if (closeMatch && closeMatch[1][0] === fenceChar && closeMatch[1].length >= fenceLen) {
          i += 1;
          break;
        }
        codeLines.push(lines[i]);
        i += 1;
      }
      blocks.push({
        type: 'codeBlock',
        lang,
        code: codeLines.join('\n'),
      });
      continue;
    }

    // 2. Heading
    const heading = parseHeadingLine(line);
    if (heading) {
      blocks.push(heading);
      i += 1;
      continue;
    }

    // 3. Horizontal rule
    if (isHorizontalRule(line)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // 4. Table (header with | followed by separator row)
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const headers = splitTableRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        if (isTableSeparatorLine(lines[i])) {
          i += 1;
          continue;
        }
        const rawCells = splitTableRow(lines[i]);
        const normalizedCells = headers.map((_, idx) =>
          parseInlineMarkdown(rawCells[idx] ?? '')
        );
        rows.push(normalizedCells);
        i += 1;
      }
      blocks.push({
        type: 'table',
        headers: headers.map((cell) => parseInlineMarkdown(cell)),
        rows,
      });
      continue;
    }

    // 5. Blockquote
    if (/^\s*>\s?/.test(line)) {
      const quoteLines = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      blocks.push({
        type: 'blockquote',
        lines: quoteLines.map((q) => parseInlineMarkdown(q)),
      });
      continue;
    }

    // 6. Unordered list
    if (isUnorderedListItem(line)) {
      const items = [];
      while (i < lines.length && isUnorderedListItem(lines[i])) {
        const content = lines[i].replace(/^\s*[-*•]\s+/, '').trim();
        items.push(parseInlineMarkdown(content));
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // 7. Ordered list
    if (isOrderedListItem(line)) {
      const items = [];
      while (i < lines.length && isOrderedListItem(lines[i])) {
        const content = lines[i].replace(/^\s*\d+[.)]\s+/, '').trim();
        items.push(parseInlineMarkdown(content));
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // 8. Paragraph lines (stop cleanly at blank line or next block construct)
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*(```+|~~~+)/.test(lines[i]) &&
      !parseHeadingLine(lines[i]) &&
      !isHorizontalRule(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !isUnorderedListItem(lines[i]) &&
      !isOrderedListItem(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1]))
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }

    blocks.push({
      type: 'paragraph',
      lines: paraLines.map((pLine) => parseInlineMarkdown(pLine)),
    });
  }

  return blocks;
}
