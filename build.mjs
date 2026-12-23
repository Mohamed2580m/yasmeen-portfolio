#!/usr/bin/env node
/**
 * Yasmeen portfolio builder - zero dependencies.
 *
 * Reads the editable content in content/sections/*.json, renders the section
 * markup, and writes the complete static site to dist/.
 * Run: node build.mjs
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const DIST = join(ROOT, 'dist');
const CONTENT_DIR = join(ROOT, 'content', 'sections');

const STATIC = ['assets', 'style.css', 'script.js', 'site.webmanifest', '.nojekyll'];

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pad2 = (n) => String(n).padStart(2, '0');
// Media paths are stored relative to the site root; Pages serves the site from
// /<repo>/, so a leading slash would break every uploaded image.
const rel = (p) => String(p || '').trim().replace(/^\/+/, '');

/** Read intrinsic pixel size from PNG / JPEG / WebP headers. */
function imageSize(file) {
  try {
    const b = readFileSync(file);
    if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
      let i = 2;
      while (i < b.length - 9) {
        if (b[i] !== 0xff) { i++; continue; }
        const m = b[i + 1];
        const len = b.readUInt16BE(i + 2);
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
          return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
        }
        i += 2 + len;
      }
    }
    if (b.length > 30 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
      const fmt = b.toString('ascii', 12, 16);
      if (fmt === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
      if (fmt === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    }
  } catch { /* missing file: fall through */ }
  return null;
}

const ROW_OF = { half: 2, third: 3, band: 2 };

function figure(photo, indent, num, isLead) {
  const p = ' '.repeat(indent);
  const size = photo.size || 'half';
  const isRender = size === 'render';
  const figCls = isRender
    ? 'render reveal'
    : ['sheet', size === 'full' ? 'sheet--wide' : '', size === 'band' ? 'sheet--band' : '', isLead ? 'sheet--lead' : '', 'reveal']
      .filter(Boolean).join(' ');
  const kind = isRender ? 'render' : 'sheet';
  const image = rel(photo.image);
  const zoom = rel(photo.zoom) || image;
  const name = esc(photo.name);
  const aria = esc(photo.ariaLabel || `Enlarge: ${String(photo.name || '').toLowerCase()}`);
  const cap = `${pad2(num)} \u2014 ${esc(photo.caption || photo.name)}`;
  const dims = photo.width && photo.height ? { w: photo.width, h: photo.height } : (imageSize(join(ROOT, image)) || {});
  const maxW = photo.maxWidth || dims.w;
  const imgAttrs = [
    `src="${esc(image)}"`,
    `alt="${esc(photo.alt)}"`,
    dims.w ? `width="${dims.w}"` : '',
    dims.h ? `height="${dims.h}"` : '',
    'loading="lazy"', 'decoding="async"',
    maxW ? `style="max-width:${maxW}px"` : '',
  ].filter(Boolean).join(' ');

  const picture = photo.srcset
    ? [`${p}    <picture>`,
       `${p}      <source type="image/webp" srcset="${esc(photo.srcset)}" sizes="${esc(photo.sizes || '100vw')}">`,
       `${p}      <img ${imgAttrs} />`,
       `${p}    </picture>`]
    : [`${p}    <img ${imgAttrs} />`];

  const lines = [
    `${p}<figure class="${figCls}">`,
    `${p}  <button class="${kind}__fig" type="button" data-full="${esc(zoom)}" data-cap="${cap}" aria-label="${aria}">`,
    ...picture,
    `${p}  </button>`,
    `${p}  <figcaption class="${kind}__cap">`,
    `${p}    <span class="${kind}__no">${pad2(num)}</span>`,
    `${p}    <span class="${kind}__name">${name}</span>`,
  ];
  if (!isRender && photo.scale) lines.push(`${p}    <span class="sheet__scale">${esc(photo.scale)}</span>`);
  lines.push(`${p}  </figcaption>`);

  if (!isRender && Array.isArray(photo.legend) && photo.legend.length) {
    const cols = photo.legend.length > 6 ? ' legend--cols' : '';
    lines.push(`${p}  <ul class="legend${cols}">`);
    photo.legend.forEach((item, i) => {
      lines.push(`${p}    <li><span class="legend__n">${pad2(i + 1)}</span>${esc(item)}</li>`);
    });
    lines.push(`${p}  </ul>`);
  }
  lines.push(`${p}</figure>`);
  return lines.join('\n');
}

