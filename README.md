# Patrick Feeney Design

The portfolio at [patrickfeeneydesign.com](https://patrickfeeneydesign.com). Plain HTML, CSS and JavaScript, served by GitHub Pages. There is nothing to install or build: edit a file, upload it, done.

## Pages

| File | What it is |
| --- | --- |
| `index.html` | Home, as a cascade or a grid (phones open on the grid) |
| `about.html` | About and experience |
| `gaze24` `spec` `trust` `meta` `card` `path` `52` `gaze23` `pol` `tech` `goodluck` `un` `flag` `newtennant` `for` `aidiversity` `care` | One page per project |
| `cardgame.html` | The Cast of Characters card deck |
| `game.html` `game2.html` `game3.html` | Playing the ’Port, one page per level |
| `unfinished.html` `profile.html` | Unfinished Business, a separate web app |
| `404.html` | Page not found, which also forwards old links |
| `CNAME` | Connects the domain. Keep it |

## Assets

| Folder | What is in it |
| --- | --- |
| `assets/css` | `site.css` for every page, then `home.css`, `game.css` and `cards.css` for the pages they are named after |
| `assets/js` | `cv.js` for every page with a résumé link (it opens `Patrick_Feeney_Resume.pdf` on computers and `Patrick_Feeney_Resume_Portrait.pdf` on phones), `site.js` for project pages, then `home.js`, `game.js`, `cards.js`, `stamps.js` (the stickers you can put anywhere on `meta.html`), `fold.js` (the newspapers you can handle in `spec.html` and `newtennant.html`) and `trustfall.js` (the playable 3D game in `trust.html`) |
| `assets/img/<page>` | Pictures, in a folder named after the page that uses them. `-s` and `-m` are smaller copies for smaller screens, `-still` is the first frame of an animation |
| `assets/img/etchings` | The striped engravings |
| `assets/video` | Films, played on the page by `site.js`. Keep each one well under 100 MB, the most GitHub accepts |
| `assets/img/share` | What shows when a page is shared: a 1200 × 630 screengrab of its top, one per page (`assets/img/share.jpg` is the home page) |
| `assets/img/heroes` | The small tilted pictures on the home page, one per project |
| `assets/cards` | The character cards |
| `assets/fonts` | Supply Mono. The other typefaces come from Adobe Fonts and Google Fonts |

## Changing a stylesheet or script

Browsers hold on to files for a while, so each page asks for them with a version on the end, such as `home.css?v=1a2b3c4d`. After editing a file in `assets/css` or `assets/js`, change its version (any new letters or numbers) in every page that uses it. Otherwise returning visitors can see the new page with the old styling.

## Adding a project

1. Copy a project page, then change its words, pictures and the colours set on `<body>`.
2. Put its pictures in `assets/img/<page>`.
3. On `index.html`, copy an `<article class="row">` and its line in the index list.
4. Point the previous project's “Next project” link at it. Its Previous and Next buttons (`.hop`, under the menu) and those of the projects on either side need to match. In that link, `--at` says how far down the etching its subject is, because the block crops it.
5. Add its share picture to `assets/img/share`.
6. On the grid, the last project fills whatever is left of its line. If the number of projects changes, check that line (`.row:last-child` in `home.css`).
