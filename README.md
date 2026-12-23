# Yasmeen Ahmed - architecture portfolio

A static site. The page is generated from the content files in `content/sections/`.

## Edit the site

- **In the browser:** open the project in Pages CMS and use **Sections**. Every save is a commit to `main`.
- **In the repo:** edit `content/sections/*.json`, then run `node build.mjs`.

## How it is built

| Path | What it is |
| --- | --- |
| `src/template.html` | Page shell: header, hero, about, contact, footer. |
| `content/sections/*.json` | One file per section: name, intro, order, projects and photos. |
| `build.mjs` | Zero-dependency Node script that renders the sections into `dist/`. |
| `.pages.yml` | Pages CMS configuration: which files are editable and where uploads go. |
| `.github/workflows/build.yml` | Builds `dist/` and deploys it to GitHub Pages on every push to `main`. |
| `dist/` | Generated output. Never edit it by hand; it is rebuilt on every push. |

The site is deployed from the GitHub Actions artifact, so GitHub Pages must keep
its source set to **GitHub Actions** (Settings -> Pages).

## Adding photos

Upload them in the panel (media library: **Photos**). They land in `assets/img/uploads/`
and the panel writes the path into the content file.

Keep each file under 3 MB and roughly 2000 px on the long side; the page is served
straight from the repository, so heavy photos slow it down for visitors on mobile.
