// `npm run demo`: the dev server with DEMO_MODE=true, without editing
// .env.local. See DEMO.md.
const { spawn } = require("node:child_process");

// Run Next directly (no shell or npx in between), so stopping this script
// stops the server too.
const child = spawn(
  process.execPath,
  [require.resolve("next/dist/bin/next"), "dev", "--webpack", "--hostname", "localhost"],
  { stdio: "inherit", env: { ...process.env, DEMO_MODE: "true" } },
);

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("exit", (code) => process.exit(code ?? 0));
