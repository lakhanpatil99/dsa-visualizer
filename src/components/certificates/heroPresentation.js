export function parseDifficultyCounts(line) {
  if (typeof line !== 'string' || !line.trim()) return null;
  const easyMatch = line.match(/Easy\s+(\d+)/i);
  const medMatch = line.match(/Medium\s+(\d+)/i);
  const hardMatch = line.match(/Hard\s+(\d+)/i);
  if (!easyMatch && !medMatch && !hardMatch) return null;
  const easy = easyMatch ? Number(easyMatch[1]) : 0;
  const medium = medMatch ? Number(medMatch[1]) : 0;
  const hard = hardMatch ? Number(hardMatch[1]) : 0;
  if (easy + medium + hard <= 0) return null;
  return { easy, medium, hard };
}

export function parseSplitItems(line) {
  if (typeof line !== 'string' || !line.trim()) return [];
  return line
    .split(/\s*·\s*/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function parseLanguageAcceptance(line) {
  if (typeof line !== 'string' || !line.trim()) return null;
  const accMatch = line.match(/ACCEPTANCE:\s*([0-9]+%)/i);
  const langMatch = line.match(/LANGUAGES:\s*([^·]+)/i);
  if (!accMatch && !langMatch) return null;
  return {
    acceptance: accMatch ? accMatch[1].trim() : null,
    languages: langMatch ? langMatch[1].trim() : null,
  };
}
