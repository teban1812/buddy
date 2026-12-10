#!/usr/bin/env node
// usage: library.mjs --set <git url or folder> [--version <tag>]
//        library.mjs --show
//        library.mjs --unset
//        library.mjs --local <folder>
//        library.mjs update [--version <tag>] [--apply --by owner [--force-file <path>]... | --stay --by owner] [--why "<reason>"] [--repo <dir>]
//
// The library a new project takes its standards and base application from, set once for you (in ~/.buddy/config.json).
// Which library buddy init uses, first match wins: its own --library and --version; the BUDDY_LIBRARY variable
// (<url or folder>, or <url or folder>#<version>); the library set here; Buddy's default library. Without a version,
// the library's latest published version (its highest version tag) is used.
// buddy library update, in a project: what the library's newest version (or --version) changes in what the project follows (its evergreen
// files), and nothing else; with the owner's yes, --apply --by owner applies it, moves the pin and records the decision; --stay --by owner records
// the decision to stay. A file the project edited is kept unless --force-file names it. Both are committed at once.
// buddy library --local <folder>, in a project: where its companion library's clone is on this machine, named once. Every checkpoint then gives
// the reviewer the library commits whose Slice trailer names the piece, and lets it read that folder. It is kept in the project's local git
// configuration (buddy.libraryFolder: shared by its worktrees, never committed); git config --unset buddy.libraryFolder forgets it.
// example: buddy library update --stay --by owner --why "we release on Friday; we update after"
import { setLibrary, unsetLibrary, libraryShowReport, publicUrl, LIBRARY_VAR } from '../src/init.mjs';
import { fileURLToPath } from 'node:url';
import { usageOf } from '../src/proc.mjs';
import { configFile } from '../src/config.mjs';
import { libraryUpdate } from '../src/libupdate.mjs';
import { libraryFolder, setLibraryFolder } from '../src/checkpoint.mjs';

const USAGE = usageOf(fileURLToPath(import.meta.url), { short: true });

const argv = process.argv.slice(2);
const bad = m => { console.error(`error: ${m}\n${USAGE}`); process.exit(2); };
try {
  const [cmd, ...rest] = argv;
  if (cmd === '--help' || cmd === 'help') { console.log(usageOf(fileURLToPath(import.meta.url))); process.exit(0); }
  if (!cmd || cmd === '--show') { if (rest.length) bad('--show takes no arguments'); const lf = libraryFolder(process.cwd()); console.log(libraryShowReport() + (lf ? `\nThis project's companion library, read by every checkpoint's reviewer: ${lf}.` : '')); process.exit(0); }
  if (cmd === '--local') {
    if (rest.length !== 1 || rest[0].startsWith('--')) bad('--local needs one folder');
    const top = setLibraryFolder(process.cwd(), rest[0]);
    console.log(`This project's companion library is ${top}: every checkpoint gives the reviewer its commits for the piece and lets it read the folder (kept in this repository's local git configuration, not committed).`);
    process.exit(0);
  }
  if (cmd === 'update') {
    const o = { force: [] };
    for (let i = 0; i < rest.length; i++) {
      const k = rest[i];
      if (k === '--apply' || k === '--stay') o[k.slice(2)] = true;
      else if (['--version', '--by', '--why', '--repo', '--force-file'].includes(k)) { const v = rest[++i]; if (!v || v.startsWith('--')) bad(`${k} needs a value`); if (k === '--force-file') o.force.push(v); else o[k.slice(2)] = v; }
      else bad(`unexpected ${k}`);
    }
    if (o.apply && o.stay) bad('choose --apply or --stay, not both');
    if (o.force.length && !o.apply) bad('--force-file goes with --apply');
    console.log(libraryUpdate(o.repo || process.cwd(), o)); process.exit(0);
  }
  if (cmd === '--unset') {
    if (rest.length) bad('--unset takes no arguments');
    const had = unsetLibrary();
    console.log(had ? `Your Buddy configuration no longer names a library (it named ${publicUrl(had.source)}).` : 'Your Buddy configuration names no library; nothing to undo.');
    console.log(libraryShowReport()); process.exit(0);
  }
  if (cmd === '--set') {
    const [source, ...more] = rest; let version = null;
    if (!source || source.startsWith('--')) bad('--set needs a git url or a folder');
    if (more.length) { if (more[0] !== '--version' || !more[1] || more[1].startsWith('--') || more.length > 2) bad(`unexpected ${more.join(' ')}`); version = more[1]; }
    const l = setLibrary(source, version);
    console.log(`Your library is ${l.shown}${version ? ` at version ${version}` : l.local ? ', read at its last commit' : ', at its latest published version'} (kept in ${configFile()}).`);
    if (process.env[LIBRARY_VAR] && process.env[LIBRARY_VAR].trim()) console.log(`Note: the ${LIBRARY_VAR} variable is set and wins while it is set.`);
    process.exit(0);
  }
  bad(`unknown argument ${cmd}`);
} catch (e) { console.error(`error: ${e.message}`); process.exit(1); }
