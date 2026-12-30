// `buddy suite`: runs the project's full test suite (`validate:full`, falling back to `validate`), with `--quick` only `validate`, or with
// `--deep` `validate:deep`, once on the code as it is, and keeps the result as evidence in .buddy/, where the check of a change (which then
// runs no tests on the same code), change acceptance and milestone acceptance find it. No reviewer, no scan: the tests alone (R173, R200, R239).
// A run during which the code changed is not kept: its result would be given to code that was never tested. A pass on code where the
// tests also failed is kept, and says that the check of a change will not use it (the rule is in evidence.mjs, X1).
// Where the project names parts (testParts), the quick level runs only those with no pass on their present code (runParts), here and in the check.
import path from 'node:path';
import { runValidate, inTurn, hasNpmScript, failedTestNames, readFailures, validateLimit } from './proc.mjs';
import { ensureBuddyDir } from './gitdir.mjs';
import { inputs as recordInputs } from './index.mjs';
import { codeHash, currentEnvironment, writeEvidence, failedOn, testParts, partCodes, partPasses, partsText, testedDocsNotes, FAST_TESTS, FULL_TESTS, DEEP_TESTS, TIMED_OUT } from './evidence.mjs';

// Runs, in order, the parts with no entry in `passes`, under one time limit for the sum; a failing part does not stop the others, so that what passes is
// kept. -> the result of a validate run, and `parts` (what the evidence keeps of each) and `reds` (the parts that failed, each with its failed tests).
export function runParts(repo, { parts, codes, passes = {}, by, now = () => new Date(), clock = Date.now, validate = runValidate, timeoutSec }) {
  const limit = validateLimit(timeoutSec); const t0 = clock(); const kept = {}; const reds = []; const said = []; let timedOut = false; let waitedMs = 0;
  for (const { name, run } of parts) {
    const code = codes[name];
    if (passes[name]) { kept[name] = { code, result: 'passed', ran: false, ...passes[name] }; continue; }
    const left = Math.ceil(limit - (clock() - t0 - waitedMs) / 1000);   // waiting for the turn is not testing
    if (timedOut || left <= 0) { timedOut = true; kept[name] = { code, result: 'not run', ran: false }; continue; }
    const r = validate(repo, { script: run, timeoutSec: left });
    waitedMs += r.waitedMs ?? 0;
    const result = r.timedOut ? 'stopped' : r.status === 0 ? 'passed' : 'failed'; const when = now().toISOString(); const output = (r.stdout || '') + (r.stderr || '');
    timedOut ||= !!r.timedOut; kept[name] = { code, result, ran: true, by, ...(result === 'passed' ? { passed_at: when } : result === 'failed' ? { failed_at: when } : {}) };
    if (result === 'failed') reds.push({ name, run, status: r.status, failed: r.failed ?? readFailures(output) });
    said.push({ bad: result !== 'passed', text: `--- part ${name} (npm run ${run}): ${result}\n${output.trimEnd()}\n` });
  }
  const reported = reds.some(x => x.failed.reported === null) ? null : reds.reduce((n, x) => n + x.failed.reported, 0);
  return { ...(waitedMs ? { waitedMs } : {}), status: timedOut ? 124 : reds[0]?.status ?? 0, timedOut, stderr: '', parts: kept, reds, failed: { names: [...new Set(reds.flatMap(x => x.failed.names))], reported },
    stdout: said.length ? said.sort((a, b) => a.bad - b.bad).map(x => x.text).join('') : 'Every part had already passed on its present code: nothing to run.\n' };
}
// The quick level of a project with parts: only those with no pass on their present code among the evidence `files`. `code` is the whole code's fingerprint.
export function quickParts(repo, declared, files, code, options) {
  const codes = partCodes(repo, declared); const { passes, held } = partPasses(repo, files, codes, code);
  return { ...runParts(repo, { ...options, parts: declared.parts, codes, passes }), codes, held };
}
export const partsNotes = (declared, held = []) => [declared?.why && `NOTE: the parts this project names were not used, so everything ran: ${declared.why}`, held.length && `NOTE: run again although they had passed, because they also failed or passed only when repeated on this same code: ${held.join(', ')}`].filter(Boolean);

