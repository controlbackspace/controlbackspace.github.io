#!/usr/bin/env node
/* Builds the static site from data/site.json and templates/, then validates it.
 *
 *   node build.mjs            build + report (placeholders are allowed, highlighted on the page)
 *   node build.mjs --strict   same, but any placeholder or missing required file fails (used by CI)
 *
 * Zero dependencies. Needs Node 18+.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const STRICT = process.argv.includes("--strict");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const write = (p, s) => { mkdirSync(dirname(join(ROOT, p)), { recursive: true }); writeFileSync(join(ROOT, p), s); };
const exists = (p) => existsSync(join(ROOT, p));

const D = JSON.parse(read("data/site.json"));
const NOW_YM = new Date().toISOString().slice(0, 7);
const isCurrent = (e) => e.end === "present" || e.end >= NOW_YM;
const { profile: P, links: L } = D;
D.projects.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)); // newest first

// ---------- helpers ----------
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const isTodo = (s) => typeof s === "string" && s.includes("TODO");
const h = (s) => (isTodo(s) ? `<span class="todo">${esc(s)}</span>` : esc(s));
const render = (tpl, ctx) =>
  tpl
    .replace(/\{\{\{(\w+)\}\}\}/g, (_, k) => { if (!(k in ctx)) throw new Error(`template: missing ${k}`); return ctx[k]; })
    .replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in ctx)) throw new Error(`template: missing ${k}`); return esc(ctx[k]); });

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const ym = (s) => { const [y, m] = s.split("-").map(Number); return { y, m: m || null }; };
const fmtRange = (start, end, expected) => {
  const a = ym(start);
  const left = a.m ? `${MON[a.m - 1]} ${a.y}` : `${a.y}`;
  if (end === "present") return `${left} – present`;
  const b = ym(end);
  const right = b.m ? `${MON[b.m - 1]} ${b.y}` : `${b.y}`;
  let out;
  if (a.m && b.m && a.y === b.y) out = a.m === b.m ? left : `${MON[a.m - 1]} – ${MON[b.m - 1]} ${a.y}`;
  else out = `${left} – ${right}`;
  return expected ? `${out} (expected)` : out;
};
const months = (start, end) => { const a = ym(start), b = ym(end); return (b.y - a.y) * 12 + (b.m - a.m) + 1; };
const monthYear = (s) => { const a = ym(s); return `${MONTH[a.m - 1]} ${a.y}`; };

const skill = (id) => (D.skills.find((g) => g.id === id) || { items: [] }).items;
const hrefOf = (v) => (isTodo(v) ? "#todo" : v);
const mailHref = isTodo(L.email) ? "#todo" : `mailto:${L.email}`;
const shortUrl = (u, fallback) => (isTodo(u) ? fallback : u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""));
const ext = (url, label, attrs = "") =>
  `<a href="${esc(hrefOf(url))}"${isTodo(url) ? "" : ' target="_blank" rel="noopener"'}${attrs}>${isTodo(url) ? `<span class="todo">${esc(label)}</span>` : esc(label)}</a>`;

const hasOg = exists("assets/og.png");
// No PDF yet? Every CV link opens the portfolio's print view instead (the print stylesheet is a clean resume).
const hasResume = exists(L.resume);
const cvHref = (prefix) => (hasResume ? `${prefix}${L.resume}` : `${prefix}portfolio.html?print`);
const cvAttrs = hasResume ? " download" : "";
const abs = (path) => (isTodo(D.site.url) ? null : `${D.site.url.replace(/\/$/, "")}/${path}`);
const profileHasTodo = [P.name, L.email, L.github, L.linkedin].some(isTodo);

const fullTitle = `${P.name} | ${P.headline}`;
const description = `${P.name}: computer science student focused on ${P.focus.toLowerCase()}. Portfolio and CV.`;

const metaTags = (page, title, desc) => {
  const url = abs(page);
  if (!url) return "";
  let m = `<link rel="canonical" href="${esc(url)}">\n<meta property="og:type" content="website">\n<meta property="og:title" content="${esc(title)}">\n<meta property="og:description" content="${esc(desc)}">\n<meta property="og:url" content="${esc(url)}">\n`;
  if (hasOg) m += `<meta property="og:image" content="${esc(abs("assets/og.png"))}">\n<meta name="twitter:card" content="summary_large_image">\n`;
  else m += `<meta name="twitter:card" content="summary">\n`;
  return m;
};
const jsonLd = () => {
  if (profileHasTodo || isTodo(D.site.url)) return "";
  const ld = {
    "@context": "https://schema.org", "@type": "Person", name: P.name, url: abs(""),
    jobTitle: P.targets[0], email: L.email, sameAs: [L.github, L.linkedin],
    alumniOf: D.education[0].school,
  };
  return `<script type="application/ld+json">${JSON.stringify(ld)}</script>\n`;
};

const layout = read("templates/layout.html");
const page = ({ file, prefix = "", title, desc, body, bodyAttrs = "", headScripts = "", scripts = "", meta = "" }) =>
  write(file, render(layout, { lang: D.site.locale, title, description: desc, meta, prefix, headScripts: headScript(prefix) + headScripts, bodyAttrs, body, scripts }));

// ---------- shared fragments ----------
const rail = (prefix) => {
  const nav = ["summary", "education", "skills", "experience", "projects", "contact"]
    .map((s) => `        <li><a href="${prefix}portfolio.html#${s}">~/${s}</a></li>`).join("\n");
  return `  <header class="rail">
    <p class="id"><a class="plain" href="${prefix}portfolio.html">${h(P.name)}</a></p>
    <p class="muted">${esc(D.education[0].program)}, ${esc(D.education[0].short)}<br>${esc(P.headline.toLowerCase())}</p>
    <nav aria-label="Sections">
      <ul>
${nav}
      </ul>
    </nav>
    <p class="rail-actions"><a class="btn" href="${cvHref(prefix)}"${cvAttrs}>${hasResume ? "cv.pdf ↓" : "print cv"}</a><a class="mail" href="${esc(mailHref)}">email me</a></p>
    <button id="theme-toggle" type="button" hidden>theme</button>
  </header>`;
};
const consoleHtml = render(read("templates/console.html"), { handle: P.handle, host: P.host }).trimEnd();
const fabHtml = `<button type="button" class="fab" id="fab" aria-label="Open console" aria-controls="console" aria-expanded="false" hidden><span class="long">~ console</span><span class="short">&gt;_</span></button>`;
const dock = `${consoleHtml}\n${fabHtml}`;
const headScript = (prefix) => `<script src="${prefix}js/head.js"></script>\n`;
const scriptsInner = (prefix) => `<script src="${prefix}js/content.js"></script>\n<script src="${prefix}js/shell.js"></script>\n`;

// ---------- landing ----------
const logo = read("data/logo.txt").replace(/\s+$/, "");
const row = (k, v) => `        <dt>${k}</dt><dd>${v}</dd>`;
const edu0 = D.education[0];
const fetchRows = [
  row("Name", h(P.name)),
  row("Status", `<span class="ok" aria-hidden="true">●</span> ${esc(P.status)}`),
  row("Aspiring", P.targets.map(esc).join(" · ")),
  row("Interests", P.interests.map(esc).join(" · ")),
  row("School", `${esc(edu0.program)}, ${esc(edu0.short)} (exp. ${monthYear(edu0.end)})`),
  row("Languages", skill("languages").map(esc).join(", ")),
  row("Stack", [...skill("web"), ...skill("databases")].map(esc).join(", ")),
  row("Security", skill("security").map(esc).join(", ")),
  row("Systems", [...skill("systems"), ...skill("networking")].map(esc).join(", ")),
  row("Location", `${esc(P.location)} · ${esc(P.arrangement.toLowerCase())}`),
].join("\n");

const hint = (t) => `<kbd class="hint" aria-hidden="true">${t}</kbd>`;
const keys = [
  `    <a class="go" href="portfolio.html" data-enter>enter portfolio ${hint("⏎")}</a>`,
  `    <a href="${esc(cvHref(""))}"${cvAttrs} data-shift="c">cv ${hint("⇧C")}</a>`,
  `    <a href="${esc(mailHref)}" data-shift="m">email ${hint("⇧M")}</a>`,
  `    <a href="${esc(hrefOf(L.github))}" target="_blank" rel="noopener" data-shift="g">github ${hint("⇧G")}</a>`,
  `    <a href="${esc(hrefOf(L.linkedin))}" target="_blank" rel="noopener" data-shift="l">linkedin ${hint("⇧L")}</a>`,
  `    <button type="button" class="run" data-cmd="hack" data-shift="h" data-js hidden>hack ${hint("⇧H")}</button>`,
  `    <button type="button" class="run" data-cmd="theme" data-shift="t" data-js hidden>theme ${hint("⇧T")}</button>`,
  `    <button type="button" class="run" data-cmd="help" data-shift="?" data-js hidden>help ${hint("?")}</button>`,
].join("\n");

const bar = (m) => "█".repeat(Math.max(1, Math.round(m / 2)));
const procRows = [
  `        <tr><td class="st run">running</td><td class="opt">${edu0.start}</td><td>${esc(edu0.program)}<span class="sub"> · ${esc(edu0.short)}</span></td><td class="opt">${esc(edu0.short)}</td><td>exp. ${edu0.end}</td></tr>`,
  ...D.experience.map((e) => {
    const running = isCurrent(e);
    const m = running ? null : months(e.start, e.end);
    return `        <tr><td class="st ${running ? "run" : "done"}">${running ? "running" : "done"}</td><td class="opt">${e.start}</td><td>${h(e.title)}<span class="sub"> · ${esc(e.org)}</span></td><td class="opt">${esc(e.org)}</td><td>${m ? `<span class="bar">${bar(m)}</span> ${m} mo` : "now"}</td></tr>`;
  }),
].join("\n");

page({
  file: "index.html",
  title: fullTitle, desc: description,
  meta: metaTags("", fullTitle, description) + jsonLd(),
  bodyAttrs: ` class="landing-page" data-root="" data-page="landing"`,
  body: render(read("templates/index.body.html"), { logo, handle: P.handle, host: P.host, fetchRows, keys, procRows, console: consoleHtml }),
  scripts: scriptsInner(""),
});

// ---------- portfolio ----------
const cta = [
  `        <a class="btn" href="${esc(cvHref(""))}"${cvAttrs}>${hasResume ? "Download CV" : "Print CV"}</a>`,
  `        <a href="${esc(mailHref)}">${isTodo(L.email) ? h("TODO email") : esc(L.email)}</a>`,
  `        ${ext(L.github, shortUrl(L.github, "github.com/TODO"))}`,
  `        ${ext(L.linkedin, shortUrl(L.linkedin, "linkedin.com/TODO"))}`,
].join("\n");
const metaRows = [
  row("aspiring", P.targets.map(esc).join(" · ")),
  row("interests", P.interests.map(esc).join(" · ")),
  row("location", `${esc(P.location)} · ${esc(P.arrangement.toLowerCase())}`),
  row("graduating", `${monthYear(edu0.end)} (expected)`),
].join("\n");

const xp = (when, headingHtml, subHtml, bullets, id = "") =>
  `      <article class="xp"${id ? ` id="${id}"` : ""}>
        <p class="when">${when}</p>
        <h3>${headingHtml}</h3>
${subHtml ? `        <p class="where">${subHtml}</p>\n` : ""}${bullets.length ? `        <ul>\n${bullets.map((b) => `          <li>${h(b)}</li>`).join("\n")}\n        </ul>\n` : ""}      </article>`;

const education = D.education.map((e) =>
  xp(fmtRange(e.start, e.end, e.expected), `${esc(e.program)}${e.short ? `, ${esc(e.short)}` : ""}`, esc(e.school), e.details)).join("\n");
const firstOpen = D.experience.findIndex((e) => e.bullets.length);
const experience = D.experience.map((e, i) => {
  const running = isCurrent(e);
  const when = `${fmtRange(e.start, e.end)}${running ? "" : ` (${months(e.start, e.end)} mo)`}`;
  const head = [`<span class="when">${when}</span>`, `<span class="ttl">${h(e.title)}</span>`, `<span class="org">${esc(e.org)}${e.location ? `<small class="loc">${esc(e.location)}</small>` : ""}</span>`, `<span class="st ${running ? "run" : "done"}">${running ? "running" : "done"}</span>`].join(" ");
  if (!e.bullets.length) return `      <div class="job static" id="exp-${e.id}">
        <p class="jobhead">${head}</p>
      </div>`;
  return `      <details class="job" name="exp" id="exp-${e.id}"${i === firstOpen ? " open" : ""}>
        <summary>${head}</summary>
        <ul>
${e.bullets.map((b) => `          <li>${h(b)}</li>`).join("\n")}
        </ul>
      </details>`;
}).join("\n");
const certs = (D.certifications || []).map((c) => `          <li>${h(c)}</li>`).join("\n");
const projectRows = D.projects.map((p) =>
  `        <li><a href="projects/${p.id}.html"><span class="yr">${esc(p.date.slice(0, 4))}</span><span><span class="name">${esc(p.id)}</span><span class="what">${h(p.summary)}</span><span class="stack">${p.tools.map(h).join(" · ")}${p.private ? " · private repo" : ""}</span></span></a></li>`).join("\n");
const skills = D.skills.map((g) => row(esc(g.label), g.items.map(esc).join(", "))).join("\n");
const contact = [
  `        <a href="${esc(mailHref)}">${isTodo(L.email) ? h("TODO email") : esc(L.email)}</a><br>`,
  `        ${ext(L.github, shortUrl(L.github, "github.com/TODO"))}<br>`,
  `        ${ext(L.linkedin, shortUrl(L.linkedin, "linkedin.com/TODO"))}<br>`,
  `        <a href="${esc(cvHref(""))}"${cvAttrs}>${hasResume ? "resume.pdf" : "cv (print / save as PDF)"}</a><br>`,
  `        <span class="muted">${esc(P.location)} · ${esc(P.arrangement.toLowerCase())}</span>`,
].join("\n");

page({
  file: "portfolio.html",
  title: `${P.name} | Portfolio`, desc: description,
  meta: metaTags("portfolio.html", `${P.name} | Portfolio`, description) + jsonLd(),
  bodyAttrs: ` class="paged" data-root=""`,
  body: render(read("templates/portfolio.body.html"), {
    rail: rail(""), name: h(P.name), lede: esc(P.summary[0]), status: esc(P.status), cta,
    summaryRest: esc(P.summary.slice(1).join(" ")), metaRows, education, certs, experience, projectRows, skills, contact, dock,
  }),
  scripts: scriptsInner(""),
});

// ---------- projects ----------
const old = exists("projects") ? readdirSync(join(ROOT, "projects")).filter((f) => f.endsWith(".html")) : [];
const wanted = new Set(D.projects.map((p) => `${p.id}.html`));
for (const f of old) if (!wanted.has(f)) console.warn(`note: projects/${f} is not in site.json (stale, safe to delete)`);
const repoLink = (p) => (p.repo ? `<a href="${esc(p.repo)}" target="_blank" rel="noopener">${esc(shortUrl(p.repo))}</a>` : p.private ? "private repository (details on request)" : p.internal ? "work project (no public repo)" : "-");
for (const p of D.projects) {
  const pm = [
    row("year", esc(p.date.slice(0, 4))), ...(p.context ? [row("context", h(p.context))] : []),
    ...(p.role ? [row("role", esc(p.role))] : []), row("tools", p.tools.map(h).join(", ")), row("source", repoLink(p)),
    ...(p.demo ? [row("live demo", `<a href="${esc(p.demo)}" target="_blank" rel="noopener">${esc(shortUrl(p.demo))}</a>`)] : []),
  ].join("\n");
  const sec = (title, html) => `      <h3>${title}</h3>\n${html}\n`;
  const list = (items) => `      <ul>\n${items.map((x) => `        <li>${h(x)}</li>`).join("\n")}\n      </ul>`;
  const sections = [
    `      <p class="lede2">${h(p.summary)}</p>\n`,
    p.highlights ? sec("What it does", list(p.highlights)) : "",
    p.problem ? sec("Problem", `      <p>${h(p.problem)}</p>`) : "",
    p.built ? sec("What I built", list(p.built)) : "",
    p.decisions ? sec("Method and decisions", `      <p>${h(p.decisions)}</p>`) : "",
    p.results ? sec("Results", `      <p>${h(p.results)}</p>`) : "",
    p.wentWrong ? sec("What went wrong", `      <p>${h(p.wentWrong)}</p>`) : "",
    ...(p.images || []).map((im) => `      <figure><img${im.h > im.w * 1.3 ? ' class="tall"' : ""} src="../${esc(im.src)}" alt="${esc(im.alt)}" width="${im.w}" height="${im.h}" loading="lazy" decoding="async"><figcaption>${esc(im.alt)}</figcaption></figure>`),
    p.figure ? (isTodo(p.figure.src)
      ? `      <figure><div class="todo placeholder">${esc(p.figure.alt)}</div><figcaption>No real IPs, hostnames or credentials in screenshots.</figcaption></figure>`
      : `      <figure><img src="../${esc(p.figure.src)}" alt="${esc(p.figure.alt)}" loading="lazy"><figcaption>${esc(p.figure.alt)}</figcaption></figure>`) : "",
  ].filter(Boolean).join("\n");
  const title = `${p.title} | ${P.name}`;
  page({
    file: `projects/${p.id}.html`, prefix: "../",
    title, desc: isTodo(p.summary) ? p.title : p.summary,
    meta: metaTags(`projects/${p.id}.html`, title, isTodo(p.summary) ? p.title : p.summary),
    bodyAttrs: ` data-root="../"`,
    body: render(read("templates/project.body.html"), { rail: rail("../"), id: p.id, title: esc(p.title), metaRows: pm, sections, dock }),
    scripts: scriptsInner("../"),
  });
}

// ---------- 404 ----------
page({ file: "404.html", prefix: "/", title: `Not found | ${P.name}`, desc: "Page not found.", body: render(read("templates/404.body.html"), {}) });

// ---------- terminal data (js/content.js) ----------
const cmdLine = (name, desc) => "  " + name.padEnd(14) + desc;
const welcome = [
  "> hello, visitor.", "> welcome to my portfolio.", ">", `> i'm ${P.name},`,
  "> a cs student aspiring to work in", "> cybersecurity & networking.", "", "commands:",
  cmdLine("enter", "open the full site"), cmdLine("cv", "download my CV"), cmdLine("tree", "every page, as a tree"),
  cmdLine("/experience", "my work history"), cmdLine("hack", "hacker-typer mode"), cmdLine("nmap", "scan for open sections"), cmdLine("help", "everything else"),
  "", "press Enter to go in.", "in a hurry? type cv.",
];
const guide = [
  "around the site:", cmdLine("tree", "every page, as a tree"), cmdLine("/experience", "my work history"),
  cmdLine("cat <file>", "e.g. cat kpmg"), cmdLine("cv", "download my CV"), cmdLine("hack", "hacker-typer mode"),
  cmdLine("nmap", "scan the open sections"),
  cmdLine("~", "open the console"),
  cmdLine("landing", "back to the landing page"),
];
const file = (lines, note) => ({ type: "file", lines, ...(note ? { note } : {}) });
const dir = (children) => ({ type: "dir", children });
const ymd = (s) => s;
const fs = dir({
  "about.txt": file([
    ...P.summary, "", `aspiring: ${P.targets.join(", ")}`, `interests: ${P.interests.join(", ")}`, `status: ${P.status}`, "",
    "Next: [[education|portfolio.html#education]] · [[experience|portfolio.html#experience]] · [[projects|portfolio.html#projects]] · [[contact|portfolio.html#contact]]",
  ]),
  education: dir(Object.fromEntries(D.education.map((e, i) => [
    `${(e.short || e.school.split(/[ ,]/)[0]).toLowerCase()}.txt`,
    file([`${e.school}`, `${e.program}  |  ${fmtRange(e.start, e.end, e.expected)}`, ...e.details.map((d) => `- ${d}`)], `${ymd(e.start)} → ${ymd(e.end)}`),
  ]))),
  experience: dir(Object.fromEntries(D.experience.map((e) => [
    `${e.id}.txt`,
    file([e.title, `${e.org}${e.location ? `, ${e.location}` : ""}  |  ${fmtRange(e.start, e.end)}`, "", ...e.bullets.map((b) => `- ${b}`)], `${e.start} → ${e.end}`),
  ]))),
  projects: dir(Object.fromEntries(D.projects.map((p) => [
    `${p.id}.txt`, file([p.title, p.summary, `tools: ${p.tools.join(", ")}`, ...(p.role ? [`role: ${p.role}`] : []), ...(p.repo ? [`repo: [[${shortUrl(p.repo)}|${p.repo}]]`] : p.private ? ["repo: private (details on request)"] : []), ...(p.demo ? [`demo: [[${shortUrl(p.demo)}|${p.demo}]]`] : []), "", `[[open project page|projects/${p.id}.html]]`]),
  ]))),
  "certifications.txt": file(D.certifications || []),
  "skills.txt": file(D.skills.map((g) => `${g.label.padEnd(11)} ${g.items.join(", ")}`)),
  "contact.txt": file([
    `email     ${isTodo(L.email) ? "TODO" : `[[${L.email}|mailto:${L.email}]]`}`,
    `github    ${isTodo(L.github) ? "TODO" : `[[${shortUrl(L.github)}|${L.github}]]`}`,
    `linkedin  ${isTodo(L.linkedin) ? "TODO" : `[[${shortUrl(L.linkedin)}|${L.linkedin}]]`}`,
    hasResume ? `resume    [[resume.pdf|${L.resume}]]` : "resume    type cv to print or save as PDF",
    `location  ${P.location} · ${P.arrangement.toLowerCase()}`,
  ]),
});
write("js/content.js",
  `/* GENERATED by build.mjs from data/site.json. Do not edit; edit the data file and rebuild. */\nwindow.SITE = ${JSON.stringify({ name: P.name, links: { email: isTodo(L.email) ? null : L.email, github: isTodo(L.github) ? null : L.github, linkedin: isTodo(L.linkedin) ? null : L.linkedin, resume: hasResume ? L.resume : null }, handle: P.handle, host: P.host, welcome, guide, fs }, null, 2)};\n`);

// ---------- sitemap + robots ----------
if (!isTodo(D.site.url)) {
  const urls = ["", "portfolio.html", ...D.projects.map((p) => `projects/${p.id}.html`)];
  write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${esc(abs(u))}</loc></url>`).join("\n")}\n</urlset>\n`);
  write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${abs("sitemap.xml")}\n`);
}

