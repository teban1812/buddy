// The decisions of Buddy's own factory and whether each is built (R110): read from docs/requirements-log.md into the index (R138), each
// with its Built state and where. An orphan is a decision with no destination: not built and in no change of the backlog, or a state
// that does not say where (a backlog change that does not exist or was abandoned, a deferral without its reason, a supersession that
// names no decision). Buddy's own suite fails on one (core/test/decisions.test.mjs). Reads only; nothing here writes a record.
import fs from 'node:fs';
import path from 'node:path';
import { BUILT } from './index.mjs';
import { named } from './ids.mjs';
export { BUILT };

const OPEN_CHANGE = r => !r.change && r.status !== 'abandoned';
export function orphans(x) {
  const ids = new Set(x.decisions.map(d => d.id)); const changes = new Map(x.changes.filter(r => !r.change).map(r => [r.id, r]));
  const why = d => {
    if (!d.built) return 'it says nothing of whether it is built';
    if (!BUILT.includes(d.built)) return `"${d.built}" is not a state`;
    if (d.built === 'not built') return 'not built and in no change of the backlog';
    if (d.built === 'backlog') {   // one change, or several separated by commas
      const names = (d.where || '').split(/\s*,\s*/).filter(Boolean); if (!names.length) return 'no change named (none)';
      const missing = names.filter(n => !changes.get(n)); if (missing.length) return `no change named ${missing.join(', ')}`;
      const gone = names.map(n => changes.get(n)).find(c => !OPEN_CHANGE(c)); return gone ? `its change ${gone.id} was abandoned` : null;
    }
    if (d.built === 'superseded') { const by = d.where.match(/\b[RP]\d+\b/g) || []; return !by.length ? 'it does not name the decision that supersedes it' : by.some(i => !ids.has(i)) ? `no decision ${by.filter(i => !ids.has(i)).join(', ')}` : null; }
    if (d.built === 'not applicable') return null;
    return d.where ? null : d.built === 'deferred' ? 'deferred without its reason' : 'it does not say where';
  };
  return x.decisions.map(d => ({ id: d.id, title: d.title, built: d.built, why: why(d) })).filter(o => o.why);
}

// A decision's state follows its changes (derive-decision-state): one in the backlog whose named changes all exist and are accepted counts as
// built, without anyone editing the log. The index is not touched; a deferral, or a change abandoned or missing, is read as written (orphans).
export function derivedDecisions(x) {
  const changes = new Map(x.changes.filter(r => !r.change).map(r => [r.id, r]));
  return x.decisions.map(d => { const names = d.built === 'backlog' ? (d.where || '').split(/\s*,\s*/).filter(Boolean) : [];
    return names.length && names.every(n => changes.get(n)?.status === 'accepted') ? { ...d, built: 'built' } : d; });
}

// How many decisions are in each state; "not built yet" is what is decided and waits to be built (not built, or in the backlog).
export function decisionTotals(ds) {
  const t = { decided: ds.length }; for (const s of BUILT) t[s] = ds.filter(d => d.built === s).length;
  t.none = ds.filter(d => !d.built).length; t.not_built_yet = t['not built'] + t.backlog; return t;
}
export const decisionsLine = t => `Decisions: ${t.decided} decided, ${t.not_built_yet} not built yet, ${t.partly} partly built (buddy decisions --state "not built")`;
export const decisionsText = ds => (ds.length ? ds.map(d => `${d.id}  ${d.built ?? '(no state)'}  ${d.title}${d.where ? `  · ${d.where}` : ''}`).join('\n') : 'no decisions');

// The project's departures from `must` rules (R312): each accepted ADR that names a rule it departs from (`departs: ["<file>: <rule id>"]`) when the
// rule's zone in that file is must. A rule that cannot be found there is listed too, saying so, never lost. For the Standards Owner to review afterwards: nothing waits on them.
// One value of `--departs`: "<file>: <rule id>", the file inside the project (a Windows path is written with "/"). Returns { file, rule } or null when it is not that form.
export function parseDeparts(v) {
  const m = /^(.+?):\s+(\S+)$/.exec(String(v ?? '').trim().replace(/\\/g, '/')); if (!m) return null;
  const file = m[1].trim(); return file.startsWith('/') || /^[A-Za-z]:/.test(file) || file.split('/').includes('..') ? null : { file, rule: m[2] };
}
export function departures(repo, records = []) {
  const read = new Map(); const row = (file, id) => { if (!read.has(file)) { try { read.set(file, fs.readFileSync(path.join(repo, file), 'utf8')); } catch { read.set(file, ''); } }
    return new RegExp(`^\\|\\s*${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\|\\s*([a-z]+)\\s*\\|\\s*([^|]*?)\\s*\\|`, 'm').exec(read.get(file)); }; const zone = (file, id) => row(file, id)?.[1] ?? null;
  return records.filter(r => r.data.status === 'accepted').flatMap(r => (r.data.departs || []).map(d => { const p = parseDeparts(d); if (!p) return null; const { file, rule } = p; const z = zone(file, rule);
    return z && z !== 'must' ? null : { rule, ...(row(file, rule)?.[2] ? { text: row(file, rule)[2] } : {}), file, id: r.data.id, title: r.data.title, adr: r.file, ...(z ? {} : { missing: true }) }; })).filter(Boolean);
}
export const departuresHead = ds => `For the Standards Owner: departures from must rules (${ds.length})`;
export const departureText = x => `${x.rule} (${x.file}${x.missing ? ', rule not found' : ''}): ${named(x.title, x.id)}, ${x.adr}`;
