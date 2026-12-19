#!/usr/bin/env node
// Generates docs/repo-map.svg — the visual map of the repository that the README
// embeds. Pure Node, no dependencies. Colours come from brand/tokens.json only.
//
// Run: node tools/readme-map.mjs
// The output is committed; a change to the layout is made here, never by hand
// editing the SVG.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const tokens = JSON.parse(readFileSync(join(ROOT, 'brand/tokens.json'), 'utf8'));
const core = tokens.colors.core;
const counter = tokens.colors.counter;
// tokens.json stores each colour as {hex, role}; flatten to plain values here.
const C = {
  night: core.night.hex,
  nightSoft: core['night-soft'].hex,
  cream: core.cream.hex,
  gold: core.gold.hex,
  goldSoft: core['gold-soft'].hex,
  muted: core.muted.hex,
  line: core.line.css,
  ink: counter.ink.hex,
  ink3: counter['ink-3'].hex,
};

const FONT = 'Tajawal, Cairo, "Segoe UI", system-ui, sans-serif';

const W = 1480;
const PAD = 36;
const PANEL_W = 330;
const GAP = 26;
const PANEL_TOP = 132;
const HEAD_H = 58;

// Panels, right to left: the visitor's page first, then what feeds it, then what
// builds it, then what runs on its own.
const panels = [
  {
    title: 'الواجهة',
    note: 'اللي الزائر بيشوفه',
    groups: [
      {
        label: 'الصفحة الرئيسية',
        items: ['index.html', 'styles.css · v10.css', 'rk-layout.css', 'app.js · v10.js', 'countdown-core.js', 'hijri.js · prayer-times.js'],
      },
      {
        label: 'صفحات',
        items: ['adhkar/', 'muallem/', 'card/', 'days/', 'imsakiyya/', 'khotta/ · qada/', 'about/ · terms/ · privacy/', 'embed/counter/'],
      },
      {
        label: 'اللغات',
        items: ['en/ · fr/ · id/ · tr/ · ur/'],
      },
    ],
  },
  {
    title: 'المحتوى والأصول',
    note: 'اللي بيغذّي الصفحات',
    groups: [
      {
        label: 'الهوية',
        items: ['brand/tokens.json', 'brand/assets/', 'ramadan-logo.svg'],
      },
      {
        label: 'الخطوط',
        items: ['fonts/', '*.woff2', 'OFL-fonts.txt'],
      },
      {
        label: 'الصور والوسائط',
        items: ['schedule-images/', 'schedule-videos/', 'social-card.png', 'music-loop.mp3', 'docs/screenshots/'],
      },
      {
        label: 'مكتبات',
        items: ['vendor/hls.min.js'],
      },
    ],
  },
  {
    title: 'أدوات البناء',
    note: 'بتولّد الصفحات والملفات',
    groups: [
      {
        label: 'الإمساكية',
        items: ['tools/imsakiyya/build.mjs', 'tools/imsakiyya/validate.mjs', 'tools/imsakiyya/guard.mjs', 'tools/imsakiyya/*.json'],
      },
      {
        label: 'المولّدات',
        items: ['tools/lang/build.mjs', 'tools/static/render.mjs', 'tools/templates/', 'tools/qr/ · tools/share/'],
      },
      {
        label: 'البوابات',
        items: ['tools/preflight.mjs', 'tools/pr-gate.mjs', 'brand/check.py'],
      },
    ],
  },
  {
    title: 'الأتمتة',
    note: 'بتشتغل لوحدها على GitHub',
    groups: [
      {
        label: 'وركفلوهات',
        items: ['.github/workflows/preflight.yml', '.github/workflows/review-check.yml', '.github/workflows/schedule-facebook-posts.yml', '.github/workflows/verify-telegram-mirror.yml', '.github/workflows/weekly-report.yml'],
      },
      {
        label: 'سكربتات',
        items: ['scripts/schedule-posts.mjs', 'scripts/queue-post.mjs', 'scripts/mirror-confirmed-*.mjs', 'scripts/record-shares.mjs'],
      },
      {
        label: 'الطابور',
        items: ['schedule/posts.json'],
      },
    ],
  },
];