/** Lay photos out in rows: consecutive items that share a row size are wrapped together. */
function figures(photos, indent, numbers, leadFirst = false) {
  const out = [];
  let i = 0;
  while (i < photos.length) {
    const row = ROW_OF[photos[i].size || 'half'] || 1;
    if (row > 1) {
      const run = [];
      while (run.length < row && i < photos.length && (ROW_OF[photos[i].size || 'half'] || 1) === row) { run.push(photos[i]); i++; }
      const p = ' '.repeat(indent);
      out.push(`${p}<div class="sheet-row sheet-row--${row}">`);
      run.forEach((ph) => out.push(figure(ph, indent + 2, numbers.get(ph))));
      out.push(`${p}</div>`);
    } else {
      out.push(figure(photos[i], indent, numbers.get(photos[i]), leadFirst && out.length === 0));
      i++;
    }
  }
  return out.join('\n');
}

function sectionHead(section) {
  const id = esc(section.id);
  const hid = esc(section.headingId || `${section.id}-title`);
  const order = Number(section.order) || 1;
  return [
    '  <section class="project" id="' + id + '" aria-labelledby="' + hid + '">',
    '    <div class="wrap">',
    '      <header class="sec-head sec-head--sub">',
    `        <p class="sec-head__eyebrow reveal">${esc(section.name)}</p>`,
    `        <span class="sec-head__meta reveal" style="--d:.08s">${pad2(order)} &mdash; Selected work</span>`,
    `        <h2 class="sec-head__title sec-head__title--sub reveal" id="${hid}" style="--d:.04s">${esc(section.name)}</h2>`,
    '        <span class="sec-head__rule reveal" aria-hidden="true"></span>',
    '      </header>',
  ];
}

function projectMeta(project, delayTitle, delayFacts) {
  const sub = project.subtitle || [project.location, project.year].filter(Boolean).join(' \u2014 ');
  const lines = [
    '      <div class="grad__meta">',
    `        <div class="grad__title-block reveal"${delayTitle ? ' style="--d:.12s"' : ''}>`,
    `          <h3 class="grad__title">${esc(project.title)}</h3>`,
  ];
  if (sub) lines.push(`          <p class="grad__sub">${esc(sub)}</p>`);
  lines.push('        </div>');
  if (project.badge || project.description) {
    lines.push(`        <div class="grad__facts reveal"${delayFacts ? ' style="--d:.16s"' : ''}>`);
    if (project.badge) lines.push(`          <span class="badge badge--lg">${esc(project.badge)}</span>`);
    if (project.description) lines.push(`          <p class="grad__note">${esc(project.description)}</p>`);
    lines.push('        </div>');
  }
  lines.push('      </div>');
  return lines.join('\n');
}

