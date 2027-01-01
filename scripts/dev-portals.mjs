// Runs the two portals side by side: coach (manager) on 3001, player on 3002.
// Each server has its own build folder and session cookie, so both can stay
// signed in at once in the same browser. Override with COACH_PORT / PLAYER_PORT.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const nextBin = createRequire(import.meta.url).resolve("next/dist/bin/next");
const playerPort = process.env.PLAYER_PORT ?? "3002";
const portals = [
  { portal: "coach", port: process.env.COACH_PORT ?? "3001" },
  { portal: "player", port: playerPort },
];
const MIN_UPTIME_MS = 15_000; // a server that dies sooner has a real startup problem

const running = new Map();
let stopping = false;

function start({ portal, port }) {
  const startedAt = Date.now();
  const child = spawn(process.execPath, [nextBin, "dev", "-p", port], {
    env: {
      ...process.env,
      NEXT_PUBLIC_APP_PORTAL: portal,
      NEXT_PUBLIC_APP_URL: `http://localhost:${port}`,
      PLAYER_APP_URL: `http://localhost:${playerPort}`,
      NEXT_DIST_DIR: `.next-${portal}`,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  running.set(portal, child);
  for (const [from, to] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
    from.setEncoding("utf8");
    from.on("data", (text) => to.write(text.replace(/^(?=.)/gm, `[${portal}] `)));
  }
  child.on("exit", (code) => {
    running.delete(portal);
    if (stopping) return;
    if (Date.now() - startedAt < MIN_UPTIME_MS) return stop(code || 1);
    console.log(`[${portal}] stopped unexpectedly (exit ${code}); restarting`);
    start({ portal, port });
  });
}

function stop(code) {
  stopping = true;
  for (const child of running.values()) child.kill();
  process.exitCode = code;
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

for (const entry of portals) {
  console.log(`${entry.portal.padEnd(6)} -> http://localhost:${entry.port}`);
  start(entry);
}
