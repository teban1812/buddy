// The links of a markdown text to files (check-documentation-links): what the suite checks in this repository, and what publishing checks
// in the public copy. A link is `[text](target)` or a reference `[id]: target`; not checked are links inside code (a fenced block or an
// inline code span), to web pages (any scheme, such as https: or mailto:) and to an anchor only (`#section`). Web pages are never fetched.
import path from 'node:path';

const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const INLINE = /!?\[(?:[^\]\\]|\\.)*\]\(\s*(<[^>]*>|[^\s)]+)(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g;
const REF = /^ {0,3}\[[^\]]+\]:\s*(<[^>]*>|\S+)/;
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

// [{ line, target }]: the file path each link names (its anchor and query cut, %-escapes decoded), in the order they appear.
export function linksIn(text) {
  const out = []; let fence = null;
  text.split(/\r?\n/).forEach((l, k) => {
    const f = FENCE.exec(l);
    if (fence) { if (f && f[1][0] === fence[0] && f[1].length >= fence.length) fence = null; return; }
    if (f) { fence = f[1]; return; }
    const bare = l.replace(/(`+)[\s\S]*?\1/g, m => ' '.repeat(m.length));   // inline code is not a link
    const found = [...bare.matchAll(INLINE)].map(m => m[1]); const r = REF.exec(bare); if (r) found.push(r[1]);
    for (let t of found) {
      t = t.replace(/^<|>$/g, '').trim(); if (!t || t.startsWith('#') || SCHEME.test(t)) continue;
      t = t.replace(/[#?].*$/, ''); try { t = decodeURIComponent(t); } catch { /* kept as written */ }
      if (t) out.push({ line: k + 1, target: t });
    }
  });
  return out;
}

// The file a link of `file` (a path from the repository's root, with /) points to, from the root; a leading / is the root itself.
export const resolveLink = (file, target) => path.posix.normalize(target.startsWith('/') ? target.slice(1) : path.posix.join(path.posix.dirname(file), target)).replace(/\/$/, '');

// Each link of the markdown files `files` (paths from `root`, with /) to a file that `exists` says is not there: [`file:line: what`].
export function brokenLinks(files, read, exists) {
  const bad = [];
  for (const f of files.filter(f => /\.md$/i.test(f))) for (const l of linksIn(read(f))) { const to = resolveLink(f, l.target); const why = exists(to); if (why !== true) bad.push(`${f}:${l.line}: the link to ${l.target} ${why || 'points to a file that does not exist'}`); }
  return bad;
}
