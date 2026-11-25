#!/usr/bin/env node
/* Serves the built site on your network so you can open it on a real phone.
 *
 *   node build.mjs && node tools/serve.mjs [port]
 *
 * Open the "phone" URL it prints with a phone on the same Wi-Fi. Zero dependencies.
 */
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { networkInterfaces } from "node:os";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.argv[2]) || 8000;
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".gif": "image/gif", ".jpg": "image/jpeg", ".json": "application/json", ".txt": "text/plain", ".xml": "application/xml", ".pdf": "application/pdf" };

createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith("/")) p += "index.html";
  const file = join(ROOT, p);
  if (!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) {
    const nf = join(ROOT, "404.html");
    res.writeHead(404, { "content-type": MIME[".html"] });
    res.end(existsSync(nf) ? readFileSync(nf) : "not found");
    return;
  }
  res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream", "cache-control": "no-store" });
  res.end(readFileSync(file));
}).listen(PORT, "0.0.0.0", () => {
  console.log(`This PC:  http://localhost:${PORT}`);
  const lan = Object.values(networkInterfaces()).flat().filter((n) => n && n.family === "IPv4" && !n.internal);
  for (const n of lan) console.log(`Phone:    http://${n.address}:${PORT}   (same Wi-Fi; allow Node through the Windows firewall if asked)`);
  if (!lan.length) console.log("No network address found: connect to Wi-Fi first.");
  console.log("Ctrl+C to stop.");
});
