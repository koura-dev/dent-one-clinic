# Dent One Clinic — handoff

Live site (GitHub Pages, branch `main`, site root):
- Arabic: https://qoura12.github.io/dent-one-clinic/
- English: https://qoura12.github.io/dent-one-clinic/en/
- Admin: https://qoura12.github.io/dent-one-clinic/admin/

Repo: https://github.com/qoura12/dent-one-clinic

## How the site is generated
The 42 HTML pages are produced by a small Python 3 (standard library only) generator that lives **outside** the repo, in the agent sandbox at `/tmp/dent`:

- `run.py` — writes every page: 15 Arabic at the repo root, 15 English under `en/`, 12 admin pages under `admin/`
- `build.py` — shared `<head>`, header/nav/drawer, footer markup, and `ASSETV`
- `pages_public.py`, `pages_booking.py`, `pages_admin.py` — the page bodies
- `assets/` — hand-written `css/style.css` and `js/data.js`, `js/core.js`, `js/public.js`, `js/booking.js`, `js/admin.js`

Rebuild with `cd /tmp/dent && python3 run.py`. Nothing in the repo generates the site. If `/tmp/dent` is gone, the deployed HTML in this repo is the source of truth: edit it directly, or rebuild the generator from it.

## Design tokens and CSS
One stylesheet: `assets/css/style.css` (about 500 lines). Tokens sit on `:root`: navy `#05122B`, gold `#FEB00E`, headings Reem Kufi, body IBM Plex Sans Arabic, `--logo` 560x422 webp and `--mark` 280x203 webp. Arabic is the default (`<html dir="rtl">`); English pages are `dir="ltr"` and reference `../assets/...`.

Breakpoints: `1000px` (desktop to tablet) and `760px` (mobile: header, nav drawer, footer, section spacing), plus a `400px` narrow pass. Phone layout is tuned and verified at **390x844** and **360x800**, in both languages.

Brand rule: the supplied logo lockup is used as-is. Never redraw, recolour or crop it. Full lockup where there is room (footer, admin sidebar), the tooth mark alone in tight chrome (header, mobile admin bar).

## Asset version string
`ASSETV` in `build.py` and `pages_admin.py` (currently `20261220e`) is appended as `?v=...` to `style.css` and to every script tag on every page. **Bump both constants and rebuild on every deploy**, otherwise his phone keeps serving the cached old CSS/JS and he reports the old build as broken.

## Deploy and verify
There are no git credentials in the agent sandbox, so deploys go through the GitHub web UI in the cloud browser, signed in as qoura12:

- upload page https://github.com/qoura12/dent-one-clinic/upload/main (also `/upload/main/en`, `/upload/main/assets/css`, `/upload/main/assets/js`, `/upload/main/admin`): attach the file to the page's file input with `DataTransfer` + `File` + `dispatchEvent(new Event('change'))`, wait for the file to appear in the list, then click **Commit changes**
- the upload page silently renames a file whose name already exists anywhere in the repo; the file editor (`/new/main?filename=...`) keeps exact names, so prefer it for text files

GitHub Pages serves stale files for about 30 to 60 seconds after a commit. Verify with a cache-buster and grep for the version string, for example `curl -s "https://qoura12.github.io/dent-one-clinic/?v=$(date +%s)" | grep -o 'v=20261220e'`, then load the page in a fresh browser context with a mobile viewport (390x844 or 360x800, mobile user agent) and screenshot the part that changed.

## Known leftovers
- **Favicon**: an icon set derived from the artwork exists locally in `assets/img/`, but the binary upload was never done. The repo's `/favicon.ico` is still the placeholder.
- **Duplicate files**: the upload page left suffixed copies that nothing links to. They should be deleted: the root `(3).html` pages (`booking (3).html`, `contact (3).html` and the rest), `about (4).html`, `admin/* (2).html`, `assets/css/style (2).css`, `assets/js/* (2).js`, `assets/img/* (2).png`, `favicon (2).ico`. The unsuffixed names are the live ones.
- KOURA section-pages work was cancelled by the user. Do not rebuild it.

## Demo caveat
Every clinic fact is demo data: name, doctors, services, hours, prices, reviews and photos. A booking only writes to `localStorage` (`dentone:state:v1`, draft under `dentone:draft`; admin password `demo1234`). **It never reaches clinic staff, sends no email and no SMS.** Keep the demo bar and the footer note in place until the clinic supplies real data and a real intake path.
