#!/usr/bin/env node
// usage: board.mjs [--repo <dir>] [--now <ISO time>] [--out board.html] [--json] [--check]
// The board and what is waiting for the owner, computed from the records only. `now` is a parameter so the same files give the same bytes.
// Those two are asked once a day in a process of their own that the board never waits for: it answers with what is already known, and a later board
// shows what was found. --check starts that check now, whatever the day's answer (the panels' button).
// example: buddy board --json
import fs from 'node:fs';
import { loadBoard, boardText, boardHtml, panelLanguage, sayScanOnce } from '../src/board.mjs';
import { boardMeasures, libraryNewsText, buddyNewsText } from '../src/digest.mjs';
import { refreshIndex } from '../src/index.mjs';
import { bringTools, bringReport } from '../src/toolfiles.mjs';
import { missingPanelReport } from '../src/tools.mjs';
import { libraryNews, libraryFollowed, buddyVersions, buddyBehind, installedBuddy } from '../src/libupdate.mjs';
import { startCheck, underWay } from '../src/versioncheck.mjs';
import { buddyVersion } from '../src/feedback.mjs';
import { fileURLToPath } from 'node:url';
const a = process.argv.slice(2); const o = {}; for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) { const k = a[i].slice(2); o[k] = ['json', 'check'].includes(k) ? true : a[++i]; }
const now = o.now || new Date().toISOString().slice(0, 19) + 'Z';
if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(now)) { console.error('--now must look like 2026-10-31T18:00:00Z'); process.exit(2); }
const repo = o.repo || process.cwd(); const { index } = refreshIndex(repo);   // the index of the records, rebuilt from what changed and left up to date (R138, R148)
const b = loadBoard(repo, now, { index, panelLang: panelLanguage() });
if (!o.out) {   // a newer Buddy and a newer version of the project's library (update-from-library): what is known, never waited for
  const later = kind => () => startCheck(repo, kind, now);
  const v = buddyVersions(repo, buddyVersion(fileURLToPath(new URL('../.claude-plugin/plugin.json', import.meta.url))), now, undefined, o.check, later('buddy'));
  b.version = underWay(repo, 'buddy') ? { ...v, checking: true } : v; b.buddy = buddyBehind(v, installedBuddy(repo));
  b.library = libraryNews(repo, now, undefined, o.check, later('library')); b.follows = libraryFollowed(repo, b.library, underWay(repo, 'library'));
}
if (!o.out && !o.json) sayScanOnce(repo, b);   // a project that never ran a security scan is told once
if (o.out) { fs.writeFileSync(o.out, boardHtml(b, boardMeasures(repo, b, index))); console.log(`wrote ${o.out}`); } else if (o.json) console.log(JSON.stringify(b, null, 1));
else console.log(boardText(b).trimEnd() + buddyNewsText(b.buddy) + libraryNewsText(b.library) + (o.check && (b.version.checking || b.follows?.checking) ? '\nBuddy is looking for new versions; a later board shows what he finds.' : '') + bringReport(bringTools(repo)) + missingPanelReport());   // picking the project up: a tool found here whose files are missing gets them (never over what exists)
