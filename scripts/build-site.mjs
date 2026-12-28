import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'dist', 'site');
const DOMAIN = 'fizzjs.tinyfizz.com';
const SITE_URL = `https://${DOMAIN}`;
const TINYFIZZ_URL = 'https://tinyfizz.com';
const GITHUB_URL = 'https://github.com/tinyfizz/fizzjs';

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

const DOC_PAGES = [
  { slug: 'index', group: 'start', zhTitle: '文档首页', enTitle: 'Overview' },
  { slug: 'comparison', group: 'start', zhTitle: '引擎选型对比', enTitle: 'SDK Comparison' },
  { slug: 'getting-started', group: 'start', zhTitle: '快速开始', enTitle: 'Getting Started' },
  { slug: 'architecture', group: 'core', zhTitle: '架构设计', enTitle: 'Architecture' },
  { slug: 'api-design', group: 'core', zhTitle: 'API 设计规范', enTitle: 'API Specification' },
  { slug: 'platform-compatibility', group: 'shipping', zhTitle: '多端兼容与容器红线', enTitle: 'Platform Compatibility' },
];

const DOC_GROUPS = [
  { key: 'start', zhLabel: '入门与选型', enLabel: 'Start & Compare' },
  { key: 'core', zhLabel: '核心文档', enLabel: 'Core Guides' },
  { key: 'shipping', zhLabel: '多端发布', enLabel: 'Shipping' },
];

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

function renderInline(text) {
  const tokens = [];
  const stash = (html) => {
    const id = `\u0000${tokens.length}\u0000`;
    tokens.push(html);
    return id;
  };

  let out = text.replace(/`([^`]+)`/g, (_, code) => stash(`<code>${escapeHtml(code)}</code>`));
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
    let url = href.trim();
    if (url.endsWith('.md')) {
      url = url.replace(/\.md$/, '.html');
    } else if (url.includes('.md#')) {
      url = url.replace(/\.md#/, '.html#');
    }
    const isExternal = /^https?:\/\//.test(url);
    const attrs = isExternal ? ' target="_blank" rel="noopener"' : '';
    return stash(`<a href="${escapeHtml(url)}"${attrs}>${renderInline(label)}</a>`);
  });

  out = escapeHtml(out);
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>');

  return out.replace(/\u0000(\d+)\u0000/g, (_, idx) => tokens[Number(idx)]);
}

function renderMarkdown(md) {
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
          `<button type="button" class="mermaid-btn" data-mermaid-action="out" title="Zoom Out / 缩小" aria-label="Zoom out">−</button>` +
          `<button type="button" class="mermaid-btn" data-mermaid-action="100" title="100% Actual Size / 100% 原尺寸">100%</button>` +
          `<button type="button" class="mermaid-btn" data-mermaid-action="in" title="Zoom In / 放大" aria-label="Zoom in">+</button>` +
          `<button type="button" class="mermaid-btn" data-mermaid-action="fit" title="Fit to View / 适应窗口" data-i18n-fit></button>` +
          `<button type="button" class="mermaid-btn mermaid-btn-accent" data-mermaid-action="fullscreen" title="Fullscreen / 全屏" data-i18n-fs></button>` +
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

    // Blank line
    if (!line.trim()) {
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
      html.push(`<blockquote>${renderMarkdown(buf.join('\n'))}</blockquote>`);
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

html:not([data-lang="zh-CN"]) [data-lang-block="zh-CN"] { display: none !important; }
html[data-lang="zh-CN"] [data-lang-block="en"] { display: none !important; }
`;

