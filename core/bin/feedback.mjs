#!/usr/bin/env node
// usage: feedback.mjs "<what happened>" --about buddy|library [--expected "<text>"] [--doing "<text>"] [--form]
//        feedback.mjs "<what happened>"
//        feedback.mjs --factory <path of Buddy's factory repository>
//
// --about buddy|library: a report kept in a file, and the form of where it goes opened in the browser, filled in; the person reviews and sends it.
//   Buddy's goes to his public repository; a library's where its library.json says ("reports"). Buddy sends nothing himself.
// --expected, --doing: what was expected and what was being done, for the report.
// Where Buddy's factory is known, a note about Buddy (no --about needed) is one line in its field log instead, and nothing is opened; --form asks for the report.
// --factory <path>: remember where Buddy's factory is (the BUDDY_FACTORY variable, when set, wins).
// The BUDDY_BROWSER variable set to none: no browser is opened, the link is only printed.
// example: buddy feedback "the board did not show the waiting question" --about buddy --expected "to see it under what waits for me"
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { factoryPath, setFactory, appendFeedback, projectName, projectRoot, buddyVersion, configFile, reportText, reportTitle, reportLink, writeReport, librarySaid, libraryReports, openLink, BUDDY_REPO } from '../src/feedback.mjs';
import { readPin } from '../src/libupdate.mjs';
import { usageOf } from '../src/proc.mjs';

const MANIFEST = fileURLToPath(new URL('../.claude-plugin/plugin.json', import.meta.url));
const USAGE = usageOf(fileURLToPath(import.meta.url), { short: true });
const HOW = `Tell Buddy where its factory (the repository where Buddy is built) is, once: buddy feedback --factory <path>\n(or set the BUDDY_FACTORY variable).`;
const ABOUT = `say whether it is about Buddy or about the library: --about buddy|library.\nPropose which one you think it is, say why, and let the person change it before anything is opened.`;
const argv = process.argv.slice(2);

function report({ happened, doing, expected, about }) {
  const root = projectRoot(); const pin = root ? readPin(root) : null; const version = buddyVersion(MANIFEST);
  const lib = about === 'library' && pin ? libraryReports(pin) : null;
  const text = reportText({ doing, happened, expected, version, library: librarySaid(pin, lib?.name) });
  const file = writeReport(text);
  console.log(`The report is kept in ${file}:\n\n${text}\nTake out anything private before sending it (client names, secrets, personal data): the page may be public.\n`);
  const maintainer = about === 'buddy' ? `whoever maintains Buddy (${BUDDY_REPO})` : lib ? `whoever maintains the library ${lib.name} (${lib.address})` : null;
  const to = about === 'buddy' ? BUDDY_REPO : lib?.reports;
  if (!to) {
    const why = !pin ? 'This project follows no library, so there is nobody to send it to.'
      : `${lib.why ? `The library could not be read: ${lib.why.replace(/\.$/, '')}.` : lib.wrong ? `${lib.wrong[0].toUpperCase()}${lib.wrong.slice(1)}.` : 'The library does not say where its reports go.'}\nSend the file to ${maintainer}.`;
    return console.log(why);
  }
  const link = reportLink(to, reportTitle(happened), text);
  if (link.kind === 'contact') return console.log(`Send the file to ${link.at}, where the library's reports go.`);
  console.log(`${openLink(link.at) ? 'It is opening in your browser; if you do not see it, open this link' : 'Open this link'} (nothing is sent until you send it there):\n${link.at}`);
  if (link.kind === 'page') console.log('The page is not filled in: paste the text of the file there.');
  if (link.cut) console.log('The text was too long for the link: paste the rest from the file.');
  console.log(`No account or no permission there? Send the file to ${maintainer}.`);
}

try {
  if (argv[0] === '--factory') {
    if (!argv[1]) throw new Error(`--factory needs a path\n${USAGE}`);
    const abs = setFactory(argv[1]); console.log(`Buddy's factory is ${abs} (kept in ${configFile()})`);
    if (process.env.BUDDY_FACTORY && path.resolve(process.env.BUDDY_FACTORY) !== abs) console.log(`note: the BUDDY_FACTORY variable is set to ${process.env.BUDDY_FACTORY} and wins while it is set`);
    process.exit(0);
  }
  if (!argv.length || argv[0] === '--help' || argv[0] === 'help') {
    const f = factoryPath(); console.log(`${USAGE}\n\n${f ? `Buddy's factory: ${f.path} (from ${f.from})` : HOW}`); process.exit(argv.length ? 0 : 2);
  }
  const words = [], o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--form') o.form = true;
    else if (['--about', '--expected', '--doing'].includes(a)) {
      if (argv[i + 1] === undefined || argv[i + 1].startsWith('--')) throw new Error(`${a} needs a value\n${USAGE}`);
      o[a.slice(2)] = argv[++i];
    } else if (a.startsWith('--')) throw new Error(`unknown option ${a}\n${USAGE}`);
    else words.push(a);
  }
  const happened = words.join(' ').trim();
  if (o.about !== undefined && !['buddy', 'library'].includes(o.about)) throw new Error(`--about is buddy or library, not ${o.about}\n${USAGE}`);
  if (!happened) throw new Error('the feedback is empty: say what happened, buddy feedback "<text>"');
  const f = factoryPath();
  if (f && !o.form && o.about !== 'library') {
    const more = [o.doing && `doing: ${o.doing}`, o.expected && `expected: ${o.expected}`].filter(Boolean).join('; ');
    const r = appendFeedback(f.path, { text: more ? `${happened} (${more})` : happened, project: projectName(), version: buddyVersion(MANIFEST) });
    console.log(`noted in ${r.file}:\n  ${r.line}`);
  } else {
    if (!o.about) throw new Error(`${ABOUT}${f ? '' : `\nOr, to keep a note without a form: ${HOW}`}`);
    report({ happened, ...o });
  }
} catch (e) { console.error(`error: ${e.message}`); process.exit(1); }
