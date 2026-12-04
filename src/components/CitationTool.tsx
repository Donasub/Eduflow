import { useState } from 'react';
import { Copy, Quote, Trash2 } from 'lucide-react';
import { Button, toast } from './ui';
import { cn } from '../lib/utils';

type Style = 'APA' | 'Harvard' | 'MLA' | 'IEEE' | 'Chicago';
const STYLES: Style[] = ['APA', 'Harvard', 'MLA', 'IEEE', 'Chicago'];

interface Fields {
  authors: string;
  year: string;
  title: string;
  source: string;
  volume: string;
  issue: string;
  pages: string;
  url: string;
}

/** Accepts "Okon, Amina", "Okon, A." or "Amina Okon". */
function parseAuthor(raw: string) {
  const s = raw.trim();
  if (!s) return null;
  let last: string;
  let first: string;
  if (s.includes(',')) [last, first] = s.split(',').map((x) => x.trim());
  else {
    const parts = s.split(/\s+/);
    last = parts.pop()!;
    first = parts.join(' ');
  }
  const initials = first
    .split(/[\s.]+/)
    .filter(Boolean)
    .map((p) => `${p[0].toUpperCase()}.`)
    .join(' ');
  return { last, initials };
}

function joinList(items: string[], and: string, serial = true) {
  if (items.length <= 1) return items.join('');
  if (items.length === 2) return `${items[0]}${serial && and === '&' ? ',' : ''} ${and} ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, ${and} ${items[items.length - 1]}`;
}

export function formatCitation(style: Style, f: Fields, n = 1): { html: string; text: string } {
  const authors = f.authors.split(/\n|;/).map(parseAuthor).filter(Boolean) as { last: string; initials: string }[];
  const year = f.year.trim() || 'n.d.';
  const title = f.title.trim().replace(/\.$/, '');
  const src = f.source.trim();
  const vol = f.volume.trim();
  const iss = f.issue.trim();
  const pages = f.pages.trim().replace(/\s*-\s*/, '–');
  const url = f.url.trim();
  const i = (t: string) => (t ? `<i>${t}</i>` : '');
  let html = '';

  if (style === 'APA') {
    const a = joinList(authors.map((x) => `${x.last}, ${x.initials}`), '&');
    html = `${a} (${year}). ${title}. ${src ? `${i(src)}${vol ? `, ${i(vol)}` : ''}${iss ? `(${iss})` : ''}${pages ? `, ${pages}` : ''}.` : ''}${url ? ` ${url}` : ''}`;
  } else if (style === 'Harvard') {
    const a = joinList(authors.map((x) => `${x.last}, ${x.initials}`), 'and', false);
    html = `${a} (${year}) '${title}', ${src ? `${i(src)}${vol ? `, ${vol}` : ''}${iss ? `(${iss})` : ''}${pages ? `, pp. ${pages}` : ''}.` : ''}${url ? ` Available at: ${url}.` : ''}`;
  } else if (style === 'MLA') {
    const a =
      authors.length === 0 ? '' : authors.length === 1 ? `${authors[0].last}, ${authors[0].initials}` : authors.length === 2 ? `${authors[0].last}, ${authors[0].initials}, and ${authors[1].initials} ${authors[1].last}` : `${authors[0].last}, ${authors[0].initials}, et al`;
    html = `${a}. "${title}." ${src ? `${i(src)}, ` : ''}${vol ? `vol. ${vol}, ` : ''}${iss ? `no. ${iss}, ` : ''}${year}${pages ? `, pp. ${pages}` : ''}.${url ? ` ${url}.` : ''}`;
  } else if (style === 'IEEE') {
    const a = joinList(authors.map((x) => `${x.initials} ${x.last}`), 'and', false);
    html = `[${n}] ${a}, "${title}," ${src ? `${i(src)}, ` : ''}${vol ? `vol. ${vol}, ` : ''}${iss ? `no. ${iss}, ` : ''}${pages ? `pp. ${pages}, ` : ''}${year}.${url ? ` [Online]. Available: ${url}` : ''}`;
  } else {
    const a = authors.length ? `${authors[0].last}, ${authors[0].initials}${authors.length > 1 ? `, ${joinList(authors.slice(1).map((x) => `${x.initials} ${x.last}`), 'and', false)}` : ''}` : '';
    html = `${a}. ${year}. "${title}." ${src ? `${i(src)}` : ''}${vol ? ` ${vol}` : ''}${iss ? ` (${iss})` : ''}${pages ? `: ${pages}` : ''}.${url ? ` ${url}.` : ''}`;
  }
  html = html.replace(/\s+/g, ' ').replace(/\.\./g, '.').trim();
  return { html, text: html.replace(/<\/?i>/g, '') };
}

