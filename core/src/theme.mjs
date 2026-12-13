// Theme CSS contrast measurement (WCAG 2.1/2.2 AA) and sample-page generation for `buddy verify theme`.
import fs from 'node:fs';
import path from 'node:path';

const clamp01 = x => Math.min(1, Math.max(0, x));
const NAMED = { white: { r: 1, g: 1, b: 1, a: 1 }, black: { r: 0, g: 0, b: 0, a: 1 }, transparent: { r: 0, g: 0, b: 0, a: 0 } };

function parseAlpha(s) {
  if (s == null) return 1;
  const t = s.trim();
  if (t.endsWith('%')) { const n = Number(t.slice(0, -1)); return Number.isFinite(n) ? clamp01(n / 100) : NaN; }
  const n = Number(t); return Number.isFinite(n) ? clamp01(n) : NaN;
}

function parseAngle(s) {
  const t = s.trim().toLowerCase();
  if (t === 'none') return 0;
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+))(deg|rad|grad|turn)?$/.exec(t);
  if (!m) return NaN;
  const v = Number(m[1]);
  return m[2] === 'rad' ? v * 180 / Math.PI : m[2] === 'grad' ? v * 0.9 : m[2] === 'turn' ? v * 360 : v;
}

function hslToRgb(h, s, l, a) {
  const hh = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((hh / 60) % 2 - 1)), m = l - c / 2;
  const [r, g, b] = hh < 60 ? [c, x, 0] : hh < 120 ? [x, c, 0] : hh < 180 ? [0, c, x] : hh < 240 ? [0, x, c] : hh < 300 ? [x, 0, c] : [c, 0, x];
  return { r: clamp01(r + m), g: clamp01(g + m), b: clamp01(b + m), a };
}

function oklchToRgb(L, C, H, a) {
  const rad = H * Math.PI / 180, aa = C * Math.cos(rad), bb = C * Math.sin(rad);
  const l_ = L + 0.3963377774 * aa + 0.2158037573 * bb;
  const m_ = L - 0.1055613458 * aa - 0.0638541728 * bb;
  const s_ = L - 0.0894841775 * aa - 1.2914855480 * bb;
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  const toSrgb = c => { const u = clamp01(c); return u <= 0.0031308 ? 12.92 * u : 1.055 * (u ** (1 / 2.4)) - 0.055; };
  return {
    r: toSrgb(+4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: toSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: toSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s),
    a,
  };
}

function splitArgs(body) {
  const [main, alpha] = body.split('/');
  const parts = main.includes(',') ? main.split(',').map(s => s.trim()).filter(Boolean) : main.trim().split(/\s+/).filter(Boolean);
  if (alpha !== undefined) return { parts, alpha: alpha.trim() };
  return parts.length === 4 ? { parts: parts.slice(0, 3), alpha: parts[3] } : { parts, alpha: null };
}

