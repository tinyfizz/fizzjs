import { extensionCatalog } from './workspaces.mjs';
import { locales } from './site-locales.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const catalog = extensionCatalog(ROOT);
const OUT = path.join(ROOT, 'dist', 'site');
const DOMAIN = 'fizzjs.tinyfizz.com';
const SITE_URL = `https://${DOMAIN}`;
const TINYFIZZ_URL = 'https://tinyfizz.com';
const GITHUB_URL = 'https://github.com/tinyfizz/fizzjs';

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

const DOC_PAGES = [
  { slug: 'index', group: 'start' },
  { slug: 'comparison', group: 'start' },
  { slug: 'getting-started', group: 'start' },
  { slug: 'ai-skills', group: 'start' },
  { slug: 'architecture', group: 'core' },
  { slug: 'api-design', group: 'core' },
  { slug: 'extensions', group: 'extensionsGroup' },
  { slug: 'character-animation', group: 'extensionsGroup' },
  { slug: 'platform-compatibility', group: 'shipping' },
];

const DOC_GROUPS = ['start', 'core', 'extensionsGroup', 'shipping'];
const languages = Object.keys(locales);

function alternatesFor(slug) {
  const links = languages.map((lang) => ({ hreflang: lang, href: `${SITE_URL}/${lang}/${slug}.html` }));
  links.push({ hreflang: 'x-default', href: slug === 'home' ? `${SITE_URL}/` : links[0].href });
  return links;
}