export function runSuite({ repo = process.cwd(), now = () => new Date(), validate = runValidate, timeoutSec, deep = false, quick = false } = {}) {
  if (deep && quick) throw new Error('--quick and --deep are two different runs: ask for one');
  const asked = deep ? DEEP_TESTS : quick ? FAST_TESTS : FULL_TESTS;
  if (deep && validate === runValidate && !hasNpmScript(repo, 'validate:deep')) {
    throw new Error('no validate:deep script in package.json: add a "validate:deep" script to package.json to run deep checks');
  }
  const before = codeHash(repo);
  const declared = quick ? testParts(repo) : null;
  const t0 = Date.now();
  const v = inTurn(() => (declared?.parts ? quickParts(repo, declared, recordInputs(repo).evidence, before, { by: 'suite', now, validate, timeoutSec }) : validate(repo, { timeoutSec, level: asked })));
  const minutes = ms => Math.round(ms / 6000) / 10;
  const wait = minutes(v.waitedMs ?? 0) ? `Time: waited ${minutes(v.waitedMs)} min for another check on this computer, tests ${minutes(Date.now() - t0 - v.waitedMs)} min.` : '';
  if (deep && v.missing) throw new Error(v.stderr || 'no validate:deep script in package.json');
  // a project with no validate:full has one level: its quick tests are the whole suite, as the checkpoint keeps them
  const level = quick && !v.parts && !hasNpmScript(repo, 'validate:full') ? FULL_TESTS : asked;   // a run by parts never counts as the whole suite
  const output = (v.stdout || '') + (v.stderr || '');
  const tail = output.split('\n').slice(-12).join('\n');
  const when = now().toISOString(); const time = `${when.slice(0, 16).replace('T', ' ')} UTC`;
  const passed = v.status === 0;
  const [label, passes, fails] = deep ? ['The deep suite', 'passes', 'FAILS'] : level === FAST_TESTS ? ['The quick tests', 'pass', 'FAIL'] : ['The whole suite', 'passes', 'FAILS'];
  const failed = `${label === 'The whole suite' ? 'The suite' : label} ${fails} on the code as it is (exit ${v.status}).\n${tail}`;
  if (codeHash(repo) !== before) {
    return { passed: false, file: null, evidence: null, text: `${passed ? '' : `${failed}\n`}${wait ? `${wait}\n` : ''}The code changed while the tests ran (${time}), so this result is not kept: run them again. If the tests themselves write files, add those to .gitignore.` };
  }
  const file = path.join(ensureBuddyDir(repo), `evidence-${when.slice(0, 19).replace(/:/g, '')}Z-${deep ? 'deep' : quick ? 'quick' : 'suite'}.json`);
  const e = { when, decision: 'SUITE', environment: currentEnvironment(), code_hash: before, validate_exit: v.status, validate_tail: tail, ...(passed ? {} : { failed_tests: v.failed?.names ?? failedTestNames(output) }), tests: level, ...(v.parts ? { parts: v.parts } : {}), reasons: passed ? [] : [v.timedOut ? TIMED_OUT : 'validate failed'], checks: { validate: v.missing ? 'not run' : passed ? 'passed' : 'failed' } };
  writeEvidence(file, e);
  const failedToo = passed && failedOn(recordInputs(repo).evidence, before);
  const use = [level !== FAST_TESTS ? 'Every acceptance can use it while the code and the tools stay the same.' : failedToo ? '' : 'The check of a change uses it instead of running them again while the code and the tools stay the same.',
    failedToo && 'The tests also failed or passed only when repeated on this same code, so the check of a change will run them itself.'].filter(Boolean).join(' ');
  const said = [wait, v.parts && partsText(v.parts), ...partsNotes(declared, v.held), ...testedDocsNotes(repo)].filter(Boolean).join('\n');
  return { passed, file, evidence: e, text: `${passed ? `${label} ${passes} on the code as it is (${time}). ${use}` : failed}${said ? `\n${said}` : ''}` };
}
