import { execSync, spawnSync } from "node:child_process";
import process from "node:process";

function freePort(port) {
  try {
    const output = execSync("netstat -ano -p tcp", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      shell: "cmd.exe",
    });

    const pids = new Set();
    for (const line of output.split(/\r?\n/)) {
      const match = line.trim().match(new RegExp(`^TCP\\s+\\S+:${port}\\s+\\S+\\s+LISTENING\\s+(\\d+)$`, "i"));
      if (match) pids.add(match[1]);
    }

    if (pids.size > 0) {
      console.log(`Found listeners on port ${port}: ${Array.from(pids).join(", ")}`);
    }

    for (const pid of pids) {
      if (pid === "0") continue;
      try {
        execSync(`powershell.exe -NoProfile -Command "Stop-Process -Id ${pid} -Force"`, {
          stdio: "ignore",
          shell: "cmd.exe",
        });
        console.log(`Stopped existing process on port ${port} (PID ${pid})`);
      } catch {
        // Ignore failures if the process already exited.
      }
    }
  } catch {
    // No listener on this port.
  }
}

freePort(5000);

const pnpmCommand = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
const result = spawnSync(pnpmCommand, ["--filter", "@workspace/api-server", "run", "start"], {
  stdio: "inherit",
  shell: true,
  env: process.env,
});

process.exit(result.status ?? 0);