function slugifyHeading(raw) {
  return raw
    .toLowerCase()
    .replace(/[`*_~]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');
}

function extractToc(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const items = [];
  let inFence = false;
  for (const line of lines) {
    if (/^```/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = line.match(/^(#{2,3})\s+(.*)$/);
    if (!m) continue;
    const level = m[1].length;
    const raw = m[2].trim();
    const label = raw
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[`*_~]/g, '')
      .trim();
    items.push({ level, id: slugifyHeading(raw), label });
  }
  return items;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderInline(text, tokens = []) {
  const stash = (html) => {
    const id = `\u0000${tokens.length}\u0000`;
    tokens.push(html);
    return id;
  };

  let out = text.replace(/`([^`]+)`/g, (_, code) => stash(`<code>${escapeHtml(code)}</code>`));
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
    let url = href.trim();
    if (url.startsWith(`${SITE_URL}/character-slots/`)) url = '..' + url.slice(SITE_URL.length);
    if (url.startsWith('../../skills/')) url = url.slice(3);
    if (!/^https?:/.test(url) && url.endsWith('.md')) {
      url = url.replace(/\.md$/, '.html');
    } else if (!/^https?:/.test(url) && url.includes('.md#')) {
      url = url.replace(/\.md#/, '.html#');
    }
    const isExternal = /^https?:\/\//.test(url);
    const attrs = isExternal ? ' target="_blank" rel="noopener"' : '';
    return stash(`<a href="${escapeHtml(url)}"${attrs}>${renderInline(label, tokens)}</a>`);
  });

  out = escapeHtml(out);
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>');

  return out.replace(/\u0000(\d+)\u0000/g, (_, idx) => tokens[Number(idx)]);
}

function renderMarkdown(md, t) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const html = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (/^```/.test(line)) {
      const lang = line.slice(3).trim();
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) {
        buf.push(lines[i]);
        i++;
      }
      i++;
      if (lang.toLowerCase() === 'mermaid') {
        html.push(
          `<div class="mermaid-card" data-mermaid-card>` +
          `<div class="mermaid-toolbar">` +
          `<span class="mermaid-zoom-readout" data-mermaid-readout>100%</span>` +
          `<div class="mermaid-actions">` +
          `<button type="button" class="mermaid-btn" data-mermaid-action="out" title="${t.zoomOut}" aria-label="${t.zoomOut}">−</button>` +
          `<button type="button" class="mermaid-btn" data-mermaid-action="100" title="100%">100%</button>` +
          `<button type="button" class="mermaid-btn" data-mermaid-action="in" title="${t.zoomIn}" aria-label="${t.zoomIn}">+</button>` +
          `<button type="button" class="mermaid-btn" data-mermaid-action="fit" title="${t.fit}" data-i18n-fit></button>` +
          `<button type="button" class="mermaid-btn mermaid-btn-accent" data-mermaid-action="fullscreen" title="${t.enterFs}" data-i18n-fs></button>` +
          `</div>` +
          `</div>` +
          `<div class="mermaid-stage" data-mermaid-stage>` +
          `<div class="mermaid-viewport" data-mermaid-viewport>` +
          `<div class="mermaid">${escapeHtml(buf.join('\n'))}</div>` +
          `</div>` +
          `</div>` +
          `</div>`
        );
      } else {
        const cls = lang ? ` class="language-${escapeHtml(lang)}"` : '';
        html.push(`<pre><code${cls}>${escapeHtml(buf.join('\n'))}</code></pre>`);
      }
      continue;
    }

    // Suppress generated section markers in the published guide.
    if (!line.trim() || /^<!-- \/?fizzjs:(budgets|entries) -->$/.test(line)) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      html.push('<hr />');
      i++;
      continue;
    }

    // Heading
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const raw = heading[2].trim();
      const id = slugifyHeading(raw);
      html.push(`<h${level} id="${escapeHtml(id)}">${renderInline(raw)}</h${level}>`);
      i++;
      continue;
    }

    // Blockquote
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        buf.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      html.push(`<blockquote>${renderMarkdown(buf.join('\n'), t)}</blockquote>`);
      continue;
    }

    // Table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[i + 1])
    ) {
      const splitRow = (row) =>
        row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim());

      const headers = splitRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        rows.push(splitRow(lines[i]));
        i++;
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${renderInline(h)}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map((r) => `<tr>${r.map((c) => `<td>${renderInline(c)}</td>`).join('')}</tr>`)
        .join('')}</tbody>`;
      html.push(`<div class="table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    // Unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*+]\s+/, ''));
        i++;
      }
      html.push(`<ul>${items.map((item) => `<li>${renderInline(item)}</li>`).join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        let itemText = lines[i].replace(/^\s*\d+\.\s+/, '');
        i++;
        while (
          i < lines.length &&
          /^\s{2,}\S/.test(lines[i]) &&
          !/^\s*\d+\.\s+/.test(lines[i]) &&
          !/^\s*[-*+]\s+/.test(lines[i])
        ) {
          itemText += ` ${lines[i].trim()}`;
          i++;
        }
        items.push(itemText);
      }
      html.push(`<ol>${items.map((item) => `<li>${renderInline(item)}</li>`).join('')}</ol>`);
      continue;
    }

    // Paragraph
    const p = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^```/.test(lines[i]) &&
      !/^#{1,6}\s+/.test(lines[i]) &&
      !/^>\s?/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      p.push(lines[i].trim());
      i++;
    }
    html.push(`<p>${renderInline(p.join(' '))}</p>`);
  }

  return html.join('\n');
}

const SHARED_CSS = `
:root {
  --bg: #0f1221;
  --surface: #171b31;
  --surface-2: #1f2440;
  --border: rgba(255, 255, 255, 0.1);
  --text: #eef1ff;
  --muted: #a6b0d0;
  --accent: #ff7b54;
  --accent-2: #ffd166;
  --link: #7dc4ff;
  --code-bg: #0b0d18;
  --radius: 14px;
  --max-w: 1160px;
}

* { box-sizing: border-box; }

html { scroll-behavior: smooth; }

body {
  margin: 0;
  background: radial-gradient(circle at 80% -10%, rgba(255, 123, 84, 0.16), transparent 42%),
              radial-gradient(circle at 10% 10%, rgba(125, 196, 255, 0.12), transparent 36%),
              var(--bg);
  color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  line-height: 1.65;
  -webkit-font-smoothing: antialiased;
}

a { color: var(--link); text-decoration: none; }
a:hover { text-decoration: underline; }

.container {
  max-width: var(--max-w);
  margin: 0 auto;
  padding: 0 20px;
}

.site-header {
  position: sticky;
  top: 0;
  z-index: 20;
  backdrop-filter: blur(12px);
  background: rgba(15, 18, 33, 0.82);
  border-bottom: 1px solid var(--border);
}

.header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 64px;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--text);
  font-weight: 700;
  letter-spacing: -0.02em;
}
.brand:hover { text-decoration: none; }
.brand img { height: 28px; width: auto; display: block; }
.badge {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(255, 123, 84, 0.18);
  color: #ffb299;
  border: 1px solid rgba(255, 123, 84, 0.35);
}

.nav {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 14px;
}
.nav a { color: var(--muted); font-weight: 500; }
.nav a:hover, .nav a.active { color: var(--text); text-decoration: none; }
.nav .nav-tinyfizz {
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  color: var(--accent-2);
}
.nav .nav-tinyfizz:hover {
  border-color: rgba(255, 209, 102, 0.5);
  color: #fff;
}

/* Landing */
.hero {
  padding: 72px 0 48px;
  text-align: center;
}
.hero-logo {
  width: 210px;
  max-width: 72%;
  height: auto;
  margin-bottom: 18px;
}
.hero h1 {
  font-size: clamp(2rem, 5vw, 3.2rem);
  line-height: 1.15;
  margin: 0 auto 16px;
  max-width: 780px;
  letter-spacing: -0.03em;
}
.hero p.lead {
  font-size: clamp(1rem, 2.2vw, 1.2rem);
  color: var(--muted);
  max-width: 680px;
  margin: 0 auto 28px;
}
.cta-row {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 12px;
}
.btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 11px 20px;
  border-radius: 10px;
  font-weight: 600;
  font-size: 15px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  transition: transform 0.12s ease, border-color 0.12s ease;
}
.btn:hover { text-decoration: none; transform: translateY(-1px); border-color: rgba(255, 255, 255, 0.25); }
.btn-primary {
  background: linear-gradient(135deg, #ff7b54, #ff9f45);
  border-color: transparent;
  color: #120d0a;
}
.btn-primary:hover { border-color: transparent; filter: brightness(1.05); }

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 16px;
  margin: 40px 0;
}
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 22px;
}
.card h3 {
  overflow-wrap: anywhere;
  margin: 0 0 8px;
  font-size: 17px;
  color: var(--text);
}
.card p {
  margin: 0;
  font-size: 14px;
  color: var(--muted);
}

.snippet-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 24px;
  margin: 32px 0;
}
.snippet-card h2 { margin: 0 0 12px; font-size: 20px; }

.tinyfizz-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  background: linear-gradient(135deg, rgba(255, 123, 84, 0.14), rgba(255, 209, 102, 0.1));
  border: 1px solid rgba(255, 209, 102, 0.28);
  border-radius: var(--radius);
  padding: 24px 28px;
  margin: 40px 0 64px;
}
.tinyfizz-banner h2 { margin: 0 0 6px; font-size: 20px; }
.tinyfizz-banner p { margin: 0; color: var(--muted); font-size: 14.5px; }

