/**
 * Tiny listener — opens 127.0.0.1 immediately so the desktop window stays light.
 * Heavy agent code (Cline / Playwright / SQL) loads only on the first real request.
 */
import { createHmac } from "node:crypto";
import { createServer } from "node:http";

const PORT = Number(process.env.VIGIL_SIDECAR_PORT || 47821);
const SECRET = process.env.VIGIL_LAUNCH_SECRET || "";
const SESSION_ID = process.env.VIGIL_SESSION_ID || "";
const BOOT_CWD = process.env.VIGIL_CWD || process.cwd();

function sign(body) {
  const mac = createHmac("sha256", Buffer.from(SECRET, "hex"));
  mac.update(SESSION_ID);
  mac.update(body);
  return mac.digest("base64");
}

function verify(body, signatureB64) {
  if (!SECRET || !SESSION_ID) return false;
  return sign(body) === signatureB64;
}

let appPromise = null;
function loadApp() {
  if (!appPromise) {
    appPromise = import("./index.mjs");
  }
  return appPromise;
}

const server = createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = Buffer.concat(chunks).toString("utf8");
  const sig = String(req.headers["x-vigil-hmac"] || "");

  if (!verify(body || "", sig)) {
    res.writeHead(401, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "invalid hmac" }));
    return;
  }

  let payload = {};
  try {
    payload = body ? JSON.parse(body) : {};
  } catch {
    payload = {};
  }

  const url = String(req.url || "");
  const isPing =
    payload.op === "ping" || url === "/ping" || url.startsWith("/ping?");
  if (isPing) {
    const out = JSON.stringify({
      ok: true,
      sessionId: SESSION_ID,
      cwd: BOOT_CWD,
    });
    res.writeHead(200, {
      "content-type": "application/json",
      "x-vigil-hmac": sign(out),
    });
    res.end(out);
    return;
  }

  const app = await loadApp();
  await app.handleSidecarHttp(req, res, { body, payload, sig });
});

server.on("error", (err) => {
  console.error(`[vigil-sidecar] listen failed on 127.0.0.1:${PORT}: ${err.message}`);
  process.exit(1);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[vigil-sidecar] listening on 127.0.0.1:${PORT}`);
});