const EMPTY: Fields = { authors: '', year: '', title: '', source: '', volume: '', issue: '', pages: '', url: '' };
const STORE = 'eduflow-references';

export function CitationTool() {
  const [style, setStyle] = useState<Style>('APA');
  const [f, setF] = useState<Fields>(EMPTY);
  const [saved, setSaved] = useState<{ html: string; text: string }[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(STORE) || '[]');
    } catch {
      return [];
    }
  });
  const set = (k: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const ready = f.authors.trim() && f.title.trim();
  const out = ready ? formatCitation(style, f, saved.length + 1) : null;
  const persist = (list: typeof saved) => {
    setSaved(list);
    localStorage.setItem(STORE, JSON.stringify(list));
  };
  const copy = async (text: string) => {
    await navigator.clipboard?.writeText(text);
    toast('Copied to clipboard');
  };

  return (
    <section className="card p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold"><Quote className="size-4 text-brand-700" /> Reference helper</h2>
      </div>
      <div className="no-scrollbar mt-3 flex gap-1 overflow-x-auto">
        {STYLES.map((s) => (
          <button key={s} onClick={() => setStyle(s)} className={cn('rounded-lg px-2.5 py-1 text-[13px] font-medium', style === s ? 'bg-ink text-white' : 'text-ink-soft hover:bg-paper-deep')}>
            {s}
          </button>
        ))}
      </div>
      <div className="mt-3 space-y-2">
        <textarea className="field min-h-[60px] text-sm" placeholder={'Authors, one per line\ne.g. Okon, Amina'} value={f.authors} onChange={set('authors')} />
        <input className="field text-sm" placeholder="Title of article or book" value={f.title} onChange={set('title')} />
        <div className="grid grid-cols-[1fr_88px] gap-2">
          <input className="field text-sm" placeholder="Journal, publisher or website" value={f.source} onChange={set('source')} />
          <input className="field text-sm" placeholder="Year" inputMode="numeric" value={f.year} onChange={set('year')} />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <input className="field text-sm" placeholder="Vol." value={f.volume} onChange={set('volume')} />
          <input className="field text-sm" placeholder="Issue" value={f.issue} onChange={set('issue')} />
          <input className="field text-sm" placeholder="Pages" value={f.pages} onChange={set('pages')} />
        </div>
        <input className="field text-sm" placeholder="URL or DOI (optional)" value={f.url} onChange={set('url')} />
      </div>
      {out && (
        <div className="mt-3 rounded-xl bg-paper p-3 font-serif text-[14px] leading-relaxed" dangerouslySetInnerHTML={{ __html: escapeExceptItalics(out.html) }} />
      )}
      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="secondary" disabled={!out} onClick={() => out && copy(out.text)}><Copy className="size-3.5" /> Copy</Button>
        <Button
          size="sm"
          disabled={!out}
          onClick={() => {
            if (!out) return;
            persist([...saved, out]);
            setF(EMPTY);
            toast('Added to your reference list');
          }}
        >
          Add to list
        </Button>
      </div>
      {saved.length > 0 && (
        <div className="mt-4 border-t border-line pt-3">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-medium">Your references ({saved.length})</p>
            <div className="flex gap-1">
              <Button size="sm" variant="ghost" onClick={() => copy(saved.map((s) => s.text).join('\n\n'))}>Copy all</Button>
              <Button size="sm" variant="ghost" onClick={() => persist([])} aria-label="Clear list"><Trash2 className="size-3.5" /></Button>
            </div>
          </div>
          <ol className="mt-2 max-h-48 space-y-2 overflow-y-auto font-serif text-[13px] leading-snug text-ink-soft">
            {saved.map((s, i) => (
              <li key={i} dangerouslySetInnerHTML={{ __html: escapeExceptItalics(s.html) }} />
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

/** Escape user text but keep the <i> tags the formatter added. */
function escapeExceptItalics(html: string) {
  return html
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/&lt;(\/?)i&gt;/g, '<$1i>');
}