/* Role paths & comparison preview on landing */
.role-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
  gap: 18px;
  margin: 20px 0 36px;
}
.role-card {
  background: linear-gradient(160deg, rgba(31, 36, 64, 0.9), rgba(23, 27, 49, 0.95));
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.role-card.is-beginner { border-color: rgba(255, 123, 84, 0.35); }
.role-card.is-pro { border-color: rgba(125, 196, 255, 0.35); }
.role-tag {
  display: inline-block;
  align-self: flex-start;
  font-size: 12px;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 999px;
}
.role-card.is-beginner .role-tag { background: rgba(255, 123, 84, 0.16); color: #ffb299; }
.role-card.is-pro .role-tag { background: rgba(125, 196, 255, 0.15); color: #9cd2ff; }
.role-card h3 { margin: 0; font-size: 19px; color: var(--text); }
.role-card p { margin: 0; font-size: 14px; color: var(--muted); }
.role-steps {
  margin: 4px 0 8px;
  padding-left: 18px;
  color: #d5dcf7;
  font-size: 14px;
}
.role-steps li { margin-bottom: 4px; }
.role-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: auto; }

.compare-section {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 24px;
  margin: 32px 0;
}
.compare-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
}
.compare-head h2 { margin: 0; font-size: 20px; }
.compare-head a { font-size: 14px; font-weight: 600; }
.compare-section tr.is-fizz td {
  background: rgba(255, 123, 84, 0.1);
  color: #fff;
}

/* Docs layout */
.docs-layout {
  display: grid;
  grid-template-columns: 230px minmax(0, 1fr) 200px;
  gap: 24px;
  padding: 28px 0 64px;
  align-items: start;
}
.docs-layout.no-toc {
  grid-template-columns: 230px minmax(0, 1fr);
}
.sidebar {
  position: sticky;
  top: 84px;
  align-self: start;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
}
.sidebar-group { margin-bottom: 14px; }
.sidebar-group:last-of-type { margin-bottom: 0; }
.sidebar-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--muted);
  margin: 0 0 6px 10px;
}
.sidebar a {
  display: block;
  padding: 7px 10px;
  border-radius: 8px;
  color: #c7d0ee;
  font-size: 13.5px;
  margin-bottom: 2px;
}
.sidebar a:hover { background: var(--surface-2); color: var(--text); text-decoration: none; }
.sidebar a.active { background: rgba(255, 123, 84, 0.16); color: #ffb299; font-weight: 600; }

.doc-toc {
  position: sticky;
  top: 84px;
  align-self: start;
  padding: 14px 14px 14px 16px;
  border-left: 1px solid var(--border);
}
.doc-toc-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--muted);
  margin: 0 0 8px;
}
.doc-toc a {
  display: block;
  font-size: 12.5px;
  line-height: 1.4;
  color: var(--muted);
  padding: 4px 0;
}
.doc-toc a:hover { color: var(--text); text-decoration: none; }
.doc-toc a.toc-h3 { padding-left: 12px; font-size: 12px; }

.doc-pagination {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin-top: 32px;
  padding-top: 22px;
  border-top: 1px solid var(--border);
}
.page-nav-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 16px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.02);
  transition: border-color 0.12s ease, background 0.12s ease;
}
.page-nav-card:hover {
  text-decoration: none;
  border-color: rgba(125, 196, 255, 0.45);
  background: var(--surface-2);
}
.page-nav-card.is-next { text-align: right; grid-column: 2; }
.page-nav-label { font-size: 11.5px; color: var(--muted); }
.page-nav-title { font-size: 14.5px; font-weight: 600; color: var(--text); }

.doc-content {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 32px 36px;
  min-width: 0;
}
.doc-content h1 { margin-top: 0; font-size: 2rem; line-height: 1.2; }
.doc-content h2 { margin-top: 2em; padding-top: 0.8em; border-top: 1px solid var(--border); font-size: 1.4rem; }
.doc-content h3 { margin-top: 1.5em; font-size: 1.12rem; }
.doc-content p, .doc-content li { color: #dde3fb; }
.doc-content blockquote {
  margin: 18px 0;
  padding: 12px 18px;
  border-left: 3px solid var(--accent);
  background: rgba(255, 123, 84, 0.08);
  border-radius: 0 10px 10px 0;
}
.doc-content blockquote p { margin: 0; color: var(--text); }
.doc-content hr { border: none; border-top: 1px solid var(--border); margin: 28px 0; }

code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.9em;
  background: var(--code-bg);
  padding: 2px 6px;
  border-radius: 6px;
  color: #ffd9a0;
}
pre {
  background: var(--code-bg);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 16px;
  overflow-x: auto;
  margin: 16px 0;
}
pre code {
  background: none;
  padding: 0;
  color: #e6ecff;
  font-size: 13.5px;
  line-height: 1.55;
}