function renderFeature(section) {
  const out = sectionHead(section);
  const projects = section.projects || [];
  if (!projects.length) return null;
  const project = projects[0];
  const photos = (project.photos || []).filter((p) => p && (p.image || p.zoom));
  const numbers = new Map(photos.map((p, i) => [p, i + 1]));

  const lead = photos.filter((p) => !p.group);
  const groups = [];
  photos.filter((p) => p.group).forEach((p) => {
    const last = groups[groups.length - 1];
    if (last && last.label === p.group) last.items.push(p);
    else groups.push({ label: p.group, items: [p] });
  });

  if (lead.length) out.push('', figures(lead, 6, numbers, true));
  out.push('', projectMeta(project, true, true));

  const inline = groups.filter((g) => !g.items.every((p) => (p.size || '') === 'render'));
  const bleed = groups.filter((g) => g.items.every((p) => (p.size || '') === 'render'));

  inline.forEach((g, gi) => {
    out.push('', '      <div class="grad__group">');
    out.push(`        <div class="grad__group-head reveal"${gi === 0 ? ' style="--d:.18s"' : ''}>`);
    out.push(`          <h4 class="blk__label">${esc(g.label)}</h4>`);
    const note = g.items[0].groupNote || `${g.items.length} ${g.items.length === 1 ? 'photo' : 'photos'}`;
    out.push(`          <span class="grad__count">${esc(note)}</span>`);
    out.push('        </div>');
    out.push('', figures(g.items, 8, numbers));
    out.push('      </div>');
  });

  out.push('    </div>');
  bleed.forEach((g) => {
    out.push('', '    <div class="grad__renders">', '      <div class="wrap">');
    out.push('        <div class="grad__group-head reveal">');
    out.push(`          <h4 class="blk__label">${esc(g.label)}</h4>`);
    const note = g.items[0].groupNote || `${g.items.length} ${g.items.length === 1 ? 'photo' : 'photos'}`;
    out.push(`          <span class="grad__count">${esc(note)}</span>`);
    out.push('        </div>', '      </div>');
    out.push(figures(g.items, 6, numbers));
    out.push('    </div>');
  });
  out.push('  </section>');
  return out.join('\n');
}

function renderGallery(section) {
  const projects = (section.projects || []).filter((p) => p && (p.title || p.cover || (p.photos || []).length));
  const out = sectionHead(section);
  if (section.intro) out.push('', `      <p class="contact__lead reveal" style="--d:.10s">${esc(section.intro)}</p>`);
  // An empty section still renders, with the site's own placeholder plate, so the
  // nav links land on a real section and the panel fills it with the first photo.
  if (!projects.length) {
    out.push('', '      <div class="plate reveal" style="aspect-ratio:3 / 1;width:100%;margin-top:clamp(28px,3.2vw,52px)">',
      `        <span class="plate__hint">${esc(section.emptyNote || 'Photos to be added')}</span>`,
      '      </div>', '    </div>', '  </section>');
    return out.join('\n');
  }
  let n = 0;
  projects.forEach((project) => {
    out.push('', projectMeta(project, true, true));
    const photos = (project.photos || []).filter((p) => p && (p.image || p.zoom));
    // The cover is the lead image; skip it when it is also one of the photos.
    if (project.cover && !photos.some((p) => rel(p.image) === rel(project.cover))) {
      const cover = { name: project.title, image: project.cover, alt: project.title, size: 'full' };
      out.push('', figure(cover, 6, ++n, true));
    }
    const numbers = new Map();
    photos.forEach((p) => numbers.set(p, ++n));
    if (photos.length) out.push('', figures(photos, 6, numbers));
  });
  out.push('    </div>', '  </section>');
  return out.join('\n');
}

// ---------------------------------------------------------------- main
const sections = readdirSync(CONTENT_DIR)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(CONTENT_DIR, f), 'utf8')))
  .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

const rendered = sections
  .map((s) => (s.layout === 'gallery' ? renderGallery(s) : renderFeature(s)))
  .filter(Boolean);

const totalPhotos = sections.reduce(
  (sum, s) => sum + (s.projects || []).reduce((n, p) => n + (p.photos || []).filter((x) => x && (x.image || x.zoom)).length, 0), 0);

const template = readFileSync(join(ROOT, 'src', 'template.html'), 'utf8');
const html = template
  .replace('<!--SECTIONS-->', rendered.join('\n\n'))
  .replace('{{TOTAL}}', pad2(totalPhotos));

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });
writeFileSync(join(DIST, 'index.html'), html);

for (const entry of STATIC) {
  const from = join(ROOT, entry);
  if (!existsSync(from)) continue;
  cpSync(from, join(DIST, entry), { recursive: statSync(from).isDirectory() });
}

console.log(`built dist/index.html - ${sections.length} sections, ${totalPhotos} photos, ${html.length} bytes`);
