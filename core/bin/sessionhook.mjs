#!/usr/bin/env node
// The plugin's SessionStart hook: at the start of each session in a Buddy project born from a versioned library, it asks the library fresh (not the
// once-a-day answer the board and the digest keep) and prints ONE line, which the tool hands to Buddy as context for him to tell the owner: the library
// has a newer version than the pin (and the owner did not decide to stay), or it could not be asked. It gives up after 20 seconds (Azure DevOps can need more than 5; hooks.json allows 30), writes nothing,
// is quiet everywhere else, and never fails the start: exit 0 always, stderr silent. A session start runs it once, so the failure is told once.
import { readPin, newestTag, isNewer } from '../src/libupdate.mjs';

const SECONDS = 20;
try {
  let ev = {}; try { ev = JSON.parse((await import('node:fs')).readFileSync(0, 'utf8')); } catch { /* no input: use the folder we are in */ }
  if (ev.source !== 'compact') {                       // a compaction is not a new session
    const pin = readPin(ev.cwd || process.cwd());
    if (pin?.version) {
      let latest, failed = null;
      try { latest = newestTag(pin, SECONDS * 1000); } catch (e) { failed = e.slow ? `it did not answer in ${SECONDS} seconds` : 'no connection, or the library is unreachable or unreadable'; }
      const lib = pin.library.replace(/\/+$/, '').split(/[\\/]/).pop().replace(/\.git$/, '');
      if (failed) process.stdout.write(`Buddy could not check whether the library ${lib} has a newer version (${failed}); tell the owner this once, in one line, and go on with the work.\n`);
      else if (latest && latest !== pin.stayed && isNewer(latest, pin.version)) process.stdout.write(`The library ${lib} has a newer version, ${latest}; this project follows ${pin.version}. Tell the owner this in one line, in his words, and offer to show what changes (buddy library update).\n`);
    }
  }
} catch { /* never stops the session */ }
process.exit(0);
