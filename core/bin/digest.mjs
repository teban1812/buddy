#!/usr/bin/env node
// usage: digest.mjs [--repo <dir>] [--since <ISO time>] [--now <ISO time>] [--stale-minutes N] [--mark] [--json]
// What changed since the Product Owner last looked. The PO cannot be notified when absent (R65), so this is the answer to
// "how are things going?". It reads only; with --mark it then records `now` as the last look (.buddy/last-looked). Without --since it starts from that mark.
// example: buddy digest --mark
import { digest, digestText, writeMark } from '../src/digest.mjs';
import { sayScanOnce } from '../src/board.mjs';
import { refreshIndex } from '../src/index.mjs';
import { libraryNews, buddyNews } from '../src/libupdate.mjs';
import { startCheck } from '../src/versioncheck.mjs';
import { buddyVersion } from '../src/feedback.mjs';
import { dailyModelNotice } from '../src/tools.mjs';
import { buddyDir } from '../src/gitdir.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const a = process.argv.slice(2); const o = {}; for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) { const k = a[i].slice(2); o[k] = ['json', 'mark'].includes(k) ? true : a[++i]; }
const T = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/; const now = o.now || new Date().toISOString().slice(0, 19) + 'Z'; const repo = o.repo || process.cwd();
for (const [k, v] of [['--now', now], ['--since', o.since]]) if (v && !T.test(v)) { console.error(`${k} must look like 2026-10-31T18:00:00Z`); process.exit(2); }
try {
  const { index } = refreshIndex(repo);   // the index of the records, rebuilt from what changed and left up to date (R138, R148)
  const d = digest(repo, now, { index, since: o.since, staleMinutes: o['stale-minutes'] ? Number(o['stale-minutes']) : undefined });
  const later = kind => () => startCheck(repo, kind, now);   // asked in a process of their own: the digest says what is already known and never waits
  d.library = libraryNews(repo, now, undefined, false, later('library'));   // a newer version of the project's library, asked at most once a day (update-from-library)
  d.buddy = buddyNews(repo, buddyVersion(fileURLToPath(new URL('../.claude-plugin/plugin.json', import.meta.url))), now, undefined, false, later('buddy'));   // behind the latest published release, asked at most once a day
  d.new_models = dailyModelNotice(path.join(buddyDir(repo), 'models-check.json'), now);   // unseen Antigravity model family (R373), asked at most once a day; seeds silently on first run
  if (!o.json) sayScanOnce(repo, d);
  console.log(o.json ? JSON.stringify(d, null, 1) : digestText(d).trimEnd());
  if (o.mark) writeMark(repo, now);
} catch (e) { console.error(`refused: ${e.message}`); process.exit(1); }
