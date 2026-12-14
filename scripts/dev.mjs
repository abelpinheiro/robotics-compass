// `pnpm dev`: run `next dev` with limits, so a dev session cannot take the
// whole machine down.
//
// - CPUs: Turbopack starts one Node worker per CPU it sees to run the MDX
//   loader, ~330 MB each. With 16 CPUs the first lesson request spawned 16 of
//   them (5+ GB). On Linux we pin the server to DEV_CPUS CPUs (default 4) with
//   `taskset`, which caps that pool.
// - Memory: where a systemd user session exists, the server runs in a scope
//   capped at DEV_MEMORY_MAX (default 5G, no swap), so a runaway compile kills
//   only the dev server.
//
// Elsewhere (macOS, Windows, no taskset/systemd-run) it is plain `next dev`.
// Extra arguments pass through: `pnpm dev -p 3200`. DEV_CPUS=0 turns limits off.

import { spawn, spawnSync } from "node:child_process";
import { availableParallelism } from "node:os";

const args = ["next", "dev", ...process.argv.slice(2)];
const cpus = Number(process.env.DEV_CPUS ?? 4);
const memoryMax = process.env.DEV_MEMORY_MAX ?? "5G";

const works = (cmd, cmdArgs) => spawnSync(cmd, cmdArgs, { stdio: "ignore" }).status === 0;

let command = args;
const notes = [];
if (process.platform === "linux" && cpus > 0) {
  const n = Math.min(cpus, availableParallelism());
  if (works("taskset", ["-V"])) {
    command = ["taskset", "-c", `0-${n - 1}`, ...command];
    notes.push(`${n} CPUs`);
  }
  if (works("systemd-run", ["--user", "--scope", "-q", "true"])) {
    command = [
      "systemd-run", "--user", "--scope", "-q",
      "-p", `MemoryMax=${memoryMax}`, "-p", "MemorySwapMax=0",
      ...command,
    ];
    notes.push(`${memoryMax} memory`);
  }
}
if (notes.length) console.log(`dev server limited to ${notes.join(", ")} (scripts/dev.mjs)`);

let stopping = false;
const child = spawn(command[0], command.slice(1), { stdio: "inherit" });
child.on("exit", (code, signal) => {
  // Ctrl+C / kill is a normal way to stop a dev server, not a failure.
  if (stopping) process.exit(0);
  if (signal === "SIGKILL") {
    console.error(
      `\ndev server was killed, most likely for passing ${memoryMax}. ` +
        "Delete .next/dev before restarting.",
    );
  }
  process.exit(code ?? 1);
});
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    stopping = true;
    child.kill(sig);
  });
}
