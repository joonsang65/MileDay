import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

if (!env.ELECTRON_EXEC_PATH) {
  // Electron 42+ installs its binary on demand. electron-vite reads path.txt directly.
  const require = createRequire(import.meta.url);
  require("electron");
}

const command = process.platform === "win32" ? "cmd.exe" : "electron-vite";
const args =
  process.platform === "win32"
    ? ["/d", "/s", "/c", "electron-vite dev -w -- --disable-gpu-sandbox"]
    : ["dev", "-w", "--", "--disable-gpu-sandbox"];

const child = spawn(command, args, {
  stdio: "inherit",
  env,
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