export function parseColor(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  if (NAMED[s]) return { ...NAMED[s] };
  if (s.startsWith('#')) {
    const h = s.slice(1);
    if (/^[0-9a-f]{3,4}$/.test(h)) return { r: parseInt(h[0] + h[0], 16) / 255, g: parseInt(h[1] + h[1], 16) / 255, b: parseInt(h[2] + h[2], 16) / 255, a: h.length === 4 ? parseInt(h[3] + h[3], 16) / 255 : 1 };
    if (/^[0-9a-f]{6}([0-9a-f]{2})?$/.test(h)) return { r: parseInt(h.slice(0, 2), 16) / 255, g: parseInt(h.slice(2, 4), 16) / 255, b: parseInt(h.slice(4, 6), 16) / 255, a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1 };
    return null;
  }
  const fn = /^(rgba?|hsla?|oklch)\(([^)]+)\)$/.exec(s);
  if (fn) {
    const [, kind, body] = fn;
    const { parts, alpha } = splitArgs(body);
    const a = parseAlpha(alpha);
    if (parts.length !== 3 || !Number.isFinite(a)) return null;
    if (kind === 'rgb' || kind === 'rgba') {
      const ch = parts.map(p => p.endsWith('%') ? Number(p.slice(0, -1)) / 100 : Number(p) / 255);
      return ch.every(Number.isFinite) ? { r: clamp01(ch[0]), g: clamp01(ch[1]), b: clamp01(ch[2]), a } : null;
    }
    if (kind === 'hsl' || kind === 'hsla') {
      const h = parseAngle(parts[0]), sat = parts[1].endsWith('%') ? Number(parts[1].slice(0, -1)) / 100 : NaN, lig = parts[2].endsWith('%') ? Number(parts[2].slice(0, -1)) / 100 : NaN;
      return Number.isFinite(h) && Number.isFinite(sat) && Number.isFinite(lig) ? hslToRgb(h, clamp01(sat), clamp01(lig), a) : null;
    }
    const L = parts[0].endsWith('%') ? Number(parts[0].slice(0, -1)) / 100 : Number(parts[0]);
    const C = parts[1].endsWith('%') ? Number(parts[1].slice(0, -1)) / 100 * 0.4 : Number(parts[1]);
    const H = parseAngle(parts[2]);
    return Number.isFinite(L) && Number.isFinite(C) && Number.isFinite(H) ? oklchToRgb(clamp01(L), Math.max(0, C), H, a) : null;
  }
  const bare = /^([+-]?(?:\d+\.?\d*|\.\d+))\s+([+-]?(?:\d+\.?\d*|\.\d+))%\s+([+-]?(?:\d+\.?\d*|\.\d+))%(?:\s*\/\s*(\S+))?$/.exec(s);
  if (bare) {
    const a = parseAlpha(bare[4]);
    return Number.isFinite(a) ? hslToRgb(Number(bare[1]), clamp01(Number(bare[2]) / 100), clamp01(Number(bare[3]) / 100), a) : null;
  }
  return null;
}

const composite = (fg, bg) => fg.a >= 1 ? fg : { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 };
const luminance = c => {
  const lin = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
};
export function contrastRatio(fg, bg) {
  const f = composite(fg, bg), l1 = luminance(f), l2 = luminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function parseThemeCss(css) {
  const topComment = /^\s*\/\*([\s\S]*?)\*\//.exec(css)?.[1]?.replace(/\s+/g, ' ').trim() || '';
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const light = {}, dark = {};
  let hasLight = false, hasDark = false, i = 0;
  while (i < clean.length) {
    const open = clean.indexOf('{', i);
    if (open < 0) break;
    const sel = clean.slice(i, open).trim();
    let depth = 1, j = open + 1;
    while (j < clean.length && depth > 0) { if (clean[j] === '{') depth++; else if (clean[j] === '}') depth--; j++; }
    const body = clean.slice(open + 1, j - 1);
    i = j;
    if (sel.startsWith('@')) continue;
    const sels = sel.split(',').map(s => s.trim());
    const isLight = sels.some(s => s === ':root');
    const isDark = sels.some(s => s === '.dark' || s === ':root.dark' || s === '[data-theme="dark"]' || s === ':root[data-theme="dark"]');
    if (!isLight && !isDark) continue;
    if (isLight) hasLight = true;
    if (isDark) hasDark = true;
    for (const m of body.matchAll(/(--[a-zA-Z0-9_-]+)\s*:\s*([^;]+);?/g)) {
      const k = m[1].trim(), v = m[2].trim();
      if (isLight) light[k] = v;
      if (isDark) dark[k] = v;
    }
  }
  return { comment: topComment, hasLight, hasDark, light, dark };
}

const PAIRS = [
  ['--foreground', '--background', 4.5, 'text'],
  ['--card-foreground', '--card', 4.5, 'text'],
  ['--popover-foreground', '--popover', 4.5, 'text'],
  ['--primary-foreground', '--primary', 4.5, 'text'],
  ['--secondary-foreground', '--secondary', 4.5, 'text'],
  ['--muted-foreground', '--muted', 4.5, 'text'],
  ['--muted-foreground', '--background', 4.5, 'text'],
  ['--muted-foreground', '--card', 4.5, 'text'],
  ['--accent-foreground', '--accent', 4.5, 'text'],
  ['--destructive-foreground', '--destructive', 4.5, 'text'],
  ['--sidebar-foreground', '--sidebar', 4.5, 'text'],
  ['--sidebar-primary-foreground', '--sidebar-primary', 4.5, 'text'],
  ['--sidebar-accent-foreground', '--sidebar-accent', 4.5, 'text'],
  ['--destructive', '--background', 4.5, 'state'],
  ['--destructive', '--card', 4.5, 'state'],
  ...['--success', '--warning', '--info', '--danger'].flatMap(s => [
    [s, '--background', 4.5, 'state'], [s, '--card', 4.5, 'state'], [`${s}-foreground`, s, 4.5, 'state'],
  ]),
  ['--border', '--background', 3.0, 'ui'],
  ['--border', '--card', 3.0, 'ui'],
  ['--input', '--background', 3.0, 'ui'],
  ['--input', '--card', 3.0, 'ui'],
  ['--ring', '--background', 3.0, 'focus'],
  ['--ring', '--card', 3.0, 'focus'],
  ['--sidebar-border', '--sidebar', 3.0, 'ui'],
  ['--sidebar-ring', '--sidebar', 3.0, 'focus'],
];

function resolveToken(tokens, name, seen = new Set()) {
  const raw = tokens[name];
  if (!raw || seen.has(name)) return null;
  const m = /^var\(\s*(--[a-zA-Z0-9_-]+)\s*(?:,\s*([^)]+))?\)$/.exec(raw.trim());
  if (!m) return raw.trim();
  seen.add(name);
  return resolveToken(tokens, m[1], seen) ?? (m[2]?.trim() || null);
}

