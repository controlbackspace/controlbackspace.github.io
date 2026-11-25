# Portfolio

A static portfolio: a one-screen tmux boot screen (`index.html`: a fastfetch window and a btop window), a page-by-page portfolio (`portfolio.html`), project case files, and an optional terminal. No frameworks, no third-party requests.

**You edit one file for content: `data/site.json`.** Then run `node build.mjs` and the HTML pages and terminal data are regenerated. (Needs Node 18+.)

## Daily commands

```
node build.mjs            # rebuild + check. Placeholders are allowed and highlighted on the page
node build.mjs --strict   # same, but any placeholder / missing file fails (what CI runs before deploying)
node build.mjs --contrast # also print every color-contrast ratio
node tools/serve.mjs      # preview at http://localhost:8000 (also prints a URL for your phone)
node tools/shots.mjs      # screenshots at desktop/tablet/phone/landscape + layout and scroll-snap checks (needs Edge or Chrome)
```

The build also fails on broken links, inline styles/scripts (the content security policy blocks them), terminal lines too wide for phones, and any theme color that drops below WCAG contrast.

## I want to change... edit this

All paths below are in `data/site.json` unless noted.

| I want to change | Where |
|---|---|
| **Availability / status line** (shown on the landing page and the portfolio header) | `profile.status` |
| **Expected graduation date** | `education[0].end` (format `YYYY-MM`); also update the sentence in `profile.status` |
| **Add a new job or internship** | add an object at the **top** of `experience[]`: `id`, `title`, `org`, `start`, `end`, `bullets[]` (empty `bullets` is fine until you have shareable ones) |
| **Mark a job as current** | set `"end": "present"` (it shows as `running` in the procs table) |
| **Change a bullet point** | `experience[n].bullets[m]` |
| Roles you are **aspiring** to (shown as "Aspiring") | `profile.targets[]`; interests row: `profile.interests[]` (e.g. "Home labs and setups", "Sports") |
| Certifications (exact names help ATS matching) | `certifications[]`, e.g. `"ISC2 Certified in Cybersecurity (CC)"` |
| Name | `profile.name`; boot-screen username: `profile.handle` |
| One-paragraph summary | `profile.summary[]` (first sentence is the large lede) |
| Location / onsite or hybrid | `profile.location`, `profile.arrangement` |
| Email, GitHub, LinkedIn | `links.email`, `links.github` (full URL), `links.linkedin` (full URL) |
| Skills | `skills[]`. Keep the ids `languages`, `web`, `databases`, `security`, `systems`, `networking`: the boot screen reads them |
| Education | `education[]` |
| **Add a project** | add an object to `projects[]` in `data/site.json`: `id`, `title`, `date` (`YYYY-MM`), `summary`, `tools[]`, `repo` (GitHub URL), optional `highlights[]` (bullets) and `images[]` (`src`, `alt`, `w`, `h`). A page is generated at `projects/<id>.html`. Sections only appear for fields you provide (`problem`, `built`, `decisions`, `results`, `wentWrong` give the longer case-file layout) |
| A private or work project (no public repo) | `"repo": null` plus `"private": true` (shows "private repository") or `"internal": true` (work project) |
| Project screenshot or GIF | save it under `assets/projects/<id>/`, add it to the project's `images[]` with a real `alt` (keep each file under ~2 MB; GIFs only load on the project page) |
| Resume PDF | save as `assets/resume.pdf` (text-based PDF, not a scan); keep it in sync with this data. Until it exists, every CV link opens the portfolio print view (a clean one-page resume via the print stylesheet) |
| Site URL (used in link previews, sitemap) | `site.url`, e.g. `https://yourname.github.io` |
| ASCII logo | `data/logo.txt` (keep each line under ~42 characters) |
| Page layout / wording of fixed text | `templates/*.html` |
| Colors, fonts, spacing | `css/style.css` (color tokens at the top; keep the two light-theme blocks identical) |
| Console commands, hacker-typer, key shortcuts | `js/shell.js` |
| Theme / CRT applied before paint, 404 path (nothing to edit normally) | `js/head.js` |

Never edit these, they are generated: `index.html`, `portfolio.html`, `404.html`, `projects/*.html`, `js/content.js`, `sitemap.xml`, `robots.txt`.

### Example: starting a new job next month
Add this at the top of `experience[]`, run `node build.mjs`, commit:
```json
{ "id": "acme", "title": "Security Analyst", "org": "Acme Corp", "start": "2026-11", "end": "present",
  "bullets": ["Triaged alerts in the SIEM and escalated confirmed incidents"] }
```
Then update `profile.status` if your availability changed.

## How visitors move through the site

1. `index.html` is one screen styled as a tmux session, always shown first (no auto-skip). It is split down the middle: the left pane is `fastfetch` (who you are: status, aspiring roles, school, stack) and the right pane is `btop` (your work history as a process list). Each pane uses the full height; the active pane has the accent border. Move between panes with `←`/`→`, a click, or `Ctrl+b` then `o`/`n`/`p`/`0`/`1`. On narrow screens (phones) the panes become tabs in the status bar and you can swipe.
   - The prompt (`visitor@portfolio:~$`) and the tmux status bar stay at the bottom. Just start typing: the screen dims and the prompt lights up.
   - With an empty prompt: `Enter` opens the portfolio, `Shift+C` CV, `Shift+M` email, `Shift+G` GitHub, `Shift+L` LinkedIn, `Shift+H` hacker-typer, `Shift+T` theme, `?` help.
   - Without JavaScript both panes stack and every link still works.
