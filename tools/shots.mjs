#!/usr/bin/env node
/* Dev-only visual check: serves the built site, drives Edge/Chrome over the DevTools protocol and saves
 * screenshots at desktop, tablet, phone and landscape-phone sizes, plus layout assertions.
 *
 *   node build.mjs && node tools/shots.mjs [outDir]
 *
 * No dependencies (Node 22+ for the built-in WebSocket). Set BROWSER to a chrome/msedge path if not found.
 */
import { createServer } from "node:http";
import { readFileSync, existsSync, mkdirSync, writeFileSync, mkdtempSync } from "node:fs";
import { dirname, join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = process.argv[2] || join(tmpdir(), "portfolio-shots");
mkdirSync(OUT, { recursive: true });

const candidates = [
  process.env.BROWSER,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter(Boolean);
const browser = candidates.find((p) => existsSync(p));
if (!browser) { console.error("No Chrome/Edge found. Set BROWSER=/path/to/browser."); process.exit(1); }

const MIME = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".txt": "text/plain", ".xml": "application/xml", ".pdf": "application/pdf" };
const server = createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith("/")) p += "index.html";
  const file = join(ROOT, p);
  if (!file.startsWith(ROOT) || !existsSync(file)) { res.writeHead(404); res.end("not found"); return; }
  res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream" });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}`;

const port = 9333;
const profile = mkdtempSync(join(tmpdir(), "shots-profile-"));
const proc = spawn(browser, [`--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 50; i++) {
  try { target = await (await fetch(`http://localhost:${port}/json/new?about:blank`, { method: "PUT" })).json(); break; } catch { await sleep(200); }
}
if (!target) { console.error("browser did not start"); proc.kill(); process.exit(1); }

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0; const pending = new Map();
ws.addEventListener("message", (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } });
const send = (method, params = {}) => new Promise((res) => { const i = ++id; const t = setTimeout(() => { pending.delete(i); res({ error: "timeout " + method }); }, 8000); pending.set(i, (d) => { clearTimeout(t); res(d); }); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (expr) => (await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;
const shot = async (name) => {
  const { result } = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(OUT, `${name}.png`), Buffer.from(result.data, "base64"));
};
const key = (k, extra = {}) => send("Input.dispatchKeyEvent", { type: "keyDown", key: k, text: k.length === 1 ? k : undefined, ...extra }).then(() => send("Input.dispatchKeyEvent", { type: "keyUp", key: k, ...extra }));
const open = async (path, w, h, mobile = false) => {
  await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, mobile });
  await send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
  await send("Page.navigate", { url: `${base}/${path}${path.includes("?") ? "&" : "?"}nointro` });
  await sleep(700);
};

const problems = [];
const check = async (label) => {
  const m = await evalJs(`({ sw: document.documentElement.scrollWidth, iw: innerWidth, sh: document.documentElement.scrollHeight, ih: innerHeight })`);
  if (m.sw > m.iw + 1) problems.push(`${label}: horizontal overflow (${m.sw} > ${m.iw})`);
  return m;
};

// Landing: panes fit without scrolling, console opens with ` and ?, Enter works from either pane
if (process.argv.includes("--landing")) {
  for (const [name, w, h, mobile] of [["1366x768", 1366, 768, false], ["1440x900", 1440, 900, false], ["phone", 375, 812, true]]) {
    await open("index.html", w, h, mobile);
    await check(`landing ${name}`);
    const fit = await evalJs(`[...document.querySelectorAll(".win")].map((w) => { const b = w.querySelector(".pbody"); return { id: w.id, sh: b.scrollHeight, ch: b.clientHeight }; })`);
    for (const f of fit) {
      const scrolls = f.sh > f.ch + 1;
      console.log(`landing ${name} ${f.id}: content ${f.sh}px in ${f.ch}px ${scrolls ? "SCROLLS" : "fits"}`);
      if (scrolls && !mobile && f.id === "win-0") problems.push(`landing ${name}: fastfetch pane scrolls`);
    }
    await shot(`landing-${name}`);
    await key("`", { code: "Backquote" });
    await sleep(400);
    const open1 = await evalJs(`document.getElementById("console").open`);
    if (!open1) problems.push(`landing ${name}: backtick did not open the console`);
    const win = await evalJs(`(() => { const r = document.getElementById("console").getBoundingClientRect(); return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: innerWidth, h: innerHeight }; })()`);
    if (Math.abs(win.cx - win.w / 2) > 3 || Math.abs(win.cy - win.h / 2) > 3) problems.push(`landing ${name}: console window is not centered (${Math.round(win.cx)},${Math.round(win.cy)} in ${win.w}x${win.h})`);
    await shot(`landing-${name}-console`);
    await key("`", { code: "Backquote" });
    await sleep(300);
    await key("?", { shiftKey: true }); await sleep(500);
    const help = await evalJs(`document.getElementById("cmd-out").children.length`);
    if (help < 10) problems.push(`landing ${name}: ? did not show help in the console (${help} lines)`);
    await shot(`landing-${name}-help`);
  }
  console.log(`screenshots: ${OUT}`);
  console.log(problems.length ? `PROBLEMS: ${problems.join("; ")}` : "landing checks passed");
  ws.close(); proc.kill(); server.close(); process.exit(problems.length ? 1 : 0);
}