export function measureTheme(css, file = '') {
  const parsed = parseThemeCss(css);
  const pairs = [], failures = [];
  const modes = [
    ['light', parsed.hasLight, parsed.light, NAMED.white],
    ['dark', parsed.hasDark, { ...parsed.light, ...parsed.dark }, NAMED.black],
  ];
  for (const [mode, present, tokens, fallbackBg] of modes) {
    if (!present) { failures.push({ file, mode, pair: mode === 'light' ? ':root' : '.dark', reason: `missing ${mode === 'light' ? ':root' : '.dark'} block` }); continue; }
    const baseBg = parseColor(resolveToken(tokens, '--background') || '') || fallbackBg;
    for (const [fgName, bgName, min, kind] of PAIRS) {
      if (!(fgName in tokens) || !(bgName in tokens)) continue;
      const fgRaw = resolveToken(tokens, fgName), bgRaw = resolveToken(tokens, bgName);
      const fg = parseColor(fgRaw), bg = parseColor(bgRaw);
      const pair = `${fgName} on ${bgName}`;
      if (!fg || !bg) {
        failures.push({ file, mode, pair, kind, min, reason: `unparseable colour (${!fg ? `${fgName}: ${fgRaw}` : `${bgName}: ${bgRaw}`})` });
        continue;
      }
      const bgSolid = bg.a < 1 ? composite(bg, baseBg) : bg;
      const ratio = Math.round(contrastRatio(fg, bgSolid) * 100) / 100;
      const entry = { file, mode, pair, fg: fgName, bg: bgName, kind, ratio, min, pass: ratio >= min };
      pairs.push(entry);
      if (!entry.pass) failures.push(entry);
    }
  }
  if (parsed.hasLight && parsed.hasDark && !pairs.length && !failures.length) {
    failures.push({ file, mode: 'light', pair: 'tokens', reason: 'no measurable colour pairs found' });
  }
  return { file, pairs, failures };
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// The sample is one application screen, so the owner chooses a theme by seeing it on what they will use. It links the theme's CSS and nothing else; its colours are the
// theme's variables, with a fallback for those a theme may not have (--success, --warning, --destructive-foreground, --sidebar-*). Its finish is the theme's too:
// the traits a theme may set (--card-radius, --card-shadow, --page-background, --header-*, --current-*, --selected-*, --focus-outline and the like, each read in the
// styles below) fall back to the plain look, so a theme that sets none looks the same as ever. Its artwork, images drawn at their own size, goes in the
// empty state (--empty-art, over the text) at the foot of the navigation (--nav-foot-art, from its bottom left corner) and along the right of the top bar (--nav-bar-art).
// The owner chooses the navigation's shape too: at the side, or a bar across the top and, to be read where it is seen, goes before the header.
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const NAV = [
  ['Work', [['Orders', 'M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5'], ['Shipments', 'M3 6h11v10H3zM14 10h4l3 3v3h-7'], ['Inventory', 'M4 8h16v12H4zM3 4h18v4H3zM10 12h4']]],
  ['Directory', [['Customers', 'M12 4a4 4 0 110 8 4 4 0 010-8zM4 20c0-3 4-5 8-5s8 2 8 5'], ['Reports', 'M4 20V10M10 20V4M16 20v-7M22 20H2']]],
];
const ORDERS = [
  [1048, 'Northwind Traders', 'Pending', '28 Dec', '$4,820.00'], [1047, 'Contoso Foods', 'Shipped', '27 Dec', '$1,275.50'], [1046, 'Fabrikam', 'Shipped', '26 Dec', '$9,310.00'],
  [1045, 'Tailspin Toys', 'Delayed', '21 Dec', '$640.00'], [1044, 'Adventure Works', 'Pending', '30 Dec', '$2,188.00'], [1043, 'Wide World Importers', 'Shipped', '23 Dec', '$15,400.00'],
];

function samplePage(first, opts) {
  const nav = NAV.map(([group, items]) => `<p class="label">${group}</p>${items.map(([name, d]) => `<button type="button" class="item"${name === 'Orders' ? ' aria-current="page"' : ''}>${icon(d)}<span>${name}</span></button>`).join('')}`).join('\n');
  const rows = ORDERS.map(([id, customer, status, due, total], i) => `<tr data-status="${status}" data-due="${due}" data-total="${total}"${i ? '' : ' class="selected"'}><td><button type="button" class="pick" aria-pressed="${!i}">#${id}</button></td><td class="customer">${customer}</td><td><span class="chip"><i></i><span class="state">${status}</span></span></td><td class="wide">${due}</td><td class="num">${total}</td></tr>`).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Theme sample</title>
<link id="theme-css" rel="stylesheet" href="${esc(first.href)}">
<style>
*{box-sizing:border-box;margin:0;padding:0}
html.dark{color-scheme:dark}
body{font:var(--text-size,14px)/1.45 var(--font-sans,system-ui,-apple-system,sans-serif);background:var(--page-background,var(--background));color:var(--foreground);display:grid;grid-template:"nav head head" auto "nav main detail" 1fr/220px minmax(0,1fr) 288px;min-height:100vh}
h1,h2{font-family:var(--font-heading,var(--font-sans,system-ui,sans-serif));font-size:var(--heading-size,17px);font-weight:var(--heading-weight,700);letter-spacing:var(--heading-tracking,normal);line-height:1.3}
h2{font-size:var(--subheading-size,15px)}
::selection{background:var(--accent);color:var(--accent-foreground)}
[hidden]{display:none!important}
svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;flex:none}
button,input,select{font:inherit;color:inherit}
.btn,input:not([type=checkbox]),select{height:var(--control-height,2.25rem);border-radius:var(--control-radius,var(--radius,.5rem));border:1px solid var(--input,var(--border));background:var(--background);color:var(--foreground);padding:0 var(--control-padding,.75rem);min-width:0;max-width:100%}
input:not([type=checkbox]),select{background:var(--field-background,var(--background));box-shadow:var(--field-shadow,none)}
input::placeholder{color:var(--muted-foreground);opacity:1}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:.4rem;border-color:var(--border);background:var(--button-background,var(--background));box-shadow:var(--button-shadow,none);font-weight:var(--button-weight,400);cursor:pointer;white-space:nowrap;transition:var(--control-transition,none)}
.btn:hover{background:var(--button-hover-background,var(--accent));color:var(--accent-foreground)}
.btn:disabled{opacity:.5;cursor:default}
#mode-toggle[aria-pressed=true]{background:var(--accent);color:var(--accent-foreground);border-color:var(--ring)}
.btn.primary{background:var(--primary-background,var(--primary));color:var(--primary-foreground);border-color:var(--primary);box-shadow:var(--primary-shadow,var(--button-shadow,none))}
.btn.secondary{background:var(--secondary);color:var(--secondary-foreground);border-color:transparent}
.btn.destructive{background:var(--destructive);color:var(--destructive-foreground,#fff);border-color:var(--destructive)}
.btn.primary:hover:enabled,.btn.secondary:hover,.btn.destructive:hover{filter:brightness(1.08)}
:focus-visible{outline:var(--focus-outline,3px solid var(--ring));outline-offset:var(--focus-offset,1px)}
nav{grid-area:nav;background:var(--nav-foot-art,none) left bottom no-repeat,var(--nav-background,var(--sidebar,var(--card)));color:var(--sidebar-foreground,var(--foreground));border-right:1px solid var(--sidebar-border,var(--border));padding:.75rem .6rem;display:flex;flex-direction:column;gap:.15rem}
nav :focus-visible{outline-color:var(--sidebar-ring,var(--ring))}
.brand{display:flex;align-items:center;gap:.5rem;padding:.15rem .5rem .5rem;font-weight:600}
.mark{width:24px;height:24px;border-radius:var(--mark-radius,calc(var(--radius,.5rem)*.75));background:var(--sidebar-primary,var(--primary));color:var(--sidebar-primary-foreground,var(--primary-foreground));display:grid;place-items:center}
.label{font-size:11px;font-weight:600;text-transform:var(--group-case,none);letter-spacing:var(--group-tracking,normal);opacity:.75;padding:.75rem .5rem .25rem}
.item{display:flex;align-items:center;gap:.5rem;padding:.4rem .5rem;border:0;border-radius:var(--item-radius,var(--radius,.5rem));background:none;text-align:left;cursor:pointer;transition:var(--control-transition,none)}
.item:hover{background:var(--sidebar-accent,var(--accent));color:var(--sidebar-accent-foreground,var(--accent-foreground))}
.item[aria-current]{background:var(--current-background,var(--sidebar-primary,var(--primary)));color:var(--current-foreground,var(--sidebar-primary-foreground,var(--primary-foreground)));box-shadow:var(--current-shadow,none);font-weight:var(--current-weight,600)}
.item[aria-current] svg{color:var(--current-icon,currentColor)}
header{grid-area:head;background:var(--header-background,transparent);backdrop-filter:var(--header-backdrop,none);border-bottom:1px solid var(--header-border,var(--border));box-shadow:var(--header-shadow,none);padding:.6rem 1rem;display:flex;flex-direction:column;gap:.6rem}
.bar{display:flex;flex-wrap:wrap;align-items:center;gap:.6rem}
.grow{flex:1}
.muted{color:var(--muted-foreground);font-size:13px}
.views{display:inline-flex;flex-wrap:wrap;gap:3px;padding:3px;background:var(--tabs-background,var(--muted));border-radius:var(--control-radius,var(--radius,.5rem))}
.views button{border:0;background:none;color:var(--muted-foreground);padding:.2rem .7rem;border-radius:var(--tab-radius,calc(var(--radius,.5rem)*.8));cursor:pointer}
.views button[aria-pressed=true]{background:var(--tab-selected-background,var(--card));color:var(--tab-selected-foreground,var(--card-foreground));box-shadow:var(--tab-selected-shadow,0 1px 3px rgb(0 0 0/.18));font-weight:600}
main{grid-area:main;padding:1rem;display:flex;flex-direction:column;gap:1rem;min-width:0}
aside{grid-area:detail;padding:1rem 1rem 1rem 0;display:flex;flex-direction:column;gap:1rem;min-width:0}
.card{background:var(--card-background,var(--card));color:var(--card-foreground);border:1px solid var(--card-border,var(--border));border-radius:var(--card-radius,var(--radius,.5rem));box-shadow:var(--card-shadow,0 2px 8px rgb(0 0 0/.07));padding:1rem}
.scroll{overflow-x:auto;padding:.35rem}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
th{text-align:left;font-size:11px;font-weight:600;color:var(--muted-foreground);text-transform:var(--th-case,none);letter-spacing:var(--th-tracking,normal);padding:.45rem .6rem;border-bottom:1px solid var(--border)}
th+th{box-shadow:var(--th-divider,none)}
td{padding:.45rem .6rem;border-bottom:1px solid var(--border)}
tbody tr{cursor:pointer}
tbody tr:nth-child(even){background:var(--row-stripe,transparent)}
tbody tr:hover{background:var(--row-hover,var(--muted))}
tbody tr.selected{background:var(--selected-background,var(--primary));color:var(--selected-foreground,var(--primary-foreground))}
tr.selected td:first-child{box-shadow:var(--selected-shadow,none)}
.pick{border:0;background:none;cursor:pointer;font-weight:600;padding:.1rem .25rem;border-radius:4px}
.selected .pick:focus-visible{outline-color:currentColor}
.num{text-align:right}
.chip{display:inline-flex;align-items:center;gap:.4rem;white-space:nowrap;background:var(--chip-background,transparent);padding:var(--chip-padding,0);border-radius:999px}
.chip i{width:8px;height:8px;border-radius:var(--dot-radius,50%);background:var(--muted-foreground)}
[data-status=Pending] .chip i{background:var(--warning,var(--muted-foreground))}
[data-status=Shipped] .chip i{background:var(--success,var(--primary))}
[data-status=Delayed] .chip i{background:var(--destructive)}
tr.selected .chip i{background:var(--selected-dot,var(--primary-foreground))}
.empty{padding:2rem 1rem;text-align:center}
.empty::before{content:var(--empty-art,none);display:block;margin:0 auto .5rem}
.fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:.75rem;margin:.75rem 0}
label{display:flex;flex-direction:column;gap:.25rem;font-size:13px}
.theme{flex-direction:row;align-items:center;gap:.5rem}
.check{flex-direction:row;align-items:center;gap:.5rem;align-self:end;height:var(--control-height,2.25rem)}
input[type=checkbox]{width:1.1rem;height:1.1rem;accent-color:var(--primary)}
input[aria-invalid=true]{border-color:var(--destructive)}
.error{color:var(--destructive);font-size:12px}
dl div{display:flex;justify-content:space-between;gap:.75rem;padding:.45rem 0;border-bottom:1px solid var(--border)}
dt{color:var(--muted-foreground)}
dd{text-align:right}
dialog{margin:0 auto;top:0;width:min(420px,calc(100% - 2rem));background:var(--popover,var(--card));color:var(--popover-foreground,var(--foreground));border:1px solid var(--border);border-top:0;border-radius:0 0 var(--dialog-radius,var(--radius,.5rem)) var(--dialog-radius,var(--radius,.5rem));box-shadow:var(--dialog-shadow,0 18px 50px rgb(0 0 0/.35));padding:1.25rem}
dialog[open]{animation:sheet .2s ease-out}
@keyframes sheet{from{transform:translateY(-100%)}}
dialog::backdrop{background:rgb(0 0 0/.35)}
dialog p{margin:.5rem 0 1rem}
body.top{grid-template:"nav nav" auto "head head" auto "main detail" 1fr/minmax(0,1fr) 288px}
body.top nav{flex-direction:row;flex-wrap:wrap;align-items:center;border-right:0;border-bottom:1px solid var(--sidebar-border,var(--border));background:var(--nav-background,var(--sidebar,var(--card)))}
body.top .brand{padding:.15rem .5rem}body.top .label{display:none}
body.top nav{position:relative;isolation:isolate}body.top nav::after{content:"";position:absolute;z-index:-1;pointer-events:none;inset:0 0 0 auto;width:min(55%,35rem);background:var(--nav-bar-art,none) right center repeat;-webkit-mask-image:linear-gradient(to left,#000 50%,transparent);mask-image:linear-gradient(to left,#000 50%,transparent)}
@media (max-width:1100px){body{grid-template:"nav head" auto "nav main" auto "nav detail" 1fr/200px minmax(0,1fr)}body.top{grid-template:"nav" auto "head" auto "main" auto "detail" 1fr/minmax(0,1fr)}aside{padding:0 1rem 1rem}}
@media (max-width:800px){body{display:flex;flex-direction:column}nav{order:1;flex-direction:row;flex-wrap:wrap;align-items:center;border-right:0;border-bottom:1px solid var(--sidebar-border,var(--border))}header{order:0}main{order:2}aside{order:3}body.top nav{order:-1}.brand{padding:.15rem .5rem}.label{display:none}.wide{display:none}th,td{padding-left:.3rem;padding-right:.3rem}.chip{padding:0;background:none}}
@media (max-width:800px),(forced-colors:active),(prefers-contrast:more){nav{background:var(--nav-background,var(--sidebar,var(--card)))}}
@media (forced-colors:active),(prefers-contrast:more){.empty::before{content:none}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
</style>
</head>
<body>
<header id="screen-head">
  <div class="bar">
    <h1 id="title">Orders</h1><span class="grow"></span>
    <label class="theme">Theme <select id="theme-pick">${opts}</select></label>
    <label class="theme">Navigation <select id="shape-pick" autocomplete="off"><option value="side">Side</option><option value="top">Top bar</option></select></label>
    <button type="button" class="btn" id="mode-toggle" aria-pressed="false">${icon('M20 14A8 8 0 0110 4a8 8 0 1010 10z')}Dark</button>
  </div>
  <p class="muted" id="theme-desc">${esc(first.desc)}</p>
  <div class="bar">
    <input type="search" id="search" placeholder="Search orders" aria-label="Search orders">
    <div class="views" role="group" aria-label="View"><button type="button" aria-pressed="true" data-view="">All</button><button type="button" aria-pressed="false" data-view="Pending">Pending</button><button type="button" aria-pressed="false" data-view="Shipped">Shipped</button><button type="button" aria-pressed="false" data-view="Delayed">Delayed</button></div>
    <span class="grow"></span>
    <button type="button" class="btn secondary" id="export">Export</button>
  </div>
</header>
<nav aria-label="Sections">
<div class="brand"><span class="mark">${icon('M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10')}</span>Supply Desk</div>
${nav}
</nav>
<main>
  <p class="muted" id="status" role="status">Sample data: nothing is saved.</p>
  <section class="card scroll" aria-label="Orders">
    <table>
      <thead><tr><th>Order</th><th>Customer</th><th>Status</th><th class="wide">Due</th><th class="num">Total</th></tr></thead>
      <tbody id="rows">
${rows}
      </tbody>
    </table>
    <p class="muted empty" id="empty" hidden>No orders match. Try another name or view.</p>
  </section>
  <form class="card" id="form" novalidate>
    <h2>New order</h2>
    <div class="fields">
      <label>Customer <input type="text" id="customer" autocomplete="off" aria-invalid="true" aria-describedby="customer-error"><span class="error" id="customer-error" role="alert">Enter the customer's name.</span></label>
      <label>Priority <select><option>Normal</option><option>Urgent</option></select></label>
      <label class="check"><input type="checkbox" checked> Notify the customer</label>
    </div>
    <div class="bar"><button type="submit" class="btn primary">Save order</button><button type="reset" class="btn">Reset</button></div>
  </form>
</main>
<aside aria-label="Selected order">
  <section class="card" id="detail">
    <h2 id="d-customer">${ORDERS[0][1]}</h2>
    <p class="muted">Order <span id="d-id">#${ORDERS[0][0]}</span></p>
    <dl><div><dt>Status</dt><dd id="d-status">${ORDERS[0][2]}</dd></div><div><dt>Due</dt><dd id="d-due">${ORDERS[0][3]}</dd></div><div><dt>Total</dt><dd id="d-total">${ORDERS[0][4]}</dd></div></dl>
    <div class="bar" style="margin-top:1rem"><button type="button" class="btn primary" id="ship">Mark shipped</button><button type="button" class="btn destructive" id="remove">Cancel order</button></div>
  </section>
  <p class="muted card" id="none" hidden>No order selected.</p>
</aside>
<dialog id="confirm" aria-labelledby="confirm-title">
  <form method="dialog">
    <h2 id="confirm-title">Cancel this order?</h2>
    <p>The order leaves the list. Reload the page to get it back.</p>
    <div class="bar"><span class="grow"></span><button class="btn">Keep it</button><button type="button" class="btn destructive" id="confirm-yes">Cancel order</button></div>
  </form>
</dialog>
<script>
const $ = id => document.getElementById(id), all = q => [...document.querySelectorAll(q)];
let selected = document.querySelector('#rows tr'), view = '';
function select(row) {
  selected = row;
  all('#rows tr').forEach(r => { r.classList.toggle('selected', r === row); r.querySelector('.pick').setAttribute('aria-pressed', r === row); });
  $('detail').hidden = !row; $('none').hidden = !!row;
  if (!row) return;
  $('d-id').textContent = row.querySelector('.pick').textContent;
  $('d-customer').textContent = row.querySelector('.customer').textContent;
  $('d-status').textContent = row.dataset.status; $('d-due').textContent = row.dataset.due; $('d-total').textContent = row.dataset.total;
  $('ship').disabled = row.dataset.status === 'Shipped';
}
function filter() {
  const q = $('search').value.trim().toLowerCase();
  all('#rows tr').forEach(r => { r.hidden = (view && r.dataset.status !== view) || !r.textContent.toLowerCase().includes(q); });
  const shown = all('#rows tr').filter(r => !r.hidden);
  $('empty').hidden = shown.length > 0;
  select(shown.includes(selected) ? selected : shown[0] || null);
}
$('rows').addEventListener('click', e => { const row = e.target.closest('tr'); if (row) select(row); });
$('search').addEventListener('input', filter);
all('.views button').forEach(b => b.addEventListener('click', () => { view = b.dataset.view; all('.views button').forEach(x => x.setAttribute('aria-pressed', x === b)); filter(); }));
all('.item').forEach(b => b.addEventListener('click', () => { all('.item').forEach(x => x.removeAttribute('aria-current')); b.setAttribute('aria-current', 'page'); $('title').textContent = b.textContent; }));
$('export').addEventListener('click', () => { $('status').textContent = 'Export is only shown: the sample writes no file.'; });
$('ship').addEventListener('click', () => {
  selected.dataset.status = 'Shipped'; selected.querySelector('.state').textContent = 'Shipped';
  $('status').textContent = 'Order marked shipped.';
  const row = selected; filter(); (row.hidden ? $('search') : row.querySelector('.pick')).focus();
});
$('remove').addEventListener('click', () => $('confirm').showModal());
$('confirm-yes').addEventListener('click', () => {
  $('confirm').close(); selected.remove(); filter(); $('status').textContent = 'Order cancelled.'; $('search').focus();
});
const invalid = bad => { $('customer').setAttribute('aria-invalid', bad); $('customer-error').hidden = !bad; };
$('form').addEventListener('submit', e => {
  e.preventDefault();
  const bad = !$('customer').value.trim(); invalid(bad);
  if (bad) $('customer').focus(); else $('status').textContent = 'Order saved (sample: nothing is kept).';
});
$('form').addEventListener('reset', () => invalid(true));
const pick = $('theme-pick'), link = $('theme-css'), desc = $('theme-desc');
pick.addEventListener('change', () => { link.href = pick.value; desc.textContent = pick.selectedOptions[0].dataset.desc || ''; });
$('shape-pick').addEventListener('change', e => {
  const top = e.target.value === 'top', nav = document.querySelector('nav');
  document.body.classList.toggle('top', top);
  if (top) document.body.prepend(nav); else $('screen-head').after(nav);
});
$('mode-toggle').addEventListener('click', e => { e.currentTarget.setAttribute('aria-pressed', document.documentElement.classList.toggle('dark')); });
</script>
</body>
</html>
`;
}

export function generateThemeSample(dir, outPath) {
  const absDir = path.resolve(dir), absOut = path.resolve(outPath);
  if (!fs.existsSync(absDir) || !fs.statSync(absDir).isDirectory()) throw new Error(`themes folder not found: ${dir}`);
  const cssFiles = fs.readdirSync(absDir).filter(f => f.endsWith('.css')).sort();
  if (!cssFiles.length) throw new Error(`no .css theme files found in ${dir}`);
  const themes = cssFiles.map(f => {
    const css = fs.readFileSync(path.join(absDir, f), 'utf8');
    const { comment } = parseThemeCss(css);
    const id = f.replace(/\.css$/, '');
    const colon = comment.indexOf(':');
    const name = colon > 0 && colon < 40 ? comment.slice(0, colon).trim() : id;
    const desc = colon > 0 && colon < 40 ? comment.slice(colon + 1).trim() : comment;
    const href = path.relative(path.dirname(absOut), path.join(absDir, f)).split(path.sep).join('/');
    return { id, name, desc, href };
  });
  const opts = themes.map(t => `<option value="${esc(t.href)}" data-desc="${esc(t.desc)}">${esc(t.name)}</option>`).join('');
  const html = samplePage(themes[0], opts);
  fs.mkdirSync(path.dirname(absOut), { recursive: true });
  fs.writeFileSync(absOut, html);
  return { out: absOut, themes };
}
