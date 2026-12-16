import { spawn } from 'node:child_process';

const procs = [];
function start(name, cmd, args, env = {}) {
  const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env } });
  p.stdout.on('data', (d) => process.stdout.write(`[${name}] ${d}`));
  p.stderr.on('data', (d) => process.stderr.write(`[${name}] ${d}`));
  p.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] exited with ${code}`);
      shutdown(code);
    }
  });
  procs.push(p);
}
function shutdown(code = 0) {
  for (const p of procs) {
    try { p.kill(); } catch {}
  }
  process.exit(code);
}
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

start('api', process.execPath, ['server/index.mjs']);
start('web', process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5180', '--strictPort']);
