// The search results as text, about as short as grep prints them: path, title or description, the line that fit.
import type { DocumentCard, TagCard } from 'tag-ontology';
import type { Result } from './search.ts';

// Note content on one line, without the control or format characters a terminal or prompt would act on.
export function oneLine(text: string | undefined, most = 160): string {
  const line = [...(text ?? '').replace(/[\p{C}\p{Z}]+/gu, ' ').trim()];
  return line.length <= most ? line.join('') : `${line.slice(0, most - 1).join('')}…`;
}

// The path as it is, so that it can be opened; as a JSON string when it holds control, format, direction, leading-space, or spoofing characters.
export const pathText = (path: string): string => /^(?:\s|not searched:)|[\p{C}\p{Zl}\p{Zp}]/u.test(path)
  ? JSON.stringify(path).replace(/[^\x20-\x7e]/g, char => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`)
  : path;

export const quote = (text: string): string => /^[A-Za-z0-9_@+=:,./-]+$/.test(text) ? text : `'${text.replaceAll("'", `'"'"'`)}'`;

function tagLine(card: TagCard): string {
  const near = (['broader', 'narrower', 'related'] as const).filter(name => card[name].length)
    .map(name => `${name}: ${card[name].map(item => item.tag).join(', ')}`);
  const aliases = card.aliases.length ? [`(${card.aliases.join(', ')})`] : [];
  return oneLine([card.tag, card.documents, ...aliases, near.join('; ')].join(' '), 300);
}

function documentLines(card: DocumentCard): string[] {
  const name = card.path.slice(card.path.lastIndexOf('/') + 1), stem = name.replace(/(?<=.)\.[^.]+$/, '');
  const title = oneLine(card.title);
  // What the note is about, then where it fit: a note can mention the words and be about something else.
  const about = oneLine(card.description || card.excerpt, 120), fit = oneLine(card.match, 120);
  const shown = [title === stem ? '' : title, about].filter(Boolean).join(' | ');
  const safeShown = /^(?:try|issue|not searched):/i.test(shown) ? `| ${shown}` : shown;
  return [
    pathText(card.path),
    ...safeShown ? [`  ${safeShown}`] : [],
    ...['', title, stem, about].includes(fit.replace(/^[# ]+/, '')) ? [] : [`  > ${fit}`],
  ];
}

export function lines({ sources, unavailable }: Result): string[] {
  const out: string[] = [];
  for (const { source, root, total, documents, tags, next = [], issues = [] } of sources) {
    out.push(`${source}: ${total} found, ${(documents ?? tags ?? []).length} shown, under ${pathText(root)}`);
    out.push(...documents?.flatMap(documentLines) ?? [], ...tags?.map(tagLine) ?? []);
    for (const { conditions, total: count, because } of next.slice(0, total ? 2 : 3)) {
      const rawValues = Object.values(conditions).flat().map(String);
      if (process.platform === 'win32' && rawValues.some(value => /[&|<>^%\r\n]/.test(value))) continue;
      const asked = Object.entries(conditions).flatMap(([key, value]) => [value].flat().map(one => quote(`--${key}=${one}`))).join(' ');
      if (!/\p{C}|\p{Zl}|\p{Zp}|(?! )\p{Zs}/u.test(asked) && [...asked].length <= 500) out.push(`  try: ${asked} (${count}: ${oneLine(because)})`);
    }
    out.push(...issues.slice(0, 3).map(issue => `  ${oneLine(`issue: ${issue.message}`, 300)}`));
    if (issues.length > 3) out.push(`  and ${issues.length - 3} more issues; --json lists them`);
  }
  return [...out, ...unavailable.map(reason => `not searched: ${oneLine(reason, 400)}`)];
}
