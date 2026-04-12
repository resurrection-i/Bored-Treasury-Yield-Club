import {spawn} from 'node:child_process';

function start(name, command, args) {
  const child = spawn(command, args, {
    stdio: ['inherit', 'pipe', 'pipe'],
  });

  child.stdout.on('data', (chunk) => {
    process.stdout.write(`[${name}] ${chunk}`);
  });

  child.stderr.on('data', (chunk) => {
    process.stderr.write(`[${name}] ${chunk}`);
  });

  return child;
}

const webPort = process.env.WEB_PORT || '3000';
const apiPort = process.env.API_PORT || '8787';

const api = start('api', 'node', ['api.server.js']);
const web = start('web', 'node', [
  './node_modules/vite/bin/vite.js',
  `--port=${webPort}`,
  '--host=0.0.0.0',
  '--strictPort',
]);

console.log(`[dev:all] expected web=http://localhost:${webPort} api=http://localhost:${apiPort}`);

let shuttingDown = false;

function shutdown(code = 0) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  api.kill();
  web.kill();
  setTimeout(() => process.exit(code), 250);
}

api.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`[api] exited with code ${code ?? 0}`);
    shutdown(code ?? 1);
  }
});

web.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`[web] exited with code ${code ?? 0}`);
    shutdown(code ?? 1);
  }
});

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