// ======================= validation =======================
const errors = [];   // always fail
const pending = [];  // fail only with --strict

// 1. placeholders
const walk = (v, path) => {
  if (typeof v === "string") { if (isTodo(v)) pending.push(`placeholder at ${path}: ${v}`); }
  else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, path ? `${path}.${k}` : k);
};
walk(D, "");
if (!hasResume) console.warn(`note: ${L.resume} not found; CV links open the print view of the portfolio instead.`);
if (!hasOg) console.warn("note: assets/og.png (1200x630) not found; link previews will be text-only.");
if (!exists("assets/favicon.svg")) errors.push("missing file: assets/favicon.svg");

// 2. generated html: links, inline styles/scripts
const htmlFiles = ["index.html", "portfolio.html", "404.html", ...D.projects.map((p) => `projects/${p.id}.html`)];
const optionalTargets = new Set(["assets/resume.pdf", "assets/og.png"]);
for (const f of htmlFiles) {
  const html = read(f);
  if (/\sstyle\s*=/.test(html)) errors.push(`${f}: inline style attribute (blocked by CSP)`);
  if (/<script(?![^>]*\bsrc=)(?![^>]*ld\+json)[^>]*>/.test(html)) errors.push(`${f}: inline script (blocked by CSP)`);
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const raw = m[1];
    if (/^(https?:|mailto:|#)/.test(raw)) continue;
    const [pathPart, frag] = [raw.split("#")[0].split("?")[0], raw.split("#")[1]];
    const rel = pathPart.startsWith("/") ? pathPart.slice(1) : join(dirname(f), pathPart).replace(/\\/g, "/");
    const target = pathPart === "" ? f : rel;
    if (optionalTargets.has(target) && !exists(target)) continue;
    if (!exists(target)) { errors.push(`${f}: broken link ${raw}`); continue; }
    if (frag && target.endsWith(".html") && !read(target).includes(`id="${frag}"`)) errors.push(`${f}: missing anchor #${frag} in ${target}`);
  }
}

// 2b. structure: viewport meta, every snap page has a heading, details have summaries
if (!read("templates/layout.html").includes("viewport-fit=cover")) errors.push("layout: viewport meta missing viewport-fit=cover");
{
  const pf = read("portfolio.html");
  const pages = pf.split('<div class="page').slice(1);
  pages.forEach((p, i) => { if (!/<h2/.test(p.split('<div class="page')[0])) errors.push(`portfolio.html: page ${i + 1} has no <h2>`); });
  const dets = (pf.match(/<details/g) || []).length, sums = (pf.match(/<summary/g) || []).length;
  if (dets !== sums) errors.push("portfolio.html: <details> without <summary>");
}

// 2c. projects: repo links and images
for (const p of D.projects) {
  if (p.repo && !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(p.repo)) errors.push(`project ${p.id}: repo must be an https://github.com/owner/name URL`);
  if (!p.repo && !p.private && !p.internal) errors.push(`project ${p.id}: needs a repo URL, or private: true, or internal: true`);
  for (const im of p.images || []) if (!exists(im.src)) errors.push(`project ${p.id}: missing image ${im.src}`);
}

// 3. terminal widths (phones show ~40 monospace columns)
for (const l of [...welcome, ...guide]) if (l.length > 40) errors.push(`terminal line over 40 chars: "${l}"`);

// 4. contrast
const css = read("css/style.css");
const tokens = (selector) => {
  const i = css.indexOf(`${selector} {`);
  if (i < 0) { errors.push(`css: block not found: ${selector}`); return {}; }
  const body = css.slice(i, css.indexOf("}", i));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2].toLowerCase()]));
};
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const themes = { dark: tokens(":root"), light: tokens(':root[data-theme="light"]'), "light (system)": tokens(':root:not([data-theme="dark"])') };
if (JSON.stringify(themes.light) !== JSON.stringify(themes["light (system)"])) errors.push("css: light theme tokens differ between [data-theme=light] and the prefers-color-scheme block");
const checks = [
  ["fg", "bg", 4.5], ["muted", "bg", 4.5], ["accent", "bg", 4.5], ["accent2", "bg", 4.5], ["ok", "bg", 4.5], ["err", "bg", 4.5],
  ["fg", "bg2", 4.5], ["muted", "bg2", 4.5], ["accent", "bg2", 4.5], ["accent-fg", "accent", 4.5], ["border", "bg", 3], ["border", "bg2", 3],
];
const report = [];
for (const name of ["dark", "light"]) {
  const t = themes[name];
  for (const [a, b, min] of checks) {
    if (!t[a] || !t[b]) { errors.push(`css: token --${a} or --${b} missing in ${name} theme`); continue; }
    const r = ratio(t[a], t[b]);
    report.push(`${name.padEnd(5)} ${a.padEnd(9)} on ${b.padEnd(6)} ${r.toFixed(2)} (min ${min})`);
    if (r < min) errors.push(`contrast ${name}: --${a} on --${b} is ${r.toFixed(2)}, needs ${min}`);
  }
}
if (process.argv.includes("--contrast")) console.log(report.join("\n"));

// ---------- report ----------
console.log(`built ${htmlFiles.length} pages, js/content.js${isTodo(D.site.url) ? "" : ", sitemap.xml, robots.txt"}`);
if (pending.length) {
  console.log(`\n${pending.length} placeholder(s) still to fill${STRICT ? " (blocking in --strict)" : " (highlighted on the page)"}:`);
  pending.forEach((p) => console.log("  - " + p));
}
if (errors.length) {
  console.error(`\n${errors.length} error(s):`);
  errors.forEach((e) => console.error("  x " + e));
}
process.exit(errors.length || (STRICT && pending.length) ? 1 : 0);
