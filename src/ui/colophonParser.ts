export interface CreditEntry {
  name: string;
  role: string;
  license: string;
  url: string;
  note: string;
}

export interface CreditSection {
  heading: string;
  entries: CreditEntry[];
}

/**
 * Parses machine-readable CREDITS.md sections and pipe-delimited bullet entries
 * so the in-app Colophon panel always reflects CREDITS.md verbatim.
 */
export function parseCreditsMarkdown(markdown: string): CreditSection[] {
  const sections: CreditSection[] = [];
  let current: CreditSection | null = null;

  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.startsWith('## ')) {
      current = {
        heading: line.slice(3).trim(),
        entries: [],
      };
      sections.push(current);
      continue;
    }

    if (line.startsWith('- ') && current) {
      const parts = line
        .slice(2)
        .split('|')
        .map((p) => p.trim());
      const rawName = parts[0] ?? '';
      const name = rawName.replace(/^\*\*|\*\*$/g, '').trim();
      const role = parts[1] ?? '';
      const license = parts[2] ?? '';
      const rawUrl = parts[3] ?? '';
      const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : '';
      const note = parts[4] ?? '';
      current.entries.push({ name, role, license, url, note });
    }
  }

  return sections;
}