function renderHeader({ base = '', active = '', lang = 'en', altHref = '', isLanding = false, currentSlug = '' }) {
  const isZh = lang === 'zh-CN';
  const navDocsZh = `${base}zh-CN/index.html`;
  const navDocsEn = `${base}en/index.html`;
  const navDemo = `${base}demo/`;
  const targetLocale = isZh ? 'en' : 'zh-CN';
  const switchLabel = isZh ? 'EN' : '中文';
  const switchHref = altHref || (isZh ? navDocsEn : navDocsZh);

  const primaryLinks = isLanding
    ? `<a href="${base}zh-CN/getting-started.html" data-lang-block="zh-CN">快速开始</a>
      <a href="${base}zh-CN/comparison.html" data-lang-block="zh-CN">引擎对比</a>
      <a href="${navDocsZh}" data-lang-block="zh-CN">文档</a>
      <a href="${base}en/getting-started.html" data-lang-block="en">Get Started</a>
      <a href="${base}en/comparison.html" data-lang-block="en">Compare</a>
      <a href="${navDocsEn}" data-lang-block="en">Docs</a>`
    : `<a href="${base}${lang}/getting-started.html"${currentSlug === 'getting-started' ? ' class="active"' : ''}>${isZh ? '快速开始' : 'Get Started'}</a>
      <a href="${base}${lang}/comparison.html"${currentSlug === 'comparison' ? ' class="active"' : ''}>${isZh ? '引擎对比' : 'Compare'}</a>
      <a href="${base}${lang}/index.html"${currentSlug !== 'getting-started' && currentSlug !== 'comparison' ? ' class="active"' : ''}>${isZh ? '文档' : 'Docs'}</a>`;

  const switchControl = isLanding
    ? `<a href="#lang-zh" data-lang-block="en" onclick="window.__fizzSetLang('zh-CN');return false;">中文</a>
      <a href="#lang-en" data-lang-block="zh-CN" onclick="window.__fizzSetLang('en');return false;">EN</a>`
    : `<a href="${switchHref}" onclick="try{localStorage.setItem('fizzjs_locale','${targetLocale}')}catch(e){}">${switchLabel}</a>`;

  return `<header class="site-header">
  <div class="container header-inner">
    <a href="${base}index.html" class="brand">
      <img src="${base}assets/fizzjs-logo.svg" alt="FizzJS" />
      <span class="badge">v${escapeHtml(pkg.version)}</span>
    </a>
    <nav class="nav">
      ${primaryLinks}
      <a href="${navDemo}" target="_blank" rel="noopener">Demo</a>
      <a href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub</a>
      ${switchControl}
      <a href="${TINYFIZZ_URL}" target="_blank" rel="noopener" class="nav-tinyfizz">TinyFizz ↗</a>
    </nav>
  </div>
</header>`;
}

