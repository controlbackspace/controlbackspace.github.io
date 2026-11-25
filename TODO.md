# TODO before / after going live

The site builds clean with `node build.mjs --strict` and can be deployed as is. These items need **your** input (real facts, files or accounts), so they were left out rather than made up. Each one says what to do and where.

## Before the first deploy

- [ ] **Put the folder under git and push.** (Not a git repo yet.)
  1. On GitHub, create a **public** repo named exactly `controlbackspace.github.io` (it must match `site.url` in `data/site.json`).
  2. In this folder:
     ```
     git init -b main
     git add .
     git commit -m "Portfolio site"
     git remote add origin https://github.com/controlbackspace/controlbackspace.github.io.git
     git push -u origin main
     ```
  3. Repo **Settings → Pages → Build and deployment → Source: GitHub Actions**. The workflow builds with `--strict` and deploys; watch it under the **Actions** tab.
  4. Open https://controlbackspace.github.io and check: boot screen, portfolio, a project page, a wrong URL (404 page), the console (`~`).

- [ ] **Your email is published on the site.** `lamacjakeanthony@gmail.com` appears on every page and in `js/content.js`. That is normal for a portfolio, but expect some spam. A separate address just for the portfolio is an option (`links.email`).

## Content only you can fill

- [ ] **`assets/resume.pdf`** (highest value for recruiters). Until it exists, every CV link opens the portfolio's print view, which prints a clean resume (try it: `cv` in the console, or Ctrl+P on the portfolio). When you add the PDF:
  - text-based (exported, not scanned), file name stays `resume.pdf`
  - **no phone number or home address**: the file is public
  - content matches `data/site.json`
  - run `node build.mjs`; the buttons switch to "Download CV" automatically.

- [ ] **Security Lab case study** (`projects[]` → `id: "security-lab"`). It now only lists what was built (from your Filmetrics bullets). It reads like a real case study once you add these optional fields, and the page shows each section automatically:
  - `problem`: why the company needed it (e.g. no visibility into firewall events, shared passwords in chats, no phishing training).
  - `decisions`: why Graylog / GoPhish / Vaultwarden over alternatives; a short config or pipeline rule helps.
  - `results`: **real numbers only** (hosts hardened, events per day parsed, click rate before/after a campaign, number of users onboarded to Vaultwarden).
  - `wentWrong`: one mistake and how you fixed it (reviewers remember this section).
  - `figure`: `{ "src": "assets/projects/security-lab/<file>.png", "alt": "..." }`, a **sanitized** screenshot (no real IPs, hostnames, emails or company names) of a Graylog dashboard or an architecture diagram.
  - Check with your Filmetrics supervisor what you are allowed to share before adding detail.

- [ ] **KPMG bullets.** `experience[0].bullets` is empty, so it shows as a non-expandable "running" row. Add 1–2 bullets once you know what is shareable (keep client names out).

- [ ] **Certifications: use exact names.** `"Cybersecurity: Cisco, Fortinet, ISC2"` is vague and ATS systems match exact titles. Replace it with one entry per certificate, e.g. `"ISC2 Certified in Cybersecurity (CC), 2025"`, `"Cisco Introduction to Cybersecurity"`, `"Fortinet Certified Fundamentals in Cybersecurity"` (only the ones you actually hold, with the year). Linking a Credly badge is a plus.

- [ ] **Networking skills.** The only networking item is Cisco Packet Tracer, but networking is one of your two headline targets. Add what you really know (e.g. VLANs, subnetting, OSPF, routing and switching, Wireshark, pfSense) under `skills[] → networking`.

## After it is live

- [ ] Regenerate `assets/og.png` whenever the landing content changes (command in README → "Link preview image"), then check the preview with the LinkedIn Post Inspector.
- [ ] Run Lighthouse (Chrome DevTools → Lighthouse) on the live URL; accessibility and SEO should be 100.
- [ ] Optional: a custom domain (README → Deploy step 5), then update `site.url` and rebuild.
- [ ] Optional: GitHub Pages cannot send security headers (HSTS, real CSP, frame-ancestors). If you want an A+ on securityheaders.com (a nice talking point for a security role), host the same files on Cloudflare Pages or Netlify with a `_headers` file.