2. `portfolio.html` is five pages: summary | education, certifications and skills | experience (a collapsible list, newest open) | projects | contact. **Scrolling is gated**: at the bottom of a page the first scroll only brings in the next section's header and a prompt ("scroll for ~/experience ↓"); the next scroll moves on. **It works the same way scrolling up**: the first scroll back shows the previous header and a "scroll up for ~/summary ↑" prompt. This is native CSS scroll-snap (mandatory, with an extra stop at the end of each page), so keyboard (Space, PageDown), trackpad and touch all behave normally. The `--peek` and `--bar` variables in `css/style.css` control how much of the next header shows.
3. **The console** (Counter-Strike style, prompt `]`) pops up as a window in the middle of the screen on every page; drag it by its title bar, click outside it or press `Esc` to close. Open it with `` ` `` or `~` (or `/`, `Ctrl+K`, the `~ console` button, `>_` on phones); close it with the same key or `Esc`. On the landing page, `?` opens it with the help list, and anything typed in the landing prompt shows its output there. Try `tree`, `/experience`, `cat filmetrics`, `cv`, `hack`. Type `landing` to go back to the landing page, `portfolio` (or press `Enter` from either pane) to enter. Case-file pages scroll normally. The console is a native modal `<dialog>`: the browser handles focus, Esc and returning focus when it closes.
   - Recon and fun commands: `nmap` (sections as open ports, with links), `whois`, `matrix` (cmatrix rain, any key exits), `crt` (scanlines, remembered), `ping`, `uname -a`, `history`, `sudo hire`.
4. **Intros** (the boot log once per browser session; the portfolio bar once per session and again on every refresh; section headings replay each time they come back into view, speed set by `DURATION` in `js/shell.js`): a short boot log (`[ OK ] Started fastfetch.service`...) on the landing page and a `decrypting ~/portfolio` bar on the portfolio. Any key or tap skips them; they never run with reduced motion or with `?nointro` in the URL. Section headings decrypt into place as they scroll in.

## Testing on mobile

1. **Quick (desktop browser):** open the site in Edge or Chrome, press `F12`, then `Ctrl+Shift+M` (device toolbar). Pick a phone (iPhone 14, Pixel 7), also try the rotate button for landscape and a small phone (iPhone SE, 375x667). Reload after changing the device, because some behaviours (touch, pointer type) are read at load.
2. **Real phone (best):** run `node build.mjs && node tools/serve.mjs`. It prints a `Phone:` URL such as `http://192.168.1.5:8000`. Open it on a phone connected to the **same Wi-Fi** (allow Node through the Windows firewall if prompted). Check: the landing page fits one screen with the keyboard open (tap the bottom prompt), swiping switches fastfetch/btop, the `>_` button opens the console, the portfolio scrolls page by page, the experience list stacks, and `Download CV` works.
3. **Android phone mirrored to your PC:** plug it in with USB debugging on, open `chrome://inspect` in desktop Chrome, and inspect the page running on the phone.
4. **Automated screenshots:** `node tools/shots.mjs` (desktop, tablet, phone, landscape) and `node tools/shots.mjs <outDir> --landing` for the landing page only. They need Edge or Chrome and print the folder they saved to.

## Deploy to GitHub Pages

1. Create a **public** repo named `<username>.github.io` and push this folder to `main`. (`git init`, `git add .`, `git commit`, `git remote add origin ...`, `git push -u origin main`.)
2. Repo **Settings > Pages > Source: GitHub Actions**.
3. The workflow `.github/workflows/pages.yml` runs `node build.mjs --strict`, so the deploy **fails and tells you what is missing** if a `TODO` placeholder, broken link or contrast problem appears. A missing `assets/resume.pdf` is only a note (CV links fall back to the print view). Open items are tracked in `TODO.md`.
4. Open `https://<username>.github.io`. Check HTTPS, the 404 page, and `robots.txt` / `sitemap.xml`.
5. Optional custom domain: add it under Settings > Pages, create a `CNAME` file at the repo root with the domain, point DNS at GitHub Pages, then update `site.url`.

GitHub Pages cannot set HTTP headers, so the content security policy is a `<meta>` tag in every page (`templates/layout.html`). If you add a script, image host or font, update it there. For real headers (HSTS, CSP, frame-ancestors), host on Netlify or Cloudflare Pages instead.

### Link preview image
`assets/og.png` (1200x630) is a screenshot of the boot screen. Regenerate it whenever the landing content changes (`node tools/serve.mjs` running in another terminal; `?nointro` skips the boot animation):
```
msedge --headless=new --hide-scrollbars --window-size=1200,630 --virtual-time-budget=1500 --screenshot=%CD%\assets\og.png "http://localhost:8000/index.html?nointro"
```
Then rebuild. Test with the LinkedIn Post Inspector after deploying.

## Recruiter and ATS checklist
- Real text everywhere: no text inside images (the ASCII logo is decorative and hidden from screen readers; your name is real text).
- Standard headings (education, experience, skills), consistent title / company / dates, numbers where true.
- `resume.pdf` matches the site, is text-based, and named clearly.
- Contact details are real links, not images. `links.*` are filled before deploying.
- `site.json` is the single source: do not hand-edit generated files.
- **Do not upload a CV that contains your phone number or home address.** `assets/resume.pdf` is public once deployed; make a web version without them.

## Structure
```
data/site.json   data/logo.txt     content (the only things you normally edit)
templates/                         page skeletons
build.mjs                          generator + validator
css/style.css  js/shell.js  js/head.js         hand-written
assets/                            favicon.svg, resume.pdf, og.png, screenshots
.github/workflows/pages.yml        CI deploy
```
