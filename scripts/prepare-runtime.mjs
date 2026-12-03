/**
 * Copy this machine's Node 22 binary into Vigil so the desktop app
 * does not require users to install Node themselves.
 *
 * Run: node scripts/prepare-runtime.mjs
 */
import { copyFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const destDir = path.join(root, "src-tauri", "resources", "runtime");
const destName = process.platform === "win32" ? "node.exe" : "node";
const dest = path.join(destDir, destName);

mkdirSync(destDir, { recursive: true });
copyFileSync(process.execPath, dest);
console.log(`Copied ${process.execPath} -> ${dest}`);
