import { execSync, spawn } from "node:child_process";
import http from "node:http";
import process from "node:process";

const siteUrl = "http://localhost:3000";
const apiUrl = "http://localhost:5000";

console.log(`Starting Celine Shop...`);
console.log(`Site: ${siteUrl}`);
console.log(`API:  ${apiUrl}`);
console.log("");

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

    for (const pid of pids) {
      if (pid === "0") continue;
      try {
        execSync(`taskkill /PID ${pid} /F`, {
          stdio: "ignore",
          shell: "cmd.exe",
        });
        console.log(`Stopped existing process on port ${port} (PID ${pid})`);
      } catch {
        // Ignore failures; the process may have already exited.
      }
    }
  } catch {
    // No listener on this port.
  }
}

freePort(3000);
freePort(5000);

function pipeLines(prefix, stream, allowedPatterns, ignoredPatterns = []) {
  let buffer = "";
  stream.setEncoding("utf8");
  stream.on("data", (chunk) => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (ignoredPatterns.some((pattern) => pattern.test(trimmed))) continue;
      if (trimmed.startsWith("> ")) continue;
      if (trimmed.startsWith("Done in ")) continue;
      if (trimmed.startsWith("npm warn ")) continue;
      if (allowedPatterns.some((pattern) => pattern.test(trimmed))) {
        console.log(`${prefix} ${trimmed}`);
      }
    }
  });
  stream.on("end", () => {
    const trimmed = buffer.trim();
    if (
      trimmed &&
      !ignoredPatterns.some((pattern) => pattern.test(trimmed)) &&
      !trimmed.startsWith("> ") &&
      !trimmed.startsWith("Done in ") &&
      !trimmed.startsWith("npm warn ") &&
      allowedPatterns.some((pattern) => pattern.test(trimmed))
    ) {
      console.log(`${prefix} ${trimmed}`);
    }
  });
}

function spawnChild(entry) {
  const child = spawn(entry.command, entry.args, {
    stdio: ["ignore", "pipe", "pipe"],
    shell: true,
    env: process.env,
  });

  if (child.stdout) {
    pipeLines(`[${entry.name}]`, child.stdout, entry.patterns, entry.ignored ?? []);
  }
  if (child.stderr) {
    pipeLines(
      `[${entry.name}]`,
      child.stderr,
      [/./],
      [/sourcemap for reporting an error/i, /Some chunks are larger than 500 kB/i],
    );
  }

  child.on("exit", (code, signal) => {
    if (signal) {
      console.log(`[${entry.name}] stopped with signal ${signal}`);
    } else {
      console.log(`[${entry.name}] exited with code ${code ?? 0}`);
    }
    for (const other of children) {
      if (other !== child && !other.killed) {
        other.kill();
      }
    }
    process.exit(code ?? 0);
  });

  return child;
}

const children = [];

const apiEntry = {
  name: "api",
  command: "pnpm.cmd",
  args: ["--filter", "@workspace/api-server", "run", "dev"],
  patterns: [/Server listening/i, /ERROR/i, /Error/i, /failed/i, /request errored/i, /request completed/i],
};

const webEntry = {
  name: "web",
  command: "pnpm.cmd",
  args: ["--filter", "@workspace/celine-shop", "run", "dev"],
  patterns: [/VITE/i, /Local:/i, /Network:/i, /error/i, /failed/i, /ready/i],
};

const apiChild = spawnChild(apiEntry);
children.push(apiChild);

function pollApi(resolve) {
  const req = http.request({ host: "localhost", port: 5000, path: "/", method: "GET" }, () => resolve());
  req.on("error", () => setTimeout(() => pollApi(resolve), 300));
  req.end();
}

new Promise((resolve) => pollApi(resolve)).then(() => {
  const webChild = spawnChild(webEntry);
  children.push(webChild);
});

function shutdown() {
  for (const child of children) {
    if (!child.killed) child.kill();
  }
}

process.on("SIGINT", () => {
  shutdown();
  process.exit(0);
});

process.on("SIGTERM", () => {
  shutdown();
  process.exit(0);
});