function renderFooter() {
  return `<footer class="site-footer">
  <div class="container footer-inner">
    <span>Apache-2.0 © ${new Date().getFullYear()} <a href="${TINYFIZZ_URL}" target="_blank" rel="noopener">TinyFizz</a> · FizzJS</span>
    <span>
      <a href="${TINYFIZZ_URL}" target="_blank" rel="noopener">TinyFizz Arcade</a> ·
      <a href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub</a> ·
      <a href="${SITE_URL}/demo/" target="_blank" rel="noopener">Live Demo</a>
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
  active = '',
  lang = 'en',
  altHref = '',
  isLanding = false,
  currentSlug = '',
  alternates = [],
}) {
  const localeBootScript = isLanding
    ? `\n  <script>
    (function () {
      var KEY = 'fizzjs_locale';
      function normalize(v) {
        if (!v) return null;
        return String(v).toLowerCase().indexOf('zh') === 0 ? 'zh-CN' : 'en';
      }
      function detect() {
        try {
          var q = new URLSearchParams(location.search).get('lang');
          if (q) {
            var ql = normalize(q);
            localStorage.setItem(KEY, ql);
            return ql;
          }
          var saved = localStorage.getItem(KEY);
          if (saved === 'zh-CN' || saved === 'en') return saved;
        } catch (e) {}
        var langs = (navigator.languages && navigator.languages.length)
          ? navigator.languages
          : [navigator.language || 'en'];
        for (var i = 0; i < langs.length; i++) {
          if (String(langs[i]).toLowerCase().indexOf('zh') === 0) return 'zh-CN';
        }
        return 'en';
      }
      function apply(l) {
        document.documentElement.dataset.lang = l;
        document.documentElement.lang = l;
        document.title = l === 'zh-CN'
          ? 'FizzJS — 超轻量、零 DOM、AI 友好的 2D 游戏引擎 | TinyFizz'
          : 'FizzJS — Tiny Zero-DOM 2D Game Engine | by TinyFizz';
      }
      window.__fizzSetLang = function (l) {
        var next = l === 'zh-CN' ? 'zh-CN' : 'en';
        try { localStorage.setItem(KEY, next); } catch (e) {}
        apply(next);
      };
      apply(detect());
    })();
  </script>`
    : '';

  const altLinks = alternates
    .map((a) => `\n  <link rel="alternate" hreflang="${escapeHtml(a.hreflang)}" href="${escapeHtml(a.href)}" />`)
    .join('');

  const mermaidScript = body.includes('class="mermaid"')
    ? `\n<script type="module">
  import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';
  const isZh = document.documentElement.lang === 'zh-CN';
  const LABELS = {
    fit: isZh ? '适应' : 'Fit',
    enterFs: isZh ? '⛶ 全屏' : '⛶ Fullscreen',
    exitFs: isZh ? '✕ 退出全屏' : '✕ Exit',
  };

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
  <link rel="canonical" href="${escapeHtml(canonical)}" />${altLinks}
  <link rel="icon" type="image/svg+xml" href="${base}assets/fizzjs-icon.svg" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${escapeHtml(canonical)}" />
  <style>${SHARED_CSS}</style>
</head>
<body>
${renderHeader({ base, active, lang, altHref, isLanding, currentSlug })}
${body}
${renderFooter()}${mermaidScript}
</body>
</html>`;
}

function buildLanding() {
  const body = `<main class="container">
  <section class="hero">
    <img src="assets/fizzjs-logo.svg" alt="FizzJS" class="hero-logo" />
    <div data-lang-block="en">
      <h1>A tiny, zero-DOM, AI-friendly 2D game engine</h1>
      <p class="lead">
        Built for beginners using AI, indie product makers, and game developers.
        Write once — ship to Web H5, Douyin Station, Douyin &amp; WeChat Minigames, and single-file HTML cards.
      </p>
      <div class="cta-row">
        <a class="btn btn-primary" href="en/getting-started.html">Get Started</a>
        <a class="btn" href="demo/" target="_blank" rel="noopener">Run Live Demo ↗</a>
        <a class="btn" href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub</a>
        <a class="btn" href="#lang-zh" onclick="window.__fizzSetLang('zh-CN');return false;">简体中文</a>
      </div>
    </div>
    <div data-lang-block="zh-CN">
      <h1>超轻量、零 DOM、AI 友好的 2D 休闲游戏引擎</h1>
      <p class="lead">
        面向用 AI 做游戏的小白创作者、产品经理与前端/游戏开发者。
        一次编写，适配 Web H5、抖音小站、抖音/微信小游戏与单文件 HTML 兴趣卡。
      </p>
      <div class="cta-row">
        <a class="btn btn-primary" href="zh-CN/getting-started.html">快速开始</a>
        <a class="btn" href="demo/" target="_blank" rel="noopener">运行在线 Demo ↗</a>
        <a class="btn" href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub</a>
        <a class="btn" href="#lang-en" onclick="window.__fizzSetLang('en');return false;">English</a>
      </div>
    </div>
  </section>

  <section class="grid" data-lang-block="en">
    <article class="card">
      <h3>AI &amp; Vibe-Coder Friendly</h3>
      <p>Plain, readable JavaScript with zero heavy editor lock-in, plus a built-in <code>headless</code> host for automated Node.js gameplay tests.</p>
    </article>
    <article class="card">
      <h3>Built-in Game Juice</h3>
      <p>Nine-slice UI, spring tweens, pooled particles, screen shake, and floating text (<code>juice.pop</code> / <code>burst</code> / <code>floatText</code>).</p>
    </article>
    <article class="card">
      <h3>Zero-DOM HostAdapter Core</h3>
      <p>Decoupled from browsers and specific SDKs — safe across Web, Douyin Station, and WeChat/Douyin Minigames.</p>
    </article>
    <article class="card">
      <h3>Ultra-Light &amp; Theme-Ready</h3>
      <p>Subpath exports (<code>fizzjs/core</code>, <code>2d</code>, <code>juice</code>, <code>host/*</code>) with strict gzip budgets and fast <code>ThemeConfig</code> reskinning.</p>
    </article>
  </section>

  <section class="grid" data-lang-block="zh-CN">
    <article class="card">
      <h3>AI 友好，小白也能做游戏</h3>
      <p>纯声明式 JS 代码、无重型编辑器锁死，内置 <code>headless</code> 无头宿主，方便 AI 生成、修改与自动测试。</p>
    </article>
    <article class="card">
      <h3>开箱即用的 Game Juice</h3>
      <p>告别“AI 塑料感”：内置九宫格 UI、弹性缓动、对象池粒子、震屏与飘字（<code>juice.pop</code> / <code>burst</code> / <code>floatText</code>）。</p>
    </article>
    <article class="card">
      <h3>零 DOM 宿主抽象内核</h3>
      <p>时钟、视口、安全区与指针事件通过 <code>HostAdapter</code> 注入，一套代码跑通 Web、抖音小站与微信/抖音小游戏。</p>
    </article>
    <article class="card">
      <h3>极低包体与快速换皮</h3>
      <p>按需子路径导出，严格控制 gzip 首包体积，配合 <code>ThemeConfig</code> 支持快速换皮上架。</p>
    </article>
  </section>

  <section class="role-grid" data-lang-block="zh-CN">
    <article class="role-card is-beginner">
      <span class="role-tag">小白开发者 / AI 创作者</span>
      <h3>用 AI 轻松做出第一个小游戏</h3>
      <p>不需要懂 WebGL 或重型编辑器，按下面三步就能跑起来：</p>
      <ol class="role-steps">
        <li>30 秒看懂 <a href="zh-CN/comparison.html">引擎选型对比</a></li>
        <li>复制 <a href="zh-CN/getting-started.html">快速开始</a> 里的最小示例</li>
        <li>把 <a href="${GITHUB_URL}/blob/main/skills/fizzjs/SKILL.md" target="_blank" rel="noopener">AI Skill</a> 喂给 Claude / Cursor</li>
      </ol>
      <div class="role-actions">
        <a class="btn btn-primary" href="zh-CN/getting-started.html">新手入门 →</a>
        <a class="btn" href="demo/" target="_blank" rel="noopener">先玩 Demo</a>
      </div>
    </article>
    <article class="role-card is-pro">
      <span class="role-tag">专业开发者 / 多端团队</span>
      <h3>零 DOM、守红线、一次编写多端发</h3>
      <p>直达架构契约、包体预算与受限小游戏发布清单：</p>
      <ol class="role-steps">
        <li>阅读 <a href="zh-CN/architecture.html">架构设计与包体预算</a></li>
        <li>查阅 <a href="zh-CN/api-design.html">API 设计规范</a></li>
        <li>对照 <a href="zh-CN/platform-compatibility.html">多端兼容与容器红线</a></li>
      </ol>
      <div class="role-actions">
        <a class="btn" href="zh-CN/architecture.html">查看架构</a>
        <a class="btn" href="zh-CN/comparison.html">5 引擎对比</a>
      </div>
    </article>
  </section>

  <section class="role-grid" data-lang-block="en">
    <article class="role-card is-beginner">
      <span class="role-tag">Beginners / AI Creators</span>
      <h3>Ship your first game with AI</h3>
      <p>No WebGL or heavy IDE required — start in 3 quick steps:</p>
      <ol class="role-steps">
        <li>Scan the <a href="en/comparison.html">SDK Comparison</a></li>
        <li>Copy the minimal <a href="en/getting-started.html">Getting Started</a> sample</li>
        <li>Feed <a href="${GITHUB_URL}/blob/main/skills/fizzjs/SKILL.md" target="_blank" rel="noopener">AI Skill</a> to Claude or Cursor</li>
      </ol>
      <div class="role-actions">
        <a class="btn btn-primary" href="en/getting-started.html">Start Here →</a>
        <a class="btn" href="demo/" target="_blank" rel="noopener">Play Demo</a>
      </div>
    </article>
    <article class="role-card is-pro">
      <span class="role-tag">Pro Developers / Studios</span>
      <h3>Zero-DOM contracts &amp; multi-channel shipping</h3>
      <p>Jump straight to architecture, APIs, and container redlines:</p>
      <ol class="role-steps">
        <li>Review <a href="en/architecture.html">Architecture &amp; Budgets</a></li>
        <li>Check the <a href="en/api-design.html">API Specification</a></li>
        <li>Verify <a href="en/platform-compatibility.html">Platform Compatibility</a></li>
      </ol>
      <div class="role-actions">
        <a class="btn" href="en/architecture.html">Architecture</a>
        <a class="btn" href="en/comparison.html">Compare 5 SDKs</a>
      </div>
    </article>
  </section>

  <section class="compare-section" data-lang-block="zh-CN">
    <div class="compare-head">
      <h2>主流 2D 游戏 JS SDK 快速对比</h2>
      <a href="zh-CN/comparison.html">查看完整选型指南 →</a>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>引擎</th><th>典型体量</th><th>渲染底座</th><th>零 DOM / 小游戏红线</th><th>最佳场景</th></tr>
        </thead>
        <tbody>
          <tr><td><strong>Kontra.js</strong></td><td>~5–15 KB</td><td>Canvas 2D</td><td>❌ 依赖 DOM</td><td>js13kGames 浏览器微游戏</td></tr>
          <tr><td><strong>LeaferJS</strong></td><td>~70 KB+ 核心</td><td>Canvas 2D</td><td>⚠️ 离屏命中画布 / clip</td><td>设计器、无限画布编辑器</td></tr>
          <tr><td><strong>LittleJS</strong></td><td>~204 KB gzip</td><td>WebGL2 + C2D + 3D</td><td>❌ 依赖 DOM</td><td>带编辑器的 2D/3D 网页游戏</td></tr>
          <tr><td><strong>KAPLAY</strong></td><td>~150–250 KB+</td><td>强制 WebGL</td><td>❌ DOM + 强制 WebGL</td><td>网页端组件化快速原型</td></tr>
          <tr class="is-fizz"><td><strong>FizzJS</strong></td><td><strong>9–35 KiB gzip</strong></td><td><strong>契约安全 C2D</strong></td><td>✅ <strong>原生零 DOM + 自动门禁</strong></td><td><strong>AI 生成与多端受限容器休闲游戏</strong></td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section class="compare-section" data-lang-block="en">
    <div class="compare-head">
      <h2>Quick Comparison with 2D Game JS SDKs</h2>
      <a href="en/comparison.html">Full Selection Guide →</a>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>Engine</th><th>Footprint</th><th>Renderer</th><th>Zero-DOM / Minigame Safe</th><th>Best Fit</th></tr>
        </thead>
        <tbody>
          <tr><td><strong>Kontra.js</strong></td><td>~5–15 KB</td><td>Canvas 2D</td><td>❌ Uses DOM</td><td>js13kGames browser micro-games</td></tr>
          <tr><td><strong>LeaferJS</strong></td><td>~70 KB+ core</td><td>Canvas 2D</td><td>⚠️ Offscreen hit canvas / clip</td><td>Design editors, infinite canvas</td></tr>
          <tr><td><strong>LittleJS</strong></td><td>~204 KB gzip</td><td>WebGL2 + C2D + 3D</td><td>❌ Uses DOM</td><td>Full 2D/3D web games</td></tr>
          <tr><td><strong>KAPLAY</strong></td><td>~150–250 KB+</td><td>WebGL required</td><td>❌ DOM + WebGL required</td><td>ECS-style web prototypes</td></tr>
          <tr class="is-fizz"><td><strong>FizzJS</strong></td><td><strong>9–35 KiB gzip</strong></td><td><strong>Contract-safe C2D</strong></td><td>✅ <strong>Zero-DOM &amp; redline-checked</strong></td><td><strong>AI &amp; multi-channel casual games</strong></td></tr>
        </tbody>
      </table>
    </div>
  </section>

  <section class="snippet-card">
    <h2 data-lang-block="en">Quick Preview</h2>
    <h2 data-lang-block="zh-CN">快速预览</h2>
    <pre><code class="language-js">import { createApp } from 'fizzjs/core';
import { Scene2D, NineSlice } from 'fizzjs/2d';
import { createJuice } from 'fizzjs/juice';
import { createWebHost } from 'fizzjs/host/web';

const app = createApp({ host: createWebHost({ canvas }), designWidth: 720, designHeight: 1560 });
const scene = new Scene2D({ background: '#14172b' });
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
    <div data-lang-block="en">
      <h2>Made by TinyFizz</h2>
      <p>Want to play original instant casual games and AI-meme interactive cards built by TinyFizz? Jump straight into TinyFizz Arcade.</p>
    </div>
    <div data-lang-block="zh-CN">
      <h2>Made by TinyFizz</h2>
      <p>想体验 TinyFizz 工作室的原创休闲小游戏与 AI 玩梗兴趣卡？立即前往 TinyFizz 官网游乐场秒开局。</p>
    </div>
    <a class="btn btn-primary" href="${TINYFIZZ_URL}" target="_blank" rel="noopener">Play on TinyFizz →</a>
  </section>
</main>`;

  const html = wrapPage({
    title: 'FizzJS — Tiny Zero-DOM 2D Game Engine | by TinyFizz',
    description: pkg.description,
    canonical: `${SITE_URL}/`,
    body,
    base: '',
    active: '',
    lang: 'en',
    isLanding: true,
    alternates: [
      { hreflang: 'x-default', href: `${SITE_URL}/` },
      { hreflang: 'en', href: `${SITE_URL}/en/index.html` },
      { hreflang: 'zh-CN', href: `${SITE_URL}/zh-CN/index.html` },
    ],
  });
  fs.writeFileSync(path.join(OUT, 'index.html'), html, 'utf8');
}

function buildDocsForLocale(locale) {
  const isZh = locale === 'zh-CN';
  const otherLocale = isZh ? 'en' : 'zh-CN';
  const dir = path.join(ROOT, 'docs', locale);
  const outDir = path.join(OUT, locale);
  fs.mkdirSync(outDir, { recursive: true });

  for (let idx = 0; idx < DOC_PAGES.length; idx++) {
    const page = DOC_PAGES[idx];
    const mdPath = path.join(dir, `${page.slug}.md`);
    if (!fs.existsSync(mdPath)) continue;
    const md = fs.readFileSync(mdPath, 'utf8');
    const content = renderMarkdown(md);
    const tocItems = extractToc(md);
    const label = isZh ? page.zhTitle : page.enTitle;

    const sidebarHtml = DOC_GROUPS.map((grp) => {
      const items = DOC_PAGES.filter((p) => p.group === grp.key);
      if (!items.length) return '';
      const links = items.map((p) => {
        const title = isZh ? p.zhTitle : p.enTitle;
        const cls = p.slug === page.slug ? ' class="active"' : '';
        return `<a href="${p.slug}.html"${cls}>${escapeHtml(title)}</a>`;
      }).join('\n');
      return `<div class="sidebar-group">
      <p class="sidebar-title">${escapeHtml(isZh ? grp.zhLabel : grp.enLabel)}</p>
      ${links}
    </div>`;
    }).join('\n');

    const prevPage = idx > 0 ? DOC_PAGES[idx - 1] : null;
    const nextPage = idx < DOC_PAGES.length - 1 ? DOC_PAGES[idx + 1] : null;
    const paginationHtml = (prevPage || nextPage)
      ? `<nav class="doc-pagination" aria-label="${isZh ? '页面导航' : 'Page navigation'}">
        ${prevPage ? `<a class="page-nav-card" href="${prevPage.slug}.html"><span class="page-nav-label">← ${isZh ? '上一篇' : 'Previous'}</span><span class="page-nav-title">${escapeHtml(isZh ? prevPage.zhTitle : prevPage.enTitle)}</span></a>` : ''}
        ${nextPage ? `<a class="page-nav-card is-next" href="${nextPage.slug}.html"><span class="page-nav-label">${isZh ? '下一篇' : 'Next'} →</span><span class="page-nav-title">${escapeHtml(isZh ? nextPage.zhTitle : nextPage.enTitle)}</span></a>` : ''}
      </nav>`
      : '';

    const hasToc = tocItems.length >= 2;
    const tocHtml = hasToc
      ? `<aside class="doc-toc" aria-label="${isZh ? '本页目录' : 'On this page'}">
    <p class="doc-toc-title">${isZh ? '本页目录' : 'On this page'}</p>
    ${tocItems.map((item) => `<a href="#${escapeHtml(item.id)}" class="toc-h${item.level}">${escapeHtml(item.label)}</a>`).join('\n    ')}
  </aside>`
      : '';

    const body = `<main class="container docs-layout${hasToc ? '' : ' no-toc'}">
  <aside class="sidebar">
    ${sidebarHtml}
    <hr style="border:none;border-top:1px solid var(--border);margin:14px 0;" />
    <div class="sidebar-group">
      <p class="sidebar-title">${isZh ? '资源与体验' : 'Resources'}</p>
      <a href="../demo/" target="_blank" rel="noopener">${isZh ? '在线 Demo ↗' : 'Live Demo ↗'}</a>
      <a href="${GITHUB_URL}/blob/main/REFERENCE.md" target="_blank" rel="noopener">${isZh ? '单页速查 REFERENCE ↗' : 'REFERENCE.md ↗'}</a>
      <a href="${GITHUB_URL}/blob/main/skills/fizzjs/SKILL.md" target="_blank" rel="noopener">${isZh ? 'AI Skill 提示词 ↗' : 'AI Skill ↗'}</a>
      <a href="${TINYFIZZ_URL}" target="_blank" rel="noopener">${isZh ? '去 TinyFizz 玩游戏 ↗' : 'Play on TinyFizz ↗'}</a>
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
      description: pkg.description,
      canonical: `${SITE_URL}/${locale}/${page.slug}.html`,
      body,
      base: '../',
      active: locale,
      lang: isZh ? 'zh-CN' : 'en',
      altHref: `../${otherLocale}/${page.slug}.html`,
      currentSlug: page.slug,
      alternates: [
        { hreflang: 'x-default', href: `${SITE_URL}/en/${page.slug}.html` },
        { hreflang: 'en', href: `${SITE_URL}/en/${page.slug}.html` },
        { hreflang: 'zh-CN', href: `${SITE_URL}/zh-CN/${page.slug}.html` },
      ],
    });
    fs.writeFileSync(path.join(outDir, `${page.slug}.html`), html, 'utf8');
  }
}

function copyDemo() {
  const src = path.join(ROOT, 'examples', 'fizz-runway');
  const dest = path.join(OUT, 'demo');
  if (!fs.existsSync(src)) return;

  fs.cpSync(src, dest, { recursive: true });

  const vendorDir = path.join(dest, 'vendor');
  const indexPath = path.join(dest, 'index.html');
  let html = fs.readFileSync(indexPath, 'utf8');
  for (const name of ['fizzjs', 'effects', 'motion', 'rig']) {
    const source = name === 'fizzjs' ? 'src' : `packages/${name}/src`;
    fs.cpSync(path.join(ROOT, source), path.join(vendorDir, name, 'src'), {
      recursive: true,
      filter: (item) => !item.endsWith('.d.ts'),
    });
    html = html.replaceAll(`../../${source}/`, `./vendor/${name}/src/`);
  }
  fs.writeFileSync(indexPath, html, 'utf8');
}

function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  fs.cpSync(path.join(ROOT, 'assets'), path.join(OUT, 'assets'), { recursive: true });
  copyDemo();
  buildLanding();
  buildDocsForLocale('zh-CN');
  buildDocsForLocale('en');

  fs.writeFileSync(path.join(OUT, 'CNAME'), `${DOMAIN}\n`, 'utf8');
  fs.writeFileSync(path.join(OUT, '.nojekyll'), '', 'utf8');

  console.log(`Built FizzJS site -> ${path.relative(ROOT, OUT)}`);
}

main();
