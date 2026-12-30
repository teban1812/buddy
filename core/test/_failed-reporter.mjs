// A test reporter of node --test: one JSON line for each test that passed or failed, with its file, for the repeat of the failed ones.
// `refused`: a whole file the system did not let Node start (its runner's own `spawn`): none of its tests ran, so _run.mjs asks for it again.
import path from 'node:path';

const refused = d => { const e = d.details?.error?.cause; return ['EPERM', 'EAGAIN', 'EBUSY'].includes(e?.code) && /^spawn/.test(e.syscall ?? '') && !!d.file && path.basename(d.name) === path.basename(d.file); };
export default async function* (events) {
  for await (const { type, data } of events) {
    if ((type === 'test:pass' || type === 'test:fail') && data.skip === undefined && data.todo === undefined) yield `${JSON.stringify({ ok: type === 'test:pass', name: data.name, file: data.file, ...(type === 'test:fail' && refused(data) ? { refused: true } : {}) })}\n`;
  }
}
