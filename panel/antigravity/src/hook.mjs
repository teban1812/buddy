import fs from 'node:fs';
import path from 'node:path';

const MAX_PROJECTS = 20;

const top = d => {
  if (typeof d !== 'string' || !path.isAbsolute(d)) return null;
  try {
    for (let x = path.resolve(d); ; x = path.dirname(x)) {
      if (fs.existsSync(path.join(x, 'docs', 'buddy'))) return x;
      if (path.dirname(x) === x) return null;
    }
  } catch { return null; }
};

function run() {
  let raw = '';
  try { raw = fs.readFileSync(0, 'utf8'); } catch { return; }
  if (!raw.trim()) return;
  let payload;
  try { payload = JSON.parse(raw); } catch { return; }
  if (!payload || typeof payload !== 'object') return;

  const candidates = [
    ...(Array.isArray(payload.workspacePaths) ? payload.workspacePaths : []),
    payload.cwd,
  ];
  const found = candidates.map(top).find(Boolean);
  const dataDir = process.env.PLUGIN_DATA;
  if (!found || !dataDir) return;

  const target = path.join(dataDir, 'project.json');
  let prev = {};
  try { prev = JSON.parse(fs.readFileSync(target, 'utf8')) || {}; } catch { prev = {}; }

  const seen = new Set();
  const projects = [];
  const add = p => {
    const r = top(p);
    if (r && !seen.has(r) && projects.length < MAX_PROJECTS) { seen.add(r); projects.push(r); }
  };
  add(found);
  add(prev.project);
  if (Array.isArray(prev.projects)) for (const p of prev.projects) add(p);

  const next = JSON.stringify({ project: found, projects, updatedAt: Date.now() });
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    const tmp = `${target}.${process.pid}.tmp`;
    try {
      fs.writeFileSync(tmp, next);
      fs.renameSync(tmp, target);
    } catch {
      try { fs.unlinkSync(tmp); } catch { /* ignore */ }
      fs.writeFileSync(target, next);
    }
  } catch { /* never fail the turn */ }
}

try { run(); } catch { /* never fail the turn */ }
process.stdout.write('{}\n');
