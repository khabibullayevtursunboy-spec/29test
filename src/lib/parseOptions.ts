/**
 * Normalize AI/backend imported test options into a clean string list.
 */
export function normalizeOptionStrings(raw: unknown): string[] {
  const items: string[] = [];

  const pushClean = (s: string) => {
    let t = s.trim();
    t = t.replace(/^\s*[A-Za-zА-Яа-яЁё]\s*[).:]\s*/i, '');
    t = t.replace(/^\s*\d+\s*[).:]\s*/, '');
    t = t.replace(/^\s*[-–—•●]\s+/u, '');
    t = t.trim();
    if (t.length > 0) items.push(t);
  };

  const splitByMarkers = (text: string): string[] => {
    const src = text.replace(/\r\n/g, '\n');
    const re = /(?:^|[\s\n])([A-Za-zА-Яа-яЁё]|\d{1,2})\s*[).:]/gi;
    const matches: Array<{ index: number; full: string }> = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(src)) !== null) {
      matches.push({ index: m.index, full: m[0] });
    }
    if (matches.length < 2) {
      const lines = src.split('\n');
      const hasBullets = lines.some((l) => /^\s*[-–—•●]\s+/u.test(l));
      if (hasBullets && lines.length >= 2) {
        return lines.map((l) => l.trim()).filter(Boolean);
      }
      return [src];
    }
    const parts: string[] = [];
    for (let i = 0; i < matches.length; i++) {
      const markerEnd = matches[i].index + matches[i].full.length;
      const end = i + 1 < matches.length ? matches[i + 1].index : src.length;
      const chunk = src.slice(markerEnd, end).trim();
      if (chunk) parts.push(chunk);
    }
    return parts.length >= 2 ? parts : [src];
  };

  const walk = (val: unknown) => {
    if (val == null) return;
    if (Array.isArray(val)) {
      for (const el of val) walk(el);
      return;
    }
    if (typeof val === 'object') {
      const o = val as Record<string, unknown>;
      if (typeof o.optionText === 'string') {
        walk(o.optionText);
        return;
      }
      if (typeof o.text === 'string') {
        walk(o.text);
        return;
      }
      return;
    }
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed) return;
      if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
        try {
          const parsed = JSON.parse(trimmed) as unknown;
          if (Array.isArray(parsed)) {
            walk(parsed);
            return;
          }
        } catch {
          /* ignore */
        }
      }
      const pieces = splitByMarkers(trimmed);
      for (const p of pieces) pushClean(p);
    }
  };

  walk(raw);

  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of items) {
    if (seen.has(s)) continue;
    seen.add(s);
    out.push(s);
  }
  return out;
}

export function normalizeImportedQuestionOptions(
  rawOptions: unknown,
  correctIndex: number | null | undefined
): Array<{ optionText: string; isCorrect: boolean }> {
  const texts = normalizeOptionStrings(rawOptions);
  return texts.map((optionText, i) => ({
    optionText,
    isCorrect: typeof correctIndex === 'number' && !Number.isNaN(correctIndex) ? i === correctIndex : false,
  }));
}