const CHIP_H = 34;
const CHIP_GAP = 7;
const GROUP_GAP = 20;
const GROUP_LABEL_H = 30;

function panelHeight(p) {
  let h = HEAD_H + 18;
  for (const g of p.groups) {
    h += GROUP_LABEL_H + g.items.length * (CHIP_H + CHIP_GAP) - CHIP_GAP + GROUP_GAP;
  }
  return h + 8;
}

const heights = panels.map(panelHeight);
const maxH = Math.max(...heights);

// Legend geometry: a box only as wide as its own text, right-aligned under the
// panels. Text width is estimated per character (Latin runs are wider than
// Arabic ones) and the browser-measured check keeps it honest.
// Deliberately generous: an underestimate squeezes the text against the frame,
// and the frame has to hold the widest line with a real margin on both sides.
const estW = (t, size) =>
  [...t].reduce((a, ch) => a + (/[A-Za-z0-9._/*-]/.test(ch) ? size * 0.60 : size * 0.485), 0);

const legendLines = [
  'الأتمتة تشغّل السكربتات على جدول، والسكربتات تكتب في طابور النشر',
  'أدوات البناء تولّد صفحات الموقع وملفاته من ملفات الإدخال',
  'المحتوى والأصول تغذّي الصفحات: الصور والفيديو والخطوط والهوية',
];
const legendSub = 'كل سهم معناه: المجموعة اللي على الشمال بتغذّي اللي على يمينها';
const LEGEND_PAD = 26;
const LEGEND_BULLET = 34; // bullet dot + its gap, to the right of each line
const LEGEND_HEAD = 78;
const LEGEND_STEP = 34;
const legendTextW = Math.max(estW(legendSub, 14), ...legendLines.map((l) => estW(l, 15.5)));
const legendW = Math.round(legendTextW + LEGEND_PAD * 2 + LEGEND_BULLET + 6);
const legendX = W - PAD - legendW;
const legendY = PANEL_TOP + maxH + 26;
const legendH = LEGEND_HEAD + legendLines.length * LEGEND_STEP + 20;

const H = Math.max(PANEL_TOP + maxH, legendY + legendH) + 52;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const out = [];
out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="mapTitle mapDesc" font-family='${FONT}'>`);
out.push(`<title id="mapTitle">خريطة ريبو رمضان كريم</title>`);
out.push(`<desc id="mapDesc">أربع مجموعات: الواجهة، المحتوى والأصول، أدوات البناء، والأتمتة.</desc>`);
out.push(`<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${C.ink}"/><stop offset="1" stop-color="${C.night}"/>
  </linearGradient>
  <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
    <path d="M0 0 L10 5 L0 10 z" fill="${C.gold}" opacity=".75"/>
  </marker>
</defs>`);
out.push(`<rect width="${W}" height="${H}" fill="url(#bg)"/>`);

// Header
out.push(`<g text-anchor="end">
  <text x="${W - PAD}" y="62" font-size="40" font-weight="700" fill="${C.gold}">خريطة الريبو</text>
  <text x="${W - PAD}" y="98" font-size="19" fill="${C.muted}">أربع مجموعات: الواجهة، المحتوى والأصول، أدوات البناء، والأتمتة — كل ملف في مكانه</text>
</g>`);
out.push(`<line x1="${PAD}" y1="120" x2="${W - PAD}" y2="120" stroke="${C.line}" stroke-width="1"/>`);

// Panels: first panel on the right (RTL reading order).
panels.forEach((p, i) => {
  const x = W - PAD - PANEL_W - i * (PANEL_W + GAP);
  const h = heights[i];
  out.push(`<g>`);
  out.push(`<rect x="${x}" y="${PANEL_TOP}" width="${PANEL_W}" height="${h}" rx="18" fill="${C.nightSoft}" stroke="${C.line}" stroke-width="1.4"/>`);
  // header
  out.push(`<path d="M${x} ${PANEL_TOP + 18} a18 18 0 0 1 18 -18 h${PANEL_W - 36} a18 18 0 0 1 18 18 v${HEAD_H - 18} h-${PANEL_W} z" fill="${C.gold}" opacity=".10"/>`);
  out.push(`<text x="${x + PANEL_W - 20}" y="${PANEL_TOP + 27}" font-size="23" font-weight="700" fill="${C.gold}" text-anchor="end">${esc(p.title)}</text>`);
  out.push(`<text x="${x + PANEL_W - 20}" y="${PANEL_TOP + 48}" font-size="14" fill="${C.muted}" text-anchor="end">${esc(p.note)}</text>`);
  out.push(`<line x1="${x + 16}" y1="${PANEL_TOP + HEAD_H}" x2="${x + PANEL_W - 16}" y2="${PANEL_TOP + HEAD_H}" stroke="${C.line}" stroke-width="1"/>`);

  let y = PANEL_TOP + HEAD_H + 16;
  for (const g of p.groups) {
    out.push(`<text x="${x + PANEL_W - 18}" y="${y + 20}" font-size="15" font-weight="700" fill="${C.goldSoft}" text-anchor="end" opacity=".9">${esc(g.label)}</text>`);
    y += GROUP_LABEL_H;
    for (const item of g.items) {
      out.push(`<rect x="${x + 16}" y="${y}" width="${PANEL_W - 32}" height="${CHIP_H}" rx="9" fill="${C.ink3}" stroke="${C.line}" stroke-width="1"/>`);
      // Long paths shrink instead of overflowing the chip. 0.55em per character
      // is a safe average for this stack in Latin; Arabic labels keep 15.5px.
      const room = PANEL_W - 32 - 26;
      let size = 15.5;
      while (size > 11 && item.length * size * 0.55 > room) size -= 0.5;
      out.push(`<text x="${x + PANEL_W - 30}" y="${y + 22}" font-size="${size}" fill="${C.cream}" text-anchor="end" direction="ltr" xml:space="preserve">${esc(item)}</text>`);
      y += CHIP_H + CHIP_GAP;
    }
    y += GROUP_GAP - CHIP_GAP;
  }
  out.push(`</g>`);

  // Arrow to the next panel on the left: what this panel feeds.
  if (i < panels.length - 1) {
    const axFrom = x - GAP + 3; // right edge of the panel on the left
    const axTo = x - 3; // left edge of this panel: the arrow points here
    const ay = PANEL_TOP + Math.min(h, heights[i + 1]) * 0.42;
    out.push(`<line x1="${axFrom}" y1="${ay}" x2="${axTo}" y2="${ay}" stroke="${C.gold}" stroke-width="2" opacity=".55" marker-end="url(#arrow)"/>`);
  }
});

out.push(`<g>
  <rect x="${legendX}" y="${legendY}" width="${legendW}" height="${legendH}" rx="16" fill="${C.nightSoft}" stroke="${C.line}" stroke-width="1.4"/>
  <text x="${legendX + legendW - LEGEND_PAD - 22}" y="${legendY + 34}" font-size="17" font-weight="700" fill="${C.gold}" text-anchor="end">إزاي تقرا الخريطة</text>
  <text x="${legendX + legendW - LEGEND_PAD - 22}" y="${legendY + 58}" font-size="14" fill="${C.muted}" text-anchor="end">${esc(legendSub)}</text>`);
legendLines.forEach((line, i) => {
  const ly = legendY + LEGEND_HEAD + i * LEGEND_STEP;
  out.push(`<circle cx="${legendX + legendW - LEGEND_PAD - 8}" cy="${ly - 5}" r="4" fill="${C.gold}" opacity=".8"/>`);
  out.push(`<text x="${legendX + legendW - LEGEND_PAD - 22}" y="${ly}" font-size="15.5" fill="${C.cream}" text-anchor="end">${esc(line)}</text>`);
});
out.push(`</g>`);

const fy = Math.max(PANEL_TOP + maxH, legendY + legendH) + 46;
out.push(`<g text-anchor="middle">
  <text x="${W / 2}" y="${fy}" font-size="14" fill="${C.muted}" opacity=".75">الخريطة مولّدة من سكربت في الريبو، والألوان والخطوط من ملف الهوية</text>
</g>`);

out.push('</svg>');

mkdirSync(join(ROOT, 'docs'), { recursive: true });
writeFileSync(join(ROOT, 'docs/repo-map.svg'), out.join('\n') + '\n', 'utf8');
console.log('docs/repo-map.svg written:', W + 'x' + H);
