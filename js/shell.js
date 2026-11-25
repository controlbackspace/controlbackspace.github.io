/* Terminal, theme toggle, intros and key shortcuts. The site works fully without this file.
   Content comes from js/content.js, which build.mjs generates from data/site.json. */
(() => {
  const root = document.body.dataset.root || "";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const params = new URLSearchParams(location.search);
  const body = document.body;
  const htmlEl = document.documentElement;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const { links, welcome, guide, fs: FS, handle = "visitor", host = "portfolio" } = window.SITE;
  const landing = body.dataset.page === "landing";
  const paged = body.classList.contains("paged");
  const SECTION_FOR = { "about.txt": "summary", education: "education", experience: "experience", projects: "projects", "certifications.txt": "certifications", "skills.txt": "skills", "contact.txt": "contact" };

  // ---------- Theme and CRT mode (head.js already applied the saved values before paint) ----------
  const store = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} };
  const setTheme = (t) => { htmlEl.dataset.theme = t; store("theme", t); };
  const currentTheme = () => htmlEl.dataset.theme || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  const toggleCrt = () => {
    const on = !("crt" in htmlEl.dataset);
    if (on) htmlEl.dataset.crt = ""; else delete htmlEl.dataset.crt;
    store("crt", on ? "1" : null);
    return on;
  };
  const toggle = document.getElementById("theme-toggle");
  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener("click", () => setTheme(currentTheme() === "dark" ? "light" : "dark"));
  }

  // ---------- Intros: a boot log on the landing page, a short decrypt bar on the portfolio ----------
  // The boot log plays once per browser session; "access granted" also replays on every refresh.
  // Both are skippable with any key or tap, and never run with reduced motion or ?nointro.
  const introsOff = reduce || params.has("nointro") || params.has("print");
  const reloaded = performance.getEntriesByType?.("navigation")[0]?.type === "reload";
  const once = (key) => {
    if (introsOff) return false;
    try { if (sessionStorage.getItem(key)) return false; sessionStorage.setItem(key, "1"); return true; } catch { return false; }
  };
  const overlay = (cls) => {
    const el = document.createElement("div");
    el.className = `intro ${cls}`;
    el.setAttribute("aria-hidden", "true");
    body.append(el);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      removeEventListener("keydown", onKey, true);
      el.classList.add("out");
      setTimeout(() => el.remove(), 260);
    };
    // The key that skips the intro does only that (Enter must not also jump into the portfolio)
    const onKey = (e) => { if (["Shift", "Control", "Alt", "Meta"].includes(e.key)) return; e.preventDefault(); e.stopImmediatePropagation(); finish(); };
    addEventListener("keydown", onKey, true);
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); finish(); });
    return { el, finish, isDone: () => done };
  };
  const okLine = (text) => {
    const d = document.createElement("div");
    const tag = document.createElement("span");
    tag.className = "ok";
    tag.textContent = "  OK  ";
    d.append("[", tag, "] " + text);
    return d;
  };
  if (landing && once("intro-boot")) {
    const { el, finish, isDone } = overlay("boot");
    const pre = document.createElement("pre");
    el.append(pre);
    const procs = Object.keys((FS.children.experience || { children: {} }).children).length + 1;
    const stamp = (n) => `[${n.toFixed(6).padStart(12)}] `;
    const lines = [
      stamp(0) + `Linux version 6.12.0-${host} (${handle}@${host})`,
      stamp(0.004211) + "Command line: BOOT_IMAGE=/vmlinuz ro quiet",
      stamp(0.118034) + "Mounting /home/visitor ...",
      ["Mounted /home/visitor."],
      ["Started fastfetch.service - who I am."],
      [`Started btop.service - ${procs} processes.`],
      ["Started console.service - press ~ anytime."],
      ["Reached target portfolio.target."],
      "",
      `${host} login: visitor (automatic login)`,
    ];
    (async () => {
      for (const l of lines) {
        if (isDone()) return;
        pre.append(Array.isArray(l) ? okLine(l[0]) : Object.assign(document.createElement("div"), { textContent: l || " " }));
        await sleep(Array.isArray(l) ? 110 : 70);
      }
      await sleep(380);
      finish();
    })();
  }
  if (paged && (once("intro-portfolio") || (reloaded && !introsOff))) {
    const { el, finish, isDone } = overlay("decrypt");
    const label = document.createElement("p");
    label.textContent = "decrypting ~/portfolio";
    const bar = document.createElement("p");
    el.append(label, bar);
    (async () => {
      const W = 24;
      for (let i = 0; i <= W; i++) {
        if (isDone()) return;
        bar.textContent = `[${"#".repeat(i)}${".".repeat(W - i)}] ${String(Math.round((i / W) * 100)).padStart(3)}%`;
        await sleep(22 + Math.random() * 18);
      }
      label.textContent = "access granted";
      label.className = "ok";
      await sleep(260);
      finish();
    })();
  }

  // ---------- Section headings decrypt into place every time they scroll into view (down or up) ----------
  if (!reduce && "IntersectionObserver" in window) {
    const GLYPHS = "!<>-_\\/[]{}=+*^?#01";
    const DURATION = 1200; // ms to resolve a heading: raise to slow it down
    const SWAP = 70; // ms between glyph changes, so the noise is readable rather than a flicker
    const heads = [...document.querySelectorAll(".shell main section > h2, .kicker + h1")];
    const text = new Map(heads.map((h) => [h, h.textContent]));
    const run = new Map(); // heading -> id of its latest animation, so a replay cancels the old one
    const scramble = (el) => {
      const word = text.get(el);
      const id = (run.get(el) || 0) + 1;
      run.set(el, id);
      el.setAttribute("aria-label", word); // screen readers get the real word, not the noise
      const start = performance.now();
      let last = -SWAP;
      const step = (t) => {
        if (run.get(el) !== id) return;
        const p = Math.min(1, (t - start) / DURATION);
        if (p === 1) { el.textContent = word; return; }
        if (t - last >= SWAP) {
          last = t;
          const keep = Math.floor(p * word.length);
          el.textContent = word.slice(0, keep) + [...word.slice(keep)].map((c) => (c === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join("");
        }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    const armed = new Set(heads); // a heading replays only after it has fully left the screen
    const seen = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (!en.isIntersecting) armed.add(en.target);
      else if (en.intersectionRatio >= 0.6 && armed.delete(en.target)) scramble(en.target);
    }), { threshold: [0, 0.6] });
    heads.forEach((h) => seen.observe(h));
  }

  // Portfolio opened with ?print (the CV link when there is no PDF yet): open the print dialog
  if (paged && params.has("print")) {
    history.replaceState(null, "", location.pathname + location.hash);
    addEventListener("load", () => setTimeout(() => window.print(), 300), { once: true });
  }

  // ---------- Terminal ----------
  const consoleEl = document.getElementById("console");
  if (!consoleEl || typeof consoleEl.showModal !== "function") return;
  const input = document.getElementById("cmd-input"); // console input
  const out = document.getElementById("cmd-out"); // console log: every command prints here
  const quick = document.getElementById("quick-input"); // landing prompt at the bottom (launches commands)
  const quickLabel = document.querySelector('label[for="quick-input"]');
  const hist = [];
  let hi = 0;
  let cwd = []; // path segments from root
  let token = 0; // cancels an in-flight reveal
  let skip = false;
  let typing = 0; // id of the typeEmit in progress, 0 if none

  const promptText = () => `visitor@${host}:${cwd.length ? "~/" + cwd.join("/") : "~"}$`;
  const updatePrompt = () => { if (quickLabel) quickLabel.textContent = promptText(); };

  // "[[text|href]]" -> link. Hrefs are relative to the site root.
  const toNode = (line) => {
    const div = document.createElement("div");
    const re = /\[\[([^|\]]+)\|([^\]]+)\]\]/g;
    let last = 0, m;
    while ((m = re.exec(line))) {
      div.append(line.slice(last, m.index));
      const a = document.createElement("a");
      a.textContent = m[1];
      a.href = /^(https?:|mailto:)/.test(m[2]) ? m[2] : root + m[2];
      div.append(a);
      last = re.lastIndex;
    }
    div.append(line.slice(last) || " ");
    return div;
  };

  const emit = async (lines, { instant = false, delay = 28 } = {}) => {
    const my = ++token;
    typing = 0;
    skip = false;
    for (const line of lines) {
      if (my !== token) return;
      out.append(toNode(line));
      out.scrollTop = out.scrollHeight;
      if (!instant && !reduce && !skip) await sleep(delay);
    }
  };

  // Types lines out character by character. Any key or click finishes it instantly.
  const typeEmit = async (lines) => {
    const my = ++token;
    typing = my;
    skip = false;
    out.setAttribute("aria-live", "off");
    try { await typeLines(lines, my); }
    finally { if (typing === my) typing = 0; out.setAttribute("aria-live", "polite"); }
  };
  const typeLines = async (lines, my) => {
    for (const line of lines) {
      if (my !== token) return;
      const div = document.createElement("div");
      out.append(div);
      if (!reduce) {
        for (let i = 1; i <= line.length && !skip; i++) {
          if (my !== token) return;
          div.textContent = line.slice(0, i);
          out.scrollTop = out.scrollHeight;
          await sleep(14);
        }
      }
      div.textContent = line || " ";
      out.scrollTop = out.scrollHeight;
      if (!reduce && !skip) await sleep(110);
    }
  };
  ["keydown", "pointerdown"].forEach((ev) => document.addEventListener(ev, () => { skip = true; }, true));

  // Hacker-typer mode: every key (or tap on the log) reveals the next chunk of the portfolio.
  let hack = null;
  const basePh = input.placeholder;
  const hackScript = () => {
    const strip = (l) => l.split("[[").map((p, i) => (i ? p.replace(/^([^|\]]+)\|[^\]]+\]\]/, "$1") : p)).join("");
    const walk = (node, path) => Object.entries(node.children).flatMap(([n, c]) =>
      c.type === "dir" ? walk(c, path + n + "/") : [`$ cat ${path}${n}`, ...c.lines.map(strip), ""]);
    return [`$ ssh visitor@${host}`, "connection established.", "", ...walk(FS, "")].join("\n");
  };
  const startHack = () => {
    token++; // stop any typing in progress
    typing = 0;
    out.replaceChildren();
    const el = document.createElement("div");
    out.append(el);
    hack = { text: hackScript(), pos: 0, el };
    input.placeholder = "mash any key · Esc to exit";
  };
  const stepHack = (n) => {
    if (!hack) return;
    hack.pos = Math.min(hack.text.length, hack.pos + n);
    hack.el.textContent = hack.text.slice(0, hack.pos);
    out.scrollTop = out.scrollHeight;
    if (hack.pos >= hack.text.length) stopHack("ACCESS GRANTED. Type help to keep exploring.");
  };
  const stopHack = (msg) => {
    hack = null;
    input.placeholder = basePh;
    if (msg) out.append(toNode(msg));
    out.scrollTop = out.scrollHeight;
  };
  out.addEventListener("pointerdown", () => stepHack(14));

  // cmatrix: falling glyphs over the whole screen. Any key or tap exits; it also stops by itself.
  const matrix = () => {
    const c = document.createElement("canvas");
    c.className = "matrix";
    c.setAttribute("aria-hidden", "true");
    const hint = document.createElement("p");
    hint.className = "matrix-hint";
    hint.textContent = "press any key or tap to exit";
    body.append(c, hint);
    const ctx = c.getContext("2d");
    const css = getComputedStyle(htmlEl);
    const fg = css.getPropertyValue("--ok").trim() || "#a6e3a1";
    const bg = css.getPropertyValue("--bg").trim() || "#1e1e2e";
    const size = 16;
    const glyphs = "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄ0123456789ABCDEF<>/{}[]$#";
    let cols = 0, drops = [];
    const fit = () => {
      c.width = innerWidth; c.height = innerHeight;
      cols = Math.ceil(c.width / size);
      drops = Array.from({ length: cols }, () => -Math.floor(Math.random() * 40));
      ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height);
    };
    fit();
    addEventListener("resize", fit);
    let raf = 0, last = 0;
    const draw = (t) => {
      raf = requestAnimationFrame(draw);
      if (t - last < 55) return;
      last = t;
      ctx.globalAlpha = 0.14; ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height);
      ctx.globalAlpha = 1; ctx.fillStyle = fg; ctx.font = `${size}px ui-monospace, Consolas, monospace`;
      for (let i = 0; i < cols; i++) {
        if (drops[i] >= 0) ctx.fillText(glyphs[(Math.random() * glyphs.length) | 0], i * size, drops[i] * size);
        drops[i] = drops[i] * size > c.height && Math.random() > 0.975 ? 0 : drops[i] + 1;
      }
    };
    raf = requestAnimationFrame(draw);
    const stop = () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      removeEventListener("resize", fit);
      removeEventListener("keydown", stop, true);
      removeEventListener("pointerdown", stop, true);
      c.remove(); hint.remove();
    };
    const timer = setTimeout(stop, 20000);
    setTimeout(() => { addEventListener("keydown", stop, true); addEventListener("pointerdown", stop, true); }, 150);
  };

  const resolve = (arg) => {
    const parts = (arg || "").split("/").filter(Boolean);
    const segs = /^[\/~]/.test(arg || "") ? [] : [...cwd];
    for (const p of parts) {
      if (p === "~" || p === ".") continue;
      if (p === "..") segs.pop();
      else segs.push(p);
    }
    let node = FS;
    for (const s of segs) {
      if (node.type !== "dir" || !node.children[s]) return null;
      node = node.children[s];
    }
    return { node, segs };
  };
  // Every file/dir with its path, so "cat nivara" works from anywhere
  const allNodes = (node = FS, segs = []) =>
    Object.entries(node.children || {}).flatMap(([n, c]) => [{ segs: [...segs, n], node: c }, ...allNodes(c, [...segs, n])]);
  // lenient lookup: "flyrank-ai" finds experience/flyrank-ai.txt
  const lookup = (arg) => {
    let r = resolve(arg);
    if (r) return r;
    if (arg) { r = resolve(arg + ".txt"); if (r) return r; }
    if (arg && !arg.includes("/")) {
      const hits = allNodes().filter((x) => x.node.type === "file" && x.segs[x.segs.length - 1].replace(/.txt$/, "") === arg.replace(/.txt$/, ""));
      if (hits.length === 1) return hits[0];
    }
    return null;
  };
  const noFlags = (arg) => arg.split(/\s+/).filter((a) => a && !a.startsWith("-")).join(" ");

  const treeLines = (node, prefix = "") => {
    const names = Object.keys(node.children);
    return names.flatMap((name, i) => {
      const child = node.children[name];
      const last = i === names.length - 1;
      const base = `${prefix}${last ? "└── " : "├── "}${name}${child.type === "dir" ? "/" : ""}`;
      const line = child.note ? `${base} ${"·".repeat(Math.max(2, 36 - base.length))} ${child.note}` : base;
      return [line, ...(child.type === "dir" ? treeLines(child, prefix + (last ? "    " : "│   ")) : [])];
    });
  };

  const goTo = (path, msg = "opening…") => { location.href = root + path; return [msg]; };
  const sectionLink = (id) => `[[${id}|portfolio.html#${id}]]`;

  const commands = {
    help: () => [
      "navigate",
      "  ls [path]      list a directory",
      "  cd <path>      change directory",
      "  cat <file>     read a file",
      "  tree [path]    the whole site as a tree",
      "  open <path>    jump to that section",
      "  portfolio      open the portfolio",
      "  landing        back to the boot screen",
      "",
      "reach me",
      "  cv             download / print my CV",
      "  email          write to me",
      "  github         open my GitHub",
      "  linkedin       open my LinkedIn",
      "  whois          who runs this host",
      "",
      "recon & fun",
      "  nmap           scan for open sections",
      "  hack           hacker-typer mode",
      "  matrix         wake up, visitor",
      "  crt            toggle CRT scanlines",
      "  theme          light / dark",
      "",
      "shell",
      "  whoami  pwd  history  date  uname",
      "  echo  clear  close",
      "",
      "shortcuts: /experience /projects /skills",
      "keys: Tab completes, ↑/↓ history,",
      "      Esc or ~ closes the console",
    ],
    ls: (arg) => {
      const p = noFlags(arg);
      const r = lookup(p);
      if (!r) return [`ls: cannot access '${p}': No such file or directory`];
      if (r.node.type === "file") return [p];
      return [Object.entries(r.node.children).map(([n, c]) => n + (c.type === "dir" ? "/" : "")).join("   ")];
    },
    cd: (arg) => {
      if (!arg || arg === "~") { cwd = []; updatePrompt(); return []; }
      const r = resolve(arg);
      if (!r) return [`cd: ${arg}: No such file or directory`];
      if (r.node.type !== "dir") return [`cd: ${arg}: Not a directory`];
      cwd = r.segs; updatePrompt(); return [];
    },
    pwd: () => [cwd.length ? "/home/visitor/" + cwd.join("/") : "/home/visitor"],
    cat: (arg) => {
      if (!arg) return ["usage: cat <file>   (try: cat about)"];
      const r = lookup(arg);
      if (!r) return [`cat: ${arg}: No such file or directory`];
      if (r.node.type === "dir") return [`cat: ${arg}: Is a directory (try ls or tree)`];
      return r.node.lines;
    },
    tree: (arg) => {
      const r = lookup(noFlags(arg));
      if (!r) return [`tree: ${arg}: no such directory`];
      if (r.node.type !== "dir") return [arg];
      const name = r.segs.length ? r.segs[r.segs.length - 1] + "/" : "~";
      const dirs = allNodes(r.node, []).filter((x) => x.node.type === "dir").length;
      const files = allNodes(r.node, []).filter((x) => x.node.type === "file").length;
      return [name, ...treeLines(r.node), "", `${dirs} directories, ${files} files`];
    },
    open: (arg) => {
      const r = lookup(arg);
      if (!r) return [`open: ${arg || ""}: no such file or directory`];
      if (r.segs[0] === "projects" && r.segs[1]) return goTo(`projects/${r.segs[1].replace(/\.txt$/, "")}.html`);
      const id = SECTION_FOR[r.segs[0]];
      if (!id) return ["nothing to open here"];
      const el = document.getElementById(id);
      if (el) { closeConsole(); el.scrollIntoView(); history.pushState(null, "", `#${id}`); return [`jumped to ~/${id}`]; }
      return goTo(`portfolio.html#${id}`);
    },
    whoami: () => FS.children["about.txt"].lines,
    whois: () => [
      `Domain Name: ${host.toUpperCase()}`,
      `Registrant Name: ${window.SITE.name}`,
      ...(FS.children["contact.txt"].lines.map((l) => "  " + l)),
      "Registrar Status: clientTransferProhibited",
      "",
      `>>> type ${links.email ? "email" : "contact"} to reach the registrant <<<`,
    ],
    nmap: () => {
      const d = new Date();
      return {
        slow: [
          `Starting Nmap 7.95 at ${d.toISOString().slice(0, 16).replace("T", " ")}`,
          `Nmap scan report for ${host} (127.0.0.1)`,
          "Host is up (0.00042s latency).",
          "",
          "PORT      STATE  SERVICE",
          `22/tcp    open   ssh      ${sectionLink("summary")}`,
          `80/tcp    open   http     ${sectionLink("experience")}`,
          `443/tcp   open   https    ${sectionLink("projects")}`,
          `3306/tcp  open   mysql    ${sectionLink("skills")}`,
          `8080/tcp  open   proxy    ${sectionLink("education")}`,
          `25/tcp    open   smtp     ${sectionLink("contact")}`,
          "",
          "Nmap done: 1 IP address (1 host up) scanned in 0.42s",
        ],
      };
    },
    ping: (arg) => {
      const t = arg || host;
      return { slow: [`PING ${t} (127.0.0.1) 56(84) bytes of data.`, ...[1, 2, 3].map((i) => `64 bytes from ${t}: icmp_seq=${i} ttl=64 time=0.0${(Math.random() * 9 + 1) | 0} ms`), "", `--- ${t} ping statistics ---`, "3 packets transmitted, 3 received, 0% packet loss"], delay: 260 };
    },
    uname: (arg) => [/-a/.test(arg) ? `Linux ${host} 6.12.0-${host} #1 SMP x86_64 GNU/Linux` : "Linux"],
    date: () => [new Date().toString()],
    echo: (arg) => [arg],
    history: () => hist.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`),
    welcome: () => ({ typed: welcome }),
    guide: () => ({ typed: guide }),
    enter: () => goTo("portfolio.html"),
    email: () => { if (!links.email) return ["email: not set yet"]; location.href = `mailto:${links.email}`; return [`opening mail to ${links.email}…`]; },
    github: () => { if (!links.github) return ["github: not set yet"]; window.open(links.github, "_blank", "noopener"); return ["opening github…"]; },
    linkedin: () => { if (!links.linkedin) return ["linkedin: not set yet"]; window.open(links.linkedin, "_blank", "noopener"); return ["opening linkedin…"]; },
    cv: () => {
      if (!links.resume) {
        if (paged) { closeConsole(); setTimeout(() => window.print(), 250); return ["opening print view: save as PDF for a copy"]; }
        return goTo("portfolio.html?print", "opening the printable CV…");
      }
      const a = document.createElement("a");
      a.href = root + links.resume; a.download = "resume.pdf";
      body.append(a); a.click(); a.remove();
      return ["downloading resume.pdf…"];
    },
    hire: () => [`great choice. ${links.email ? `[[${links.email}|mailto:${links.email}]]` : "see contact"}`, "or type cv for the full resume."],
    sudo: (arg) => (/^hire/.test(arg) ? commands.hire() : ["visitor is not in the sudoers file. This incident will be reported."]),
    ssh: () => [`already connected: visitor@${host}`],
    rm: (arg) => (/-\w*r/.test(arg) ? ["rm: permission denied. nice try, this incident was logged."] : ["rm: read-only file system"]),
    vim: () => ["you can check out any time you like, but you can never leave. (type :q, kidding: Esc closes)"],
    matrix: () => {
      if (reduce) return ["matrix: skipped, your system asks for reduced motion"];
      closeConsole();
      setTimeout(matrix, 200);
      return ["follow the white rabbit…"];
    },
    crt: () => [`crt: scanlines ${toggleCrt() ? "on" : "off"}`],
    theme: () => { setTheme(currentTheme() === "dark" ? "light" : "dark"); return [`theme: ${currentTheme()}`]; },
    clear: () => { out.replaceChildren(); return []; },
  };
  Object.assign(commands, {
    resume: commands.cv, download: commands.cv, cmatrix: commands.matrix, fastfetch: commands.whoami, neofetch: commands.whoami,
  });

  const run = async (raw) => {
    const text = raw.trim();
    if (!text) return;
    out.append(toNode(`${promptText()} ${text}`.replace(/\[\[/g, "[ [")));
    out.lastChild.className = "echo";
    const [first, ...rest] = text.replace(/^\/+/, "").split(/\s+/);
    const arg = rest.join(" ");
    const name = first.toLowerCase();
    let lines;
    if (Object.hasOwn(commands, name)) lines = commands[name](arg);
    else {
      // "/experience", "experience", "skills" ... treat a bare path as tree (dir) or cat (file)
      const r = lookup(text.replace(/^\/+/, "")) || lookup(first);
      if (r) lines = r.node.type === "dir" ? commands.tree(text.replace(/^\/+/, "")) : r.node.lines;
      else lines = [`${first}: command not found. Type help.`];
    }
    if (lines && lines.typed) await typeEmit(lines.typed);
    else if (lines && lines.slow) await emit(lines.slow, { delay: lines.delay || 70 });
    else if (lines) await emit(lines);
  };

  const complete = (inputEl = input) => {
    const v = inputEl.value.replace(/^\s+/, "");
    const tokens = v.split(/\s+/);
    const last = tokens[tokens.length - 1];
    const firstWord = tokens.length === 1;
    let candidates, base = "";
    if (firstWord && !last.includes("/")) {
      candidates = Object.keys(commands).filter((c) => c.startsWith(last));
    } else if (firstWord && /^\/[^/]*$/.test(last)) {
      candidates = Object.keys(FS.children).filter((n) => n.startsWith(last.slice(1))).map((n) => "/" + n);
    } else {
      const i = last.lastIndexOf("/");
      base = last.slice(0, i + 1);
      const r = resolve(base || ".");
      candidates = r && r.node.type === "dir"
        ? Object.keys(r.node.children).filter((n) => n.startsWith(last.slice(i + 1))).map((n) => base + n + (r.node.children[n].type === "dir" ? "/" : ""))
        : [];
    }
    if (candidates.length === 1) {
      tokens[tokens.length - 1] = candidates[0];
      inputEl.value = tokens.join(" ") + (/\/$/.test(candidates[0]) || !firstWord || candidates[0].startsWith("/") ? "" : " ");
    } else if (candidates.length > 1) {
      out.append(toNode(candidates.map((c) => c.split("/").filter(Boolean).pop() + (c.endsWith("/") ? "/" : "")).join("   ")));
      out.scrollTop = out.scrollHeight;
    }
  };

  // ---------- Console: a native modal <dialog> (focus trap, inert page, Esc and focus return come free) ----------
  const fab = document.getElementById("fab");
  const consoleRow = input.closest(".console-line");
  const quickRow = quick ? quick.closest(".prompt") : null;
  let bannered = false;
  const isOpen = () => consoleEl.open;

  // Typing focus: the screen dims and the prompt lights up
  let idleTimer = 0;
  const focusOff = () => { body.classList.remove("typing"); clearTimeout(idleTimer); };
  const focusOn = () => {
    body.classList.add("typing");
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => { if (!(quick && quick.value) && !input.value) focusOff(); }, 5000);
  };
  const pulse = (row) => {
    if (reduce || !row) return;
    row.classList.remove("pulse");
    void row.offsetWidth; // restart the animation
    row.classList.add("pulse");
  };

  // Exit animation: browsers without discrete display/overlay transitions get a data-closing fade first
  let displayTransition;
  const canTransitionDisplay = () => {
    if (displayTransition !== undefined) return displayTransition;
    if (!window.CSS?.supports?.("transition-behavior", "allow-discrete")) return (displayTransition = false);
    const probe = document.createElement("div");
    probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
    body.append(probe);
    getComputedStyle(probe).display;
    probe.style.display = "none";
    displayTransition = getComputedStyle(probe).display === "block";
    probe.remove();
    return displayTransition;
  };
  const supportsTopLayerExit = () => window.CSS?.supports?.("overlay", "auto") && canTransitionDisplay();

  const openConsole = () => {
    if (isOpen()) { consoleEl.removeAttribute("data-closing"); input.focus({ preventScroll: true }); return; }
    consoleEl.showModal();
    if (fab) fab.setAttribute("aria-expanded", "true");
    if (!bannered) { bannered = true; emit([`${handle}@${host} console. Type help. ~ or Esc closes.`], { instant: true }); }
    input.focus({ preventScroll: true });
    pulse(consoleRow);
  };
  const closeConsole = async () => {
    if (!isOpen() || consoleEl.hasAttribute("data-closing")) return;
    if (!reduce && !supportsTopLayerExit()) {
      consoleEl.setAttribute("data-closing", "");
      const anims = consoleEl.getAnimations({ subtree: true });
      if (anims.length) await Promise.race([Promise.allSettled(anims.map((a) => a.finished)), sleep(400)]);
      if (!consoleEl.hasAttribute("data-closing")) return; // reopened meanwhile
      consoleEl.removeAttribute("data-closing");
    }
    consoleEl.close();
  };
  const toggleConsole = () => (isOpen() ? closeConsole() : openConsole());

  // Esc and light dismiss arrive as "cancel": route them through the animated close
  consoleEl.addEventListener("cancel", (e) => { e.preventDefault(); closeConsole(); });
  consoleEl.addEventListener("close", () => {
    if (fab) fab.setAttribute("aria-expanded", "false");
    focusOff();
    dx = 0; dy = 0; placeWin();
  });
  // closedby="any" fallback (Safari): a press and release both outside the window closes it
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    const outside = (e) => {
      const r = consoleEl.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    consoleEl.addEventListener("pointerdown", (e) => { pressedOutside = outside(e); });
    consoleEl.addEventListener("pointerup", (e) => { if (pressedOutside && outside(e)) closeConsole(); });
  }

  [input, quick].filter(Boolean).forEach((el) => {
    el.addEventListener("focus", focusOn);
    el.addEventListener("input", focusOn);
    el.addEventListener("blur", focusOff);
  });
  if (fab) { fab.hidden = false; fab.addEventListener("click", toggleConsole); }
  const closeBtn = consoleEl.querySelector(".console-close");
  if (closeBtn) closeBtn.addEventListener("click", closeConsole);

  // The window can be dragged by its title bar (desktop only), like a real pop-up
  const consoleBar = document.getElementById("console-bar");
  let dx = 0, dy = 0;
  const placeWin = () => { consoleEl.style.setProperty("--dx", `${dx}px`); consoleEl.style.setProperty("--dy", `${dy}px`); };
  if (consoleBar && !matchMedia("(pointer: coarse)").matches) {
    consoleBar.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button") || e.button !== 0) return;
      const r = consoleEl.getBoundingClientRect();
      const baseL = r.left - dx, baseT = r.top - dy;
      const startX = e.clientX - dx, startY = e.clientY - dy;
      consoleBar.setPointerCapture(e.pointerId);
      consoleBar.classList.add("dragging");
      const move = (ev) => {
        dx = Math.min(Math.max(ev.clientX - startX, -baseL), window.innerWidth - r.width - baseL);
        dy = Math.min(Math.max(ev.clientY - startY, -baseT), window.innerHeight - r.height - baseT);
        placeWin();
      };
      const up = () => {
        consoleBar.classList.remove("dragging");
        consoleBar.removeEventListener("pointermove", move);
        consoleBar.removeEventListener("pointerup", up);
        consoleBar.removeEventListener("pointercancel", up);
      };
      consoleBar.addEventListener("pointermove", move);
      consoleBar.addEventListener("pointerup", up);
      consoleBar.addEventListener("pointercancel", up);
    });
  }

  Object.assign(commands, {
    landing: () => goTo("index.html", "back to the boot screen…"),
    boot: () => commands.landing(),
    exit: () => commands.landing(),
    logout: () => commands.landing(),
    portfolio: () => commands.enter(),
    close: () => { closeConsole(); return []; },
    hack: () => { openConsole(); startHack(); return null; },
  });

  // ---------- Prompt handling (console input and the landing quick prompt) ----------
  const bindPrompt = (el, isQuick) => el.addEventListener("keydown", (e) => {
    if (hack && !isQuick) {
      if (e.key === "Escape") { e.preventDefault(); stopHack("exited hacker mode."); } // keeps the console open
      else if (!e.ctrlKey && !e.metaKey && !e.altKey && !["Shift", "Control", "Alt", "Meta", "Tab"].includes(e.key) && e.code !== "Backquote") { e.preventDefault(); stepHack(4); }
      return;
    }
    if (e.key === "Enter") {
      skip = true;
      const v = el.value;
      if (isQuick && !v.trim()) { commands.enter(); return; }
      if (v.trim()) { hist.push(v.trim()); hi = hist.length; }
      el.value = "";
      if (isQuick) openConsole();
      run(v);
    } else if (e.key === "Tab") { e.preventDefault(); complete(el); }
    else if (e.key === "ArrowUp" && hist.length) { e.preventDefault(); hi = Math.max(0, hi - 1); el.value = hist[hi]; }
    else if (e.key === "ArrowDown") { e.preventDefault(); hi = Math.min(hist.length, hi + 1); el.value = hist[hi] || ""; }
    else if (e.key === "l" && e.ctrlKey) { e.preventDefault(); out.replaceChildren(); }
    else if (e.key === "Escape" && isQuick) { if (el.value) el.value = ""; else el.blur(); }
    // Escape in the console input falls through to the dialog's own close request
  });
  bindPrompt(input, false);
  if (quick) bindPrompt(quick, true);

  // ---------- tmux panes (landing) ----------
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  const wins = [...document.querySelectorAll(".win")];
  const names = tabs.map((t) => t.textContent.replace(/^\d+:/, "").replace(/[*-]$/, ""));
  let cur = 0, last = 0;
  const showWin = (n) => {
    if (!wins.length) return false;
    const next = ((n % wins.length) + wins.length) % wins.length;
    if (next !== cur) last = cur;
    cur = next;
    wins.forEach((w, i) => w.classList.toggle("active", i === cur));
    tabs.forEach((t, i) => {
      t.setAttribute("aria-selected", String(i === cur));
      t.tabIndex = i === cur ? 0 : -1;
      t.textContent = `${i}:${names[i]}${i === cur ? "*" : i === last ? "-" : ""}`;
    });
    return true;
  };
  wins.forEach((w, i) => w.addEventListener("mousedown", () => { if (i !== cur) showWin(i); }));
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => showWin(i));
    t.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      showWin(cur + (e.key === "ArrowRight" ? 1 : -1));
      tabs[cur].focus();
    });
  });
  const pane = document.getElementById("main");
  if (landing && pane) {
    let x0 = 0, y0 = 0;
    pane.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    pane.addEventListener("touchend", (e) => {
      const ddx = e.changedTouches[0].clientX - x0, ddy = e.changedTouches[0].clientY - y0;
      if (Math.abs(ddx) > 60 && Math.abs(ddy) < 40) showWin(cur + (ddx < 0 ? 1 : -1));
    }, { passive: true });
  }
  Object.assign(commands, {
    window: (arg) => (wins.length ? (showWin(parseInt(arg, 10) || 0), [`pane ${cur}: ${names[cur]}`]) : ["window: only on the landing page (type landing)"]),
    next: () => (showWin(cur + 1) ? [`pane ${cur}: ${names[cur]}`] : ["next: only on the landing page (type landing)"]),
    prev: () => (showWin(cur - 1) ? [`pane ${cur}: ${names[cur]}`] : ["prev: only on the landing page (type landing)"]),
  });

  // ---------- Global keys ----------
  let prefixUntil = 0; // tmux prefix: Ctrl+b, then n / p / o / 0 / 1
  const neutral = (t) => !t.closest("a, button, input, textarea, select, summary, [contenteditable='true']");
  document.addEventListener("keydown", (e) => {
    const t = e.target;
    const inField = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable;
    const plain = !e.ctrlKey && !e.metaKey && !e.altKey;
    // ` or ~ on any keyboard layout: toggle the console from anywhere
    if (plain && (e.code === "Backquote" || e.key === "`" || e.key === "~")) { e.preventDefault(); toggleConsole(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openConsole(); return; }
    if (isOpen()) return; // the console owns the keyboard while it is open
    if (landing && e.ctrlKey && e.key.toLowerCase() === "b") { e.preventDefault(); prefixUntil = Date.now() + 1500; return; }
    if (landing && Date.now() < prefixUntil && !e.ctrlKey && !e.metaKey) {
      prefixUntil = 0;
      const k = e.key.toLowerCase();
      if (k === "n" || k === "o") { e.preventDefault(); showWin(cur + 1); }
      else if (k === "p") { e.preventDefault(); showWin(cur - 1); }
      else if (k === "l") { e.preventDefault(); showWin(last); }
      else if (/^\d$/.test(k)) { e.preventDefault(); showWin(Number(k)); }
      return;
    }
    if (inField || !plain || hack) return;
    if (e.key === "/") { e.preventDefault(); openConsole(); return; }
    if (!landing) {
      if (e.key === "?") { e.preventDefault(); openConsole(); run("help"); }
      return;
    }
    if (!neutral(t)) return; // links, buttons and inputs keep their own keys
    if (e.key === "Enter") { commands.enter(); return; } // from either pane, or anywhere that is not a control
    if (e.key === "ArrowRight") { showWin(cur + 1); return; }
    if (e.key === "ArrowLeft") { showWin(cur - 1); return; }
    // Shift+C / M / G / L / H / T and "?": one-handed shortcuts when nothing is being typed
    if (e.shiftKey || e.key === "?") {
      const el = [...document.querySelectorAll("[data-shift]")].find((n) => n.dataset.shift.toLowerCase() === e.key.toLowerCase() && !n.hidden);
      if (el) { e.preventDefault(); el.click(); return; }
    }
    // Any other printable key starts typing in the prompt at the bottom
    if (e.key.length === 1 && e.key !== " " && quick) {
      e.preventDefault();
      quick.focus({ preventScroll: true });
      quick.value += e.key;
      focusOn();
      pulse(quickRow);
    }
  });

  // Clickable suggestions (also the way in on touch devices)
  document.querySelectorAll("button.run").forEach((b) =>
    b.addEventListener("click", () => {
      skip = true;
      if (b.dataset.cmd !== "theme") openConsole();
      run(b.dataset.cmd);
    }));

  updatePrompt();
  document.querySelectorAll("[data-js]").forEach((el) => { el.hidden = false; });
  const quickBar = document.getElementById("quick");
  if (quickBar) quickBar.hidden = false;
  if (landing) {
    const clock = document.getElementById("clock");
    if (clock) {
      const tick = () => {
        const d = new Date();
        clock.textContent = `${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} ${d.toLocaleDateString([], { day: "2-digit", month: "short" })}`;
      };
      tick();
      setInterval(tick, 30000);
    }
    // iOS Safari ignores interactive-widget: follow the visual viewport so the prompt stays above the keyboard
    const vv = window.visualViewport;
    if (vv) {
      const fit = () => {
        htmlEl.style.setProperty("--vvh", `${Math.round(vv.height)}px`);
        if (document.activeElement === quick || document.activeElement === input) window.scrollTo(0, 0);
      };
      vv.addEventListener("resize", fit);
      fit();
    }
  }

  // Portfolio: remember the scroll direction (passive, no scroll hijacking) so each gate shows the right cue
  if (paged) {
    let lastY = window.scrollY, lastInput = 0, touchY = 0;
    const setDir = (d) => { htmlEl.dataset.dir = d; lastInput = Date.now(); };
    htmlEl.dataset.dir = "down";
    // The direction comes from the visitor's input, not from the scroll position: snapping can rebound
    // against the direction of travel (e.g. a wheel-up that overshoots a stop and settles back down).
    window.addEventListener("wheel", (e) => { if (e.deltaY) setDir(e.deltaY < 0 ? "up" : "down"); }, { passive: true });
    window.addEventListener("touchstart", (e) => { touchY = e.touches[0].clientY; }, { passive: true });
    window.addEventListener("touchmove", (e) => {
      const y = e.touches[0].clientY;
      if (Math.abs(y - touchY) > 4) { setDir(y > touchY ? "up" : "down"); touchY = y; }
    }, { passive: true });
    window.addEventListener("keydown", (e) => {
      if (/^(ArrowUp|PageUp|Home)$/.test(e.key) || (e.key === " " && e.shiftKey)) setDir("up");
      else if (/^(ArrowDown|PageDown|End| )$/.test(e.key)) setDir("down");
    }, { passive: true });
    // Fallback for scrollbar drags and link jumps: only when no recent input explains the movement
    window.addEventListener("scroll", () => {
      const y = window.scrollY;
      if (Date.now() - lastInput > 1500 && Math.abs(y - lastY) >= 12) htmlEl.dataset.dir = y < lastY ? "up" : "down";
      if (Math.abs(y - lastY) >= 12) lastY = y;
    }, { passive: true });
  }

  // Printing shows every job, not just the open one
  const jobs = [...document.querySelectorAll("details.job")];
  window.addEventListener("beforeprint", () => jobs.forEach((d) => { d.dataset.was = d.open ? "1" : ""; d.open = true; }));
  window.addEventListener("afterprint", () => jobs.forEach((d) => { d.open = d.dataset.was === "1"; }));

  // ---------- Rail: highlight current section ----------
  const railLinks = [...document.querySelectorAll(".rail nav a")].filter((a) => a.hash && a.pathname === location.pathname);
  if (railLinks.length && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        railLinks.forEach((a) => (a.hash === `#${en.target.id}` ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
      });
    }, { rootMargin: "-20% 0px -70% 0px" });
    railLinks.forEach((a) => { const s = document.querySelector(a.hash); if (s) io.observe(s); });
  }
})();