// Experience page at desktop and phone width (company in its own column, stacked on phones)
if (process.argv.includes("--experience")) {
  for (const [name, w, h, mobile] of [["desktop", 1440, 900, false], ["phone", 375, 812, true]]) {
    await open("portfolio.html", w, h, mobile);
    await check(`experience ${name}`);
    await evalJs(`document.getElementById("page-experience").scrollIntoView({ behavior: "instant" })`);
    await sleep(500);
    await shot(`experience-${name}`);
  }
  console.log(`screenshots: ${OUT}`);
  console.log(problems.length ? `PROBLEMS: ${problems.join("; ")}` : "experience checks passed");
  ws.close(); proc.kill(); server.close(); process.exit(problems.length ? 1 : 0);
}

// Gated paging: from a page top, one scroll stops at the "gate" (next header peeking), the next scroll moves on
const gateCheck = async (label, w, h, mobile) => {
  await open("portfolio.html", w, h, mobile);
  const info = await evalJs(`(() => {
    const px = (v) => parseFloat(v) * parseFloat(getComputedStyle(document.documentElement).fontSize);
    const peek = getComputedStyle(document.documentElement).getPropertyValue("--peek").trim();
    const bar = getComputedStyle(document.documentElement).getPropertyValue("--bar").trim();
    const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0; // snap targets sit below the sticky phone header
    return { pages: [...document.querySelectorAll(".page")].map((p) => Math.round(p.getBoundingClientRect().top + scrollY - pad)),
             gates: [...document.querySelectorAll(".gate")].map((g) => Math.round(g.getBoundingClientRect().top + scrollY - pad)), peek, bar };
  })()`);
  console.log(label, JSON.stringify(info));
  const seq = [];
  for (let i = 0; i < 6; i++) {
    await send("Input.dispatchMouseEvent", { type: "mouseWheel", x: w / 2, y: h / 2, deltaX: 0, deltaY: 400 });
    await sleep(900);
    seq.push(await evalJs("Math.round(scrollY)"));
    if (i < 2) await shot(`${label.replace(/ /g, "-")}-stop${i + 1}`);
  }
  console.log(label, "scrollY after each scroll:", seq.join(" -> "));
  const stops = new Set([...info.pages, ...info.gates]);
  const stuck = seq.filter((y) => ![...stops].some((t) => Math.abs(t - y) < 4));
  console.log(label, stuck.length ? `mid-page stops (fine for tall pages): ${stuck.join(", ")}` : "every stop was a page top or a gate");
  // reach the very bottom with repeated scrolls
  for (let i = 0; i < 12; i++) {
    await send("Input.dispatchMouseEvent", { type: "mouseWheel", x: w / 2, y: h / 2, deltaX: 0, deltaY: 500 });
    await sleep(250);
  }
  await sleep(600);
  const end = await evalJs("({ y: Math.round(scrollY), max: Math.round(document.documentElement.scrollHeight - innerHeight) })");
  if (end.y < end.max - 4) problems.push(`${label}: could not scroll to the bottom (${end.y} of ${end.max})`);
  else console.log(label, "reached the bottom");
  const up = [];
  if (process.argv.includes("--trace")) await evalJs("window.__t=[];addEventListener('wheel',e=>__t.push('w'+e.deltaY),{passive:true});addEventListener('scroll',()=>__t.push('s'+Math.round(scrollY)+document.documentElement.dataset.dir),{passive:true})");
  for (let i = 0; i < 6; i++) {
    await send("Input.dispatchMouseEvent", { type: "mouseWheel", x: w / 2, y: h / 2, deltaX: 0, deltaY: -400 });
    await sleep(900);
    up.push(`${await evalJs("Math.round(scrollY)")}${await evalJs("document.documentElement.dataset.dir") === "up" ? "^" : "v"}`);
  }
  console.log(label, "scrolling up:", up.join(" -> "));
  if (process.argv.includes("--trace")) console.log(label, "trace:", (await evalJs("__t.join(' ')")).slice(0, 900));
  const sawGate = up.some((y) => info.gates.some((g) => Math.abs(g - parseInt(y, 10)) < 4));
  if (!sawGate) problems.push(`${label}: scrolling up never stopped at a gate`);
  const dir = await evalJs("document.documentElement.dataset.dir");
  if (dir !== "up") problems.push(`${label}: data-dir is ${dir} after scrolling up`);
};
if (!process.argv.includes("--phone-only")) await gateCheck("gate desktop", 1440, 900, false);
if (!process.argv.includes("--desktop-only")) await gateCheck("gate phone", 375, 812, true);
if (process.argv.includes("--gate-only")) { console.log(problems.length ? `PROBLEMS: ${problems.join("; ")}` : "gate checks passed"); ws.close(); proc.kill(); server.close(); process.exit(problems.length ? 1 : 0); }

