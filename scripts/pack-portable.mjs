/**
 * Build a folder you can copy to another Windows PC and run as a customer.
 * No Node install required — node.exe + sidecar + node_modules travel with the EXE.
 *
 * Prerequisite: npm run tauri build -- --no-bundle
 * Then:        npm run pack:portable
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dest = path.join(root, "portable", "VigilAIAgent");
const exeSrc = path.join(root, "src-tauri", "target", "release", "vigil-ai-agent.exe");
const nodeSrc = path.join(root, "src-tauri", "resources", "runtime", "node.exe");

if (!existsSync(exeSrc)) {
  console.error("Missing release EXE. Run first:\n  npm run tauri build -- --no-bundle");
  process.exit(1);
}
if (!existsSync(nodeSrc)) {
  console.error("Missing bundled Node. Run first:\n  npm run prepare:runtime");
  process.exit(1);
}

rmSync(dest, { recursive: true, force: true });
mkdirSync(dest, { recursive: true });
copyFileSync(exeSrc, path.join(dest, "vigil-ai-agent.exe"));

const releaseDir = path.dirname(exeSrc);
for (const name of readdirSync(releaseDir)) {
  if (name.toLowerCase().endsWith(".dll")) {
    copyFileSync(path.join(releaseDir, name), path.join(dest, name));
  }
}

mkdirSync(path.join(dest, "runtime"), { recursive: true });
copyFileSync(nodeSrc, path.join(dest, "runtime", "node.exe"));
copyFileSync(path.join(root, "package.json"), path.join(dest, "package.json"));

function copyDir(src, to) {
  if (process.platform === "win32") {
    const r = spawnSync(
      "robocopy",
      [
        src,
        to,
        "/E",
        "/NFL",
        "/NDL",
        "/NJH",
        "/NJS",
        "/nc",
        "/ns",
        "/np",
        "/XD",
        ".cache",
        ".local-browsers",
      ],
      { stdio: "inherit" },
    );
    const code = r.status ?? 16;
    if (code >= 8) {
      console.error(`robocopy failed (${code}): ${src}`);
      process.exit(1);
    }
    return;
  }
  throw new Error("pack-portable is Windows-only for now");
}

copyDir(path.join(root, "sidecar"), path.join(dest, "sidecar"));
copyDir(path.join(root, "node_modules"), path.join(dest, "node_modules"));

console.log(`\nPortable copy ready:\n  ${dest}\n`);
console.log("Copy the whole VigilAIAgent folder to the other PC.");
console.log("On that PC: double-click vigil-ai-agent.exe (do not copy the EXE alone).");
