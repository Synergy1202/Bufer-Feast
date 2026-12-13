// `npm run demo`: the dev server with DEMO_MODE=true, without editing
// .env.local. See DEMO.md.
const { spawn } = require("node:child_process");

const child = spawn("npx", ["next", "dev", "--webpack", "--hostname", "localhost"], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: { ...process.env, DEMO_MODE: "true" },
});

child.on("exit", (code) => process.exit(code ?? 0));
