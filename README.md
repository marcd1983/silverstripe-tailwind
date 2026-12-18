# silverstripe-tailwind

A Silverstripe CMS 6 site built on the **Silverwind** theme (Tailwind CSS 4,
daisyUI 5, Alpine.js) and the antlion modules:

| Package | Where | What |
|---|---|---|
| [silverwind](https://github.com/marcd1983/silverwind) | `themes/silverwind` (git submodule) | Theme: templates, Tailwind build |
| [antlion/silverwind-blocks](https://github.com/marcd1983/silverwind-blocks) | composer | Elemental blocks (hero, cards, sections, carousels, …) |
| [antlion/silverwind-settings](https://github.com/marcd1983/silverwind-settings) | composer | Colours, fonts and layout from Settings > Theme |
| [antlion/store-location](https://github.com/marcd1983/store-location) | composer | Locations, hours, store locator, departments, staff |
| [antlion/silverwind-site](https://github.com/marcd1983/silverwind-site) | composer | Services, Ribbon CTAs, Testimonials, Partners, consent-gated scripts, block search, SEO, security headers, demo seed |

`app/` holds only this site's own code: the `Page`, `HomePage` and
`BlockPage` types and a few legacy migration tasks. New sites start from
[silverwind-starter](https://github.com/marcd1983/silverwind-starter).

## Setup

Requirements: Docker, Node 20+ (for the theme build).

```sh
git clone --recurse-submodules https://github.com/marcd1983/silverstripe-tailwind.git
cd silverstripe-tailwind
cp .env.example .env          # then set the passwords
docker compose up -d --build
docker exec silverstripe_web composer install
docker exec -u www-data silverstripe_web vendor/bin/sake db:build --flush
docker exec -u www-data silverstripe_web vendor/bin/sake db:build      # again: new tables only appear on the second run
docker exec -u www-data silverstripe_web vendor/bin/sake tasks:seed-demo-site --reset   # optional demo content
```

Run `sake` (and `phpunit`) as the web user, `-u www-data`:

- files a task creates as root (images, resized copies) can't be written to
  by the web server afterwards, and
- Silverstripe keeps a config cache per system user, so a `db:build --flush`
  as root leaves the web user's cache stale (e.g. new database columns
  silently not saved).

| Service | URL |
|---|---|
| Site | http://localhost:8080 (CMS at `/admin`) |
| Mailpit (dev email) | http://localhost:8025 |
| phpMyAdmin | http://localhost:8081 |

### Theme

```sh
cd themes/silverwind
npm install
npm run dev      # watch; or: npm run build
```

`dist/` is committed in the theme repo. Rebuild after adding templates or
PHP class maps anywhere Tailwind scans (see the theme's README).

### Working on the antlion modules locally

`composer.json` installs the modules from GitHub. To edit them in place, keep
checkouts in one folder and set `ANTLION_MODULES_DIR` in `.env`:

```sh
ANTLION_MODULES_DIR="/home/you/projects/antlion-modules"
```

After every `composer install`/`update`, `bin/link-local-modules.sh` swaps
`vendor/antlion/*` for symlinks to those checkouts (docker-compose mounts the
folder at the same path in the container). Without the variable or folder it
does nothing.

## Background jobs and static pages

Published pages are saved as static HTML (`static-cache/`) and served by
`public/index.php` before Silverstripe starts (response header
`X-Cache-Hit`). Pages with forms, the store locator and location pages are
always live. The `worker` container runs the job queue and cron tasks every
minute; without it pages are simply served live. Settings and rules live in
silverwind-site (`_config/staticcache.yml`); server cron lines are in the
silverwind-starter README.

```sh
docker exec -u www-data silverstripe_web vendor/bin/sake tasks:static-cache-full-build   # rebuild everything
docker logs -f silverstripe_worker                                                       # what the queue is doing
```

## Demo content

`vendor/bin/sake tasks:seed-demo-site` builds a demo site for "Fernbrook
Landscapes": block-built pages, services, ribbon CTAs, testimonials,
partners, three store locations (with a store locator map) with hours and staff, footer menus and brand
colours. It only adds what's missing; `--reset` archives the demo pages
(restorable from the CMS archive) and rebuilds everything.

**Photos** come from [Pixabay](https://pixabay.com/) when `PIXABAY_API_KEY`
is set in `.env` (a free key), otherwise from generated placeholders. The
first run picks a photo per slot and records it in silverwind-site's `demo/images.json`
(commit it), so every seed and every teammate gets the same photos; images are
downloaded into `assets/Demo` and reused. `--refresh-images` downloads them
again. Credits are listed at the end of the About page.

## Checks

```sh
docker exec -u www-data silverstripe_web vendor/bin/phpunit          # PHP tests (app/tests)
docker exec -u www-data silverstripe_web vendor/bin/phpunit vendor/antlion/silverwind-site/tests  # a module's own tests
docker exec silverstripe_web vendor/bin/phpcs            # coding standard (phpcs.xml.dist)
cd tests/e2e && npm install && npm test                 # screenshots + accessibility (Playwright Docker image)
```

The browser tests compare against screenshots of the seeded demo: run
`vendor/bin/sake tasks:seed-demo-site --reset` first. After an intended
visual change, `npm run update-snapshots` and commit the new images.

CI (`.github/workflows/ci.yml`) runs on every push:

- **PHP:** lint, coding standard, PHPUnit, and a check that the theme's
  committed CSS is up to date.
- **Browser tests:** the same Docker stack as local development, a fresh
  database seeded with the demo, the static cache built, then the whole
  Playwright suite. On failure the report (with screenshots, diffs and
  traces) is attached to the run as `playwright-report`.

For the screenshot comparisons, add the repository secret `PIXABAY_API_KEY`
(*Settings > Secrets and variables > Actions*): the seed then downloads the
same photos as the committed baselines (their IDs are in silverwind-site's
`demo/images.json`). Without it the demo gets placeholder images and only
the screenshot comparisons are skipped; accessibility, consent, image and
static cache tests still run. CI tests the module versions in
`composer.lock`, so run it after `bin/release` has updated the lock.

## Releasing

The antlion packages (silverwind-settings, -blocks, -site, store-location,
the silverwind theme and silverwind-starter) are versioned with git tags
(`v1.2.3`). One command releases everything that changed:

```sh
bin/release --dry-run   # what would happen
bin/release             # do it
```

It checks every checkout (right branch, committed, not behind GitHub),
lists the commits since each package's last tag and asks for a patch,
minor or major release, then runs the PHP tests, the coding standard and a
check that the theme's built CSS is current. Only if all pass does it tag
and push the packages (dependencies first), update `composer.lock` and the
theme pointer, and push this project. Add `--e2e` to include the browser
tests (it reseeds the demo), `--yes` to release everything as a patch.

Patch = fixes, minor = new options or blocks, major = anything a site would
have to change for (removed fields, renamed templates).

## Configuration notes

- **Timezone:** `America/Chicago` (`app/_config.php`), override with
  `SS_TIMEZONE`. Store hours and ribbon schedules depend on it.
- **Email:** set `MAILER_DSN` per environment (dev: Mailpit).
- **Scripts in Settings > Scripts** (analytics, tags) are tied to cookie
  consent groups and only load once the visitor accepts that group.
- **Security headers** are added to front-end responses
  (silverwind-site's `SecurityHeadersMiddleware`); the Content-Security-Policy
  starts in report-only mode.