const SIZES = [["desktop", 1440, 900, false], ["tablet", 768, 1024, true], ["phone", 375, 812, true], ["landscape", 812, 375, true]];
for (const [name, w, h, mobile] of SIZES) {
  // Boot screen: window 0, window 1, typing focus
  await open("index.html?boot", w, h, mobile);
  const m = await check(`boot ${name}`);
  if (m.sh > m.ih + 1) problems.push(`boot ${name}: page scrolls (${m.sh} > ${m.ih}); the tmux screen should fit one screen`);
  await shot(`boot-${name}-0-fastfetch`);
  const pane = await evalJs(`(() => { const p = document.getElementById("main"); return { sh: p.scrollHeight, ch: p.clientHeight }; })()`);
  if (pane.sh > pane.ch + 1) console.log(`note: boot ${name}: fastfetch pane scrolls internally (${pane.sh} > ${pane.ch})`);
  await evalJs(`document.querySelector('[data-win="1"]').click()`);
  await sleep(200);
  await shot(`boot-${name}-1-btop`);
  await evalJs(`document.querySelector('[data-win="0"]').click()`);
  if (!mobile) {
    await key("h"); await key("e"); await key("l"); await sleep(250);
    const typed = await evalJs(`({ v: document.getElementById("quick-input").value, typing: document.body.classList.contains("typing") })`);
    if (typed.v !== "hel" || !typed.typing) problems.push(`boot ${name}: typing did not focus the prompt (${JSON.stringify(typed)})`);
    await key("p"); await key("Enter", { windowsVirtualKeyCode: 13 }); await sleep(300);
    await shot(`boot-${name}-typing-help`);
  }

  // Portfolio: every page, at its snapped position
  await evalJs(`localStorage.setItem("entered", "1")`);
  await open("portfolio.html", w, h, mobile);
  await check(`portfolio ${name}`);
  const pages = await evalJs(`[...document.querySelectorAll(".page")].map((p) => p.id)`);
  for (const pid of pages) {
    await evalJs(`document.getElementById(${JSON.stringify(pid)}).scrollIntoView({ behavior: "instant" })`);
    await sleep(250);
    await shot(`portfolio-${name}-${pid}`);
  }
  await evalJs(`window.scrollTo(0, 0)`);
}

// Case file
await open("projects/security-lab.html", 375, 812, true);
await check("case file phone");
await shot("case-phone");

console.log(`screenshots: ${OUT}`);
if (problems.length) { console.log("PROBLEMS:\n  " + problems.join("\n  ")); }
else console.log("layout assertions passed");
ws.close(); proc.kill(); server.close();
process.exit(problems.length ? 1 : 0);
