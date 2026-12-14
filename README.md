# Tolexars Foundation — website

Static website for **Tolexars Foundation** (formerly Tolexars Therapy Services), served at www.tolexars.com.ng.

## Pages

| Page | Purpose |
| --- | --- |
| `index.html` | Home: hero slideshow, impact, programmes, stories, partners, contact |
| `about.html` | Story timeline, mission & vision, 2030 roadmap, values, leadership |
| `programs.html` | The four programmes in detail, comparison table, enquiry form |
| `partner.html` | Partnership avenues, process and enquiry form |
| `volunteer.html` | General & professional volunteer applications (Firebase) |
| `gallery.html` | Filterable photo gallery with lightbox |
| `team.html` | Leadership and clinical disciplines |
| `testimonials.html` | Stories of impact |
| `blog.html` | Published blog posts (Firebase) |
| `document.html` | Opens one certificate or letter from a private link |
| `404.html` | Not-found page |
| `admin.html` | Admin dashboard: Google sign-in, volunteers, leadership, certificates and letters, blog, social logins, team access, activity logs |

## Assets

- `assets/css/foundation.css`: the whole design system (colours, type, layout, components, animation).
- `assets/js/foundation.js`: preloader, page transitions, scroll reveals, counters, slideshow, pinned horizontal scroll, parallax, slider, lightbox, contact forms. It has no dependencies.
- `assets/js/volunteers.js` + `configure.js`: Firebase volunteer forms.
- `assets/js/site-data.js`: leadership team, blog and shared documents, read from the Realtime Database.
- `assets/js/doc-render.js`: the letterhead and certificate drawings.
- `assets/js/admin/`, `assets/css/admin.css`: the admin page. Its access rules live outside this site, in `tolexars/firebase/`.
- `assets/img/web/`: resized, web-optimised photos. Originals remain in `assets/img/`.

## Editing pages

The header, menus and footer are shared. Edit the sources in `_build/`, then regenerate the HTML:

```powershell
powershell -ExecutionPolicy Bypass -File _build/build.ps1
```

- `_build/_head.html`: `<head>`, preloader, header and mobile menu
- `_build/_foot.html`: footer and floating buttons
- `_build/<page>.src.html`: each page's content. The `<!--@title …-->`, `@desc`, `@active`, `@og`, `@headextra` and `@scripts` lines set the per-page values.

Editing a generated `.html` file directly also works, but the next build overwrites it.

Motion respects the visitor's *reduce motion* setting.
