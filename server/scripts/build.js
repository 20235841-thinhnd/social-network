const { spawnSync } = require('node:child_process');

const env = { ...process.env };
// Let Next.js select the build environment before it loads .env files.
delete env.NODE_ENV;

const result = spawnSync(
  process.execPath,
  [require.resolve('next/dist/bin/next'), 'build', ...process.argv.slice(2)],
  { env, stdio: 'inherit' }
);

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