.table-wrap { overflow-x: auto; margin: 16px 0; }
.mermaid-card {
  background: var(--code-bg);
  border: 1px solid var(--border);
  border-radius: 12px;
  margin: 18px 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.mermaid-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 12px;
  background: rgba(23, 27, 49, 0.92);
  border-bottom: 1px solid var(--border);
  user-select: none;
}
.mermaid-zoom-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  color: var(--muted);
  padding: 2px 8px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.05);
}
.mermaid-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.mermaid-btn {
  appearance: none;
  border: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--text);
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1;
  padding: 6px 10px;
  border-radius: 7px;
  cursor: pointer;
  transition: background 0.12s ease, border-color 0.12s ease, transform 0.08s ease;
}
.mermaid-btn:hover {
  background: #283057;
  border-color: rgba(125, 196, 255, 0.45);
}
.mermaid-btn:active {
  transform: scale(0.96);
}
.mermaid-btn-accent {
  background: rgba(255, 123, 84, 0.16);
  border-color: rgba(255, 123, 84, 0.4);
  color: #ffb299;
}
.mermaid-btn-accent:hover {
  background: rgba(255, 123, 84, 0.28);
  border-color: rgba(255, 123, 84, 0.65);
  color: #fff;
}
.mermaid-stage {
  position: relative;
  width: 100%;
  height: 460px;
  overflow: hidden;
  cursor: grab;
  touch-action: none;
  background: radial-gradient(circle at 50% 0%, rgba(125, 196, 255, 0.06), transparent 65%), var(--code-bg);
}
.mermaid-stage.is-dragging {
  cursor: grabbing;
}
.mermaid-viewport {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: 0 0;
  will-change: transform;
}
.mermaid {
  margin: 0;
  padding: 0;
  display: inline-block;
}
.mermaid svg {
  display: block;
  max-width: none !important;
}
.mermaid-card.is-fullscreen {
  position: fixed;
  inset: 0;
  z-index: 9999;
  margin: 0;
  border-radius: 0;
  border: none;
  width: 100vw;
  height: 100vh;
}
.mermaid-card.is-fullscreen .mermaid-stage {
  flex: 1 1 auto;
  height: auto !important;
}
body.mermaid-fs-open {
  overflow: hidden;
}
table { width: 100%; border-collapse: collapse; font-size: 14px; }
th, td {
  text-align: left;
  padding: 10px 12px;
  border: 1px solid var(--border);
}
th { background: var(--surface-2); color: var(--text); font-weight: 600; }
td { color: #d5dcf7; }

.site-footer {
  border-top: 1px solid var(--border);
  padding: 28px 0 40px;
  color: var(--muted);
  font-size: 14px;
}
.footer-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

@media (max-width: 1080px) {
  .docs-layout { grid-template-columns: 220px minmax(0, 1fr); }
  .doc-toc { display: none; }
}
@media (max-width: 820px) {
  .docs-layout, .docs-layout.no-toc { grid-template-columns: 1fr; }
  .sidebar { position: static; }
  .doc-content { padding: 22px 18px; }
  .header-inner { padding: 10px 0; }
  .doc-pagination { grid-template-columns: 1fr; }
  .page-nav-card.is-next { grid-column: 1; text-align: left; }
}

.nav select {
  color: var(--text);
  background: #14172b;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 6px;
  font: inherit;
}
@media (max-width: 740px) {
  .header-inner { flex-wrap: wrap; gap: 8px; }
  .nav { gap: 8px 12px; }
}
`;

function renderHeader({ base, lang, currentSlug }) {
  const t = locales[lang];
  const primaryLinks = ['getting-started', 'comparison', 'index'].map((slug, i) => {
    const active = slug === currentSlug || (slug === 'index' && !['home', 'getting-started', 'comparison'].includes(currentSlug));
    return `<a href="${base}${lang}/${slug}.html"${active ? ' class="active"' : ''}>${[t.start, t.compare, t.docs][i]}</a>`;
  }).join(' ');
  const switchControl = `<select aria-label="${t.language}" onchange="try { localStorage.setItem('fizzjs_locale', this.value); } catch {} location.href = '${base}' + this.value + '/${currentSlug}.html'">
    ${languages.map((code) => `<option lang="${code}" value="${code}"${code === lang ? ' selected' : ''}>${locales[code].name}</option>`).join('')}
  </select>`;
  return `<header class="site-header">
  <div class="container header-inner">
    <a href="${base}${lang}/home.html" class="brand">
      <img src="${base}assets/fizzjs-logo.svg" alt="FizzJS" />
      <span class="badge">v${escapeHtml(pkg.version)}</span>
    </a>
    <nav class="nav">
      ${primaryLinks}
      <a href="${base}demo/?lang=${lang}" target="_blank" rel="noopener">${t.demo}</a>
      <a href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub</a>
      ${switchControl}
      <a href="${TINYFIZZ_URL}" target="_blank" rel="noopener" class="nav-tinyfizz">TinyFizz ↗</a>
    </nav>
  </div>
</header>`;
}

function renderFooter(t, base, lang) {
  return `<footer class="site-footer">
  <div class="container footer-inner">
    <span>Apache-2.0 © ${new Date().getFullYear()} <a href="${TINYFIZZ_URL}" target="_blank" rel="noopener">TinyFizz</a> · FizzJS</span>
    <span>
      <a href="${TINYFIZZ_URL}" target="_blank" rel="noopener">TinyFizz Arcade</a> ·
      <a href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub</a> ·
      <a href="${base}demo/?lang=${lang}" target="_blank" rel="noopener">${t.demo}</a>
    </span>
  </div>
</footer>`;
}

function wrapPage({
  title,
  description,
  canonical,
  body,
  base = '',
  lang = 'en',
  detectLocale = false,
  currentSlug = '',
  alternates = [],
}) {
  const t = locales[lang];
  const localeBootScript = detectLocale
    ? `<script>
    (() => {
      const codes = ${JSON.stringify(languages)};
      function match(value) {
        const prefix = String(value || '').toLowerCase().split('-')[0];
        return codes.find(code => code.toLowerCase().split('-')[0] === prefix);
      }
      const query = match(new URLSearchParams(location.search).get('lang'));
      let saved;
      try {
        if (query) localStorage.setItem('fizzjs_locale', query);
        saved = match(localStorage.getItem('fizzjs_locale'));
      } catch {}
      const preferred = Array.from(navigator.languages || [navigator.language]).map(match).find(Boolean);
      const code = query || saved || preferred || 'en';
      location.replace(code + '/home.html' + location.search + location.hash);
    })();
  </script>`
    : '';

  const altLinks = alternates
    .map((a) => `\n  <link rel="alternate" hreflang="${escapeHtml(a.hreflang)}" href="${escapeHtml(a.href)}" />`)
    .join('');

  const mermaidScript = body.includes('class="mermaid"')
    ? `\n<script type="module">
  import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';
  const LABELS = ${JSON.stringify({ fit: t.fit, enterFs: '⛶ ' + t.enterFs, exitFs: '✕ ' + t.exitFs })};

  mermaid.initialize({
    startOnLoad: false,
    theme: 'dark',
    fontSize: 15,
    themeVariables: {
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif',
      primaryColor: '#1f2440',
      primaryTextColor: '#eef1ff',
      primaryBorderColor: '#7dc4ff',
      lineColor: '#7dc4ff',
      secondaryColor: '#171b31',
      tertiaryColor: '#14182b',
      clusterBkg: '#14192e',
      clusterBorder: '#3b4a7a',
      edgeLabelBackground: '#14192e',
    },
  });

  function setupCard(card) {
    const stage = card.querySelector('[data-mermaid-stage]');
    const viewport = card.querySelector('[data-mermaid-viewport]');
    const readout = card.querySelector('[data-mermaid-readout]');
    const fitBtn = card.querySelector('[data-i18n-fit]');
    const fsBtn = card.querySelector('[data-i18n-fs]');
    const svg = viewport && viewport.querySelector('svg');
    if (!stage || !viewport || !svg) return;

    if (fitBtn) fitBtn.textContent = LABELS.fit;
    if (fsBtn) fsBtn.textContent = LABELS.enterFs;

    const vb = svg.viewBox && svg.viewBox.baseVal;
    const rect = svg.getBoundingClientRect();
    const natW = Math.max(1, (vb && vb.width) || rect.width || 800);
    const natH = Math.max(1, (vb && vb.height) || rect.height || 500);
    svg.setAttribute('width', String(natW));
    svg.setAttribute('height', String(natH));
    svg.style.width = natW + 'px';
    svg.style.height = natH + 'px';

    const MIN_SCALE = 0.25;
    const MAX_SCALE = 4.0;
    let scale = 1;
    let tx = 0;
    let ty = 0;

    function clampScale(s) {
      return Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));
    }

    function apply() {
      viewport.style.transform = 'translate(' + tx + 'px, ' + ty + 'px) scale(' + scale + ')';
      if (readout) readout.textContent = Math.round(scale * 100) + '%';
    }

    function centerAt(nextScale) {
      const sw = stage.clientWidth || 720;
      const sh = stage.clientHeight || 460;
      scale = clampScale(nextScale);
      tx = (sw - natW * scale) * 0.5;
      ty = (sh - natH * scale) * 0.5;
      apply();
    }

    function fitView() {
      const pad = 28;
      const sw = Math.max(120, (stage.clientWidth || 720) - pad * 2);
      const sh = Math.max(120, (stage.clientHeight || 460) - pad * 2);
      const fitScale = Math.min(sw / natW, sh / natH, 1.25);
      centerAt(fitScale);
    }

    function zoomAround(nextScale, cx, cy) {
      const clamped = clampScale(nextScale);
      const ratio = clamped / scale;
      tx = cx - (cx - tx) * ratio;
      ty = cy - (cy - ty) * ratio;
      scale = clamped;
      apply();
    }

    function setFullscreen(on) {
      card.classList.toggle('is-fullscreen', on);
      document.body.classList.toggle('mermaid-fs-open', on);
      if (fsBtn) fsBtn.textContent = on ? LABELS.exitFs : LABELS.enterFs;
      requestAnimationFrame(() => fitView());
    }

    // Set sensible initial inline stage height based on diagram aspect ratio
    const initW = stage.clientWidth || 720;
    const idealH = Math.round(Math.min(560, Math.max(320, (natH / natW) * initW + 48)));
    stage.style.height = idealH + 'px';
    fitView();

    card.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mermaid-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-mermaid-action');
      const cx = stage.clientWidth * 0.5;
      const cy = stage.clientHeight * 0.5;
      if (action === 'in') zoomAround(scale * 1.25, cx, cy);
      else if (action === 'out') zoomAround(scale / 1.25, cx, cy);
      else if (action === '100') centerAt(1);
      else if (action === 'fit') fitView();
      else if (action === 'fullscreen') setFullscreen(!card.classList.contains('is-fullscreen'));
    });

    // Wheel zoom (direct in fullscreen, Ctrl/Cmd + wheel inline to avoid hijacking page scroll)
    stage.addEventListener('wheel', (e) => {
      const isFs = card.classList.contains('is-fullscreen');
      if (!isFs && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const sRect = stage.getBoundingClientRect();
      const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      zoomAround(scale * factor, e.clientX - sRect.left, e.clientY - sRect.top);
    }, { passive: false });

    // Double-click toggles between 100% and Fit
    stage.addEventListener('dblclick', () => {
      if (Math.abs(scale - 1) < 0.05) fitView();
      else centerAt(1);
    });

    // Drag to pan (mouse & touch via Pointer Events)
    let dragging = false;
    let pointerId = -1;
    let lastX = 0;
    let lastY = 0;

    stage.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      dragging = true;
      pointerId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      stage.classList.add('is-dragging');
      if (stage.setPointerCapture) stage.setPointerCapture(pointerId);
    });

    stage.addEventListener('pointermove', (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      tx += e.clientX - lastX;
      ty += e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      apply();
    });

    const endDrag = (e) => {
      if (!dragging || (e && e.pointerId !== pointerId)) return;
      dragging = false;
      pointerId = -1;
      stage.classList.remove('is-dragging');
    };
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && card.classList.contains('is-fullscreen')) {
        setFullscreen(false);
      }
    });

    window.addEventListener('resize', () => {
      if (card.classList.contains('is-fullscreen')) fitView();
    });
  }

  await mermaid.run({ querySelector: '.mermaid' });
  document.querySelectorAll('[data-mermaid-card]').forEach(setupCard);
</script>`
    : '';

  return `<!doctype html>
<html lang="${lang}" data-lang="${lang}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />${localeBootScript}
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <link rel="alternate" type="text/plain" title="llms.txt" href="${base}llms.txt" />
  <link rel="canonical" href="${escapeHtml(canonical)}" />${altLinks}
  <link rel="icon" type="image/svg+xml" href="${base}assets/fizzjs-icon.svg" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${escapeHtml(canonical)}" />
  <style>${SHARED_CSS}</style>
</head>
<body>
${renderHeader({ base, lang, currentSlug })}
${body}
${renderFooter(t, base, lang)}${mermaidScript}
</body>
</html>`;
}

function buildLanding(lang, root = false) {
  const t = locales[lang];
  const base = root ? '' : '../';
  const link = (slug, label = t[slug]) => `<a href="${base}${lang}/${slug}.html">${label}</a>`;
  const cards = [
    ['SafeBox2D', t.layout], ['fizzjs/juice', t.feedback],
    ['fizzjs/ui · grid · fsm · physics · dnd', t.toolkits], ['fizzjs/geometry', t.geometry],
    ['fizzjs/host/headless', t.tests], ['HostAdapter', t.host],
  ];
  const extCards = [
    ['@tinyfizz/fizzjs-motion', t.extMotion, 'extensions.html'],
    ['@tinyfizz/fizzjs-effects', t.extEffects, 'extensions.html'],
    ['@tinyfizz/fizzjs-rig', t.extRig, 'character-animation.html'],
    ['@tinyfizz/fizzjs-vector', t.extVector, 'extensions.html'],
    ['@tinyfizz/fizzjs-host-minigame', t.extMinigame, 'extensions.html'],
  ];
  const engines = [
    ['FizzJS', 'core + 2d + juice + web ≤ 28 KiB min+gzip', 'Canvas 2D', '✅ Zero-DOM', t.casual],
    ['KAPLAY', '~60–80 KB min+gzip', 'WebGL', '❌ DOM + WebGL', t.proto],
    ['Kontra.js', '~5–10 KB min+gzip', 'Canvas 2D', '❌ DOM', t.micro],
    ['LeaferJS', '~70 KB+ min+gzip', 'Canvas 2D', '⚠️ clip', t.editor],
    ['LittleJS', '~26–29 KB (2D) / ~165 KB+ (full) min+gzip', 'WebGL2 + C2D + 3D', '❌ DOM', t.full],
  ];
  const body = `<main class="container">
  <section class="hero">
    <img src="${base}assets/fizzjs-logo.svg" alt="FizzJS" class="hero-logo" />
    <h1>${t.hero}</h1>
    <p class="lead">${t.lead}</p>
    <div class="cta-row">
      <a class="btn btn-primary" href="${base}${lang}/getting-started.html">${t.start}</a>
      <a class="btn" href="${base}${lang}/character-animation.html">${t['character-animation']}</a>
      <a class="btn" href="${base}demo/?lang=${lang}">${t.demo} ↗</a>
      <a class="btn" href="${GITHUB_URL}">GitHub</a>
    </div>
  </section>
  <section class="grid">
    ${cards.map(([title, text]) => `<article class="card"><h3>${title}</h3><p>${text}</p></article>`).join('')}
  </section>
  <section class="compare-section">
    <div class="compare-head"><h2>${t.extensionsHeading}</h2>${link('extensions', t.extensionsLink + ' →')}</div>
    <div class="grid" style="margin:12px 0 0;">
      ${extCards.map(([title, text, href]) => `<a class="card" href="${base}${lang}/${href}" style="display:block;color:inherit;"><h3>${title}</h3><p>${text}</p></a>`).join('')}
    </div>
  </section>
  <section class="role-grid">
    <article class="role-card is-beginner">
      <h3>${t.creator}</h3>
      <ol class="role-steps">
        <li>${link('comparison')}</li>
        <li>${link('getting-started')}</li>
        <li>${link('ai-skills')}</li>
      </ol>
    </article>
    <article class="role-card is-pro">
      <h3>${t.pro}</h3>
      <ol class="role-steps">
        ${DOC_PAGES.slice(4).map(({ slug }) => `<li>${link(slug)}</li>`).join('')}
      </ol>
    </article>
  </section>
  <section class="compare-section">
    <div class="compare-head"><h2>${t.comparison}</h2>${link('comparison', t.compare + ' →')}</div>
    <div class="table-wrap"><table>
      <thead><tr><th>${t.engine}</th><th>${t.size}</th><th>${t.renderer}</th><th>Zero-DOM</th><th>${t.use}</th></tr></thead>
      <tbody>${engines.map((row) => `<tr${row[0] === 'FizzJS' ? ' class="is-fizz"' : ''}>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>
  </section>
  <section class="snippet-card">
    <h2>${t.preview}</h2>
    <pre><code class="language-js">import { createApp } from 'fizzjs/core';
import { Scene2D, Button2D } from 'fizzjs/2d';
import { createJuice } from 'fizzjs/juice';
import { createWebHost } from 'fizzjs/host/web';

const canvas = document.querySelector('canvas');
const app = createApp({ host: createWebHost({ canvas }) });
const scene = new Scene2D({ background: '#14172b' });
const button = new Button2D({ x: 260, y: 700, width: 200, height: 100, text: '+100' });
const juice = createJuice(scene);
button.onTap((pt) => {
  juice.pop(button);
  juice.burst(pt);
  juice.floatText(pt, '+100');
});
scene.add(button);
app.mount(scene);
app.start();</code></pre>
  </section>
  <section class="tinyfizz-banner">
    <div><h2>TinyFizz Arcade</h2><p>${t.arcade}</p></div>
    <a class="btn btn-primary" href="${TINYFIZZ_URL}">${t.play} →</a>
  </section>
</main>`;
  const file = root ? 'index.html' : `${lang}/home.html`;
  const html = wrapPage({
    title: `FizzJS — ${t.hero} | TinyFizz`,
    description: t.lead,
    canonical: root ? SITE_URL : `${SITE_URL}/${file}`,
    body,
    base,
    lang,
    detectLocale: root,
    currentSlug: 'home',
    alternates: alternatesFor('home'),
  });
  fs.writeFileSync(path.join(OUT, file), html, 'utf8');
}

function buildDocsForLocale(locale) {
  const t = locales[locale];
  const dir = path.join(ROOT, 'docs', locale);
  const outDir = path.join(OUT, locale);
  fs.mkdirSync(outDir, { recursive: true });

  for (let idx = 0; idx < DOC_PAGES.length; idx++) {
    const page = DOC_PAGES[idx];
    const mdPath = path.join(dir, `${page.slug}.md`);
    const md = fs.readFileSync(mdPath, 'utf8');
    const content = renderMarkdown(md, t)
      .replaceAll('href="../demo/"', `href="../demo/?lang=${locale}"`);
    const tocItems = extractToc(md);
    const label = t[page.slug];

    const sidebarHtml = DOC_GROUPS.map((grp) => {
      const items = DOC_PAGES.filter((p) => p.group === grp);
      if (!items.length) return '';
      const links = items.map((p) => {
        const title = t[p.slug];
        const cls = p.slug === page.slug ? ' class="active"' : '';
        return `<a href="${p.slug}.html"${cls}>${escapeHtml(title)}</a>`;
      }).join('\n');
      return `<div class="sidebar-group">
      <p class="sidebar-title">${escapeHtml(t[grp])}</p>
      ${links}
    </div>`;
    }).join('\n');

    const prevPage = idx > 0 ? DOC_PAGES[idx - 1] : null;
    const nextPage = idx < DOC_PAGES.length - 1 ? DOC_PAGES[idx + 1] : null;
    const paginationHtml = (prevPage || nextPage)
      ? `<nav class="doc-pagination" aria-label="${t.docs}">
        ${prevPage ? `<a class="page-nav-card" href="${prevPage.slug}.html"><span class="page-nav-label">← ${t.prev}</span><span class="page-nav-title">${escapeHtml(t[prevPage.slug])}</span></a>` : ''}
        ${nextPage ? `<a class="page-nav-card is-next" href="${nextPage.slug}.html"><span class="page-nav-label">${t.next} →</span><span class="page-nav-title">${escapeHtml(t[nextPage.slug])}</span></a>` : ''}
      </nav>`
      : '';

    const hasToc = tocItems.length >= 2;
    const tocHtml = hasToc
      ? `<aside class="doc-toc" aria-label="${t.toc}">
    <p class="doc-toc-title">${t.toc}</p>
    ${tocItems.map((item) => `<a href="#${escapeHtml(item.id)}" class="toc-h${item.level}">${escapeHtml(item.label)}</a>`).join('\n    ')}
  </aside>`
      : '';

    const body = `<main class="container docs-layout${hasToc ? '' : ' no-toc'}">
  <aside class="sidebar">
    ${sidebarHtml}
    <hr style="border:none;border-top:1px solid var(--border);margin:14px 0;" />
    <div class="sidebar-group">
      <p class="sidebar-title">${t.resources}</p>
      <a href="../demo/?lang=${locale}" target="_blank" rel="noopener">${t.demo} ↗</a>
      <a href="../REFERENCE.md" target="_blank" rel="noopener">REFERENCE.md ↗</a>
      <a href="../skills/fizzjs/SKILL.md" target="_blank" rel="noopener">AI Skill ↗</a>
      <a href="${TINYFIZZ_URL}" target="_blank" rel="noopener">${t.play} ↗</a>
    </div>
  </aside>
  <article class="doc-content">
    ${content}
    ${paginationHtml}
  </article>
  ${tocHtml}
</main>`;

    const html = wrapPage({
      title: `${label} · FizzJS`,
      description: `${label} · ${t.lead}`,
      canonical: `${SITE_URL}/${locale}/${page.slug}.html`,
      body,
      base: '../',
      lang: locale,
      currentSlug: page.slug,
      alternates: alternatesFor(page.slug),
    });
    fs.writeFileSync(path.join(outDir, `${page.slug}.html`), html, 'utf8');
  }
}

function copyDemo() {
  const src = path.join(ROOT, 'examples', 'fizz-runway');
  const dest = path.join(OUT, 'demo');
  if (!fs.existsSync(src)) return;

  fs.cpSync(src, dest, { recursive: true });

  const starters = path.join(OUT, 'starters');
  fs.mkdirSync(starters, { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'examples/starters/frame-sampler.mjs'), path.join(starters, 'frame-sampler.mjs'));
  let gallery = fs.readFileSync(path.join(ROOT, 'examples/starters/index.html'), 'utf8')
    .replace(`href="${SITE_URL}/"`, 'href="../index.html"')
    .replaceAll('../../skills/', '../skills/');
  const vendorDir = path.join(dest, 'vendor');
  const indexPath = path.join(dest, 'index.html');
  let html = fs.readFileSync(indexPath, 'utf8');
  html = html.replace(`href="${SITE_URL}/"`, 'href="../index.html"');
  for (const name of ['fizzjs', ...catalog.filter((item) => item.demo).map((item) => path.basename(item.dir))]) {
    const source = name === 'fizzjs' ? 'src' : `packages/${name}/src`;
    fs.cpSync(path.join(ROOT, source), path.join(vendorDir, name, 'src'), {
      recursive: true,
      filter: (item) => !item.endsWith('.d.ts'),
    });
    gallery = gallery.replaceAll(`../../${source}/`, `../demo/vendor/${name}/src/`);
    html = html.replaceAll(`../../${source}/`, `./vendor/${name}/src/`);
  }
  fs.writeFileSync(path.join(starters, 'index.html'), gallery, 'utf8');
  fs.writeFileSync(indexPath, html, 'utf8');
}

function buildAgentResources() {
  const resources = ['llms.txt', 'REFERENCE.md', 'skills/fizzjs', 'schemas'];
  for (const { dir } of catalog) resources.push(dir + '/README.md');
  for (const file of resources) {
    fs.cpSync(path.join(ROOT, file), path.join(OUT, file), { recursive: true });
  }

  // Both URLs share one set of PNGs. Keep the downloadable example navigable too.
  const slots = 'skills/fizzjs/assets/character-slots';
  const entry = path.join(OUT, slots, 'index.html');
  const source = fs.readFileSync(entry, 'utf8');
  for (const dir of [slots, 'character-slots']) {
    const base = dir === slots ? '../../../../' : '../';
    const assets = dir === slots ? './' : base + slots + '/';
    const html = source.replace(`href="${SITE_URL}/"`, `href="${base}"`)
      .replaceAll('../../../../src/', base + 'demo/vendor/fizzjs/src/')
      .replaceAll('../../../../packages/rig/src/', base + 'demo/vendor/rig/src/')
      .replace('./web.mjs', assets + 'web.mjs').replace('./scene.mjs', assets + 'scene.mjs');
    fs.mkdirSync(path.join(OUT, dir), { recursive: true });
    fs.writeFileSync(path.join(OUT, dir, 'index.html'), html);
  }

  // Keep the expanded context generated from the same sources as the short index.
  const files = ['skills/fizzjs/SKILL.md', 'REFERENCE.md'];
  for (const dir of ['skills/fizzjs/references', 'skills/fizzjs/assets', 'skills/fizzjs/assets/tap-game', 'schemas']) {
    for (const name of fs.readdirSync(path.join(ROOT, dir)).sort()) {
      if (/\.(md|json|mjs)$/.test(name)) files.push(`${dir}/${name}`);
    }
  }
  files.push(slots + '/scene.mjs', slots + '/character-art.json', slots + '/character-check.json', slots + '/art.mjs');
  files.push(...DOC_PAGES.map(({ slug }) => `docs/en/${slug}.md`));
  const sections = files.map((file) => {
    const content = fs.readFileSync(path.join(ROOT, file), 'utf8').trim();
    const title = `## ${file}\n\n`;
    if (!file.endsWith('.md')) {
      const language = file.endsWith('.json') ? 'json' : 'js';
      return title + '```' + language + '\n' + content + '\n```';
    }
    const base = file.startsWith('docs/') ? `${SITE_URL}/en/${path.basename(file, '.md')}.html` : `${SITE_URL}/${file}`;
    return title + content.replace(/\]\(([^)]+)\)/g, (match, href) => {
      if (/^https?:/.test(href)) return match;
      const url = new URL(href, base);
      if (file.startsWith('docs/')) url.pathname = url.pathname.replace(/\.md$/, '.html');
      return `](${url.href})`;
    });
  });
  const full = [`# FizzJS ${pkg.version} — Agent reference`, ...sections].join('\n\n---\n\n');
  fs.writeFileSync(path.join(OUT, 'llms-full.txt'), full + '\n');
}


function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  fs.cpSync(path.join(ROOT, 'assets'), path.join(OUT, 'assets'), { recursive: true });
  copyDemo();
  buildAgentResources();
  buildLanding('en', true);
  for (const locale of languages) {
    buildDocsForLocale(locale);
    buildLanding(locale);
  }

  fs.writeFileSync(path.join(OUT, 'CNAME'), `${DOMAIN}\n`, 'utf8');
  fs.writeFileSync(path.join(OUT, '.nojekyll'), '', 'utf8');

  console.log(`Built FizzJS site -> ${path.relative(ROOT, OUT)}`);
}

main();
