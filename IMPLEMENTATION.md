# CSCP Membership Platform — implementation

Two deliverables, built from the Claude Design handoff in `project/`:

| | What it is | Open |
| --- | --- | --- |
| **Deck** | The 17-slide presentation, standalone — no design-tool runtime | `dist/deck/index.html` |
| **App** | The 12 screens as a working, navigable platform | `dist/app/index.html` |

Both are plain HTML/CSS/JS with no runtime dependencies and no build step for the
browser. Open either file directly (`file://` works) or serve the folder:

```
npm run build     # regenerate both from project/, then verify fidelity
npm run serve     # http://localhost:8080/deck/  and  /app/
```

## Why there is a build step at all

The prototypes in `project/` only run inside Claude Design. `support.js` hydrates
the `<x-dc>` template at load time: it hoists `<helmet>` into the head, resolves
`<x-import>` into the `deck-stage` component, and expands `<dc-import name="AppRail">`
into the rail component. None of that exists outside the tool.

`build/` does those steps ahead of time instead of by hand, which means the
prototype markup stays the single source of truth. `build/verify.mjs` enforces
that: it collapses the generated rail back to the `<dc-import>` tag it replaced
and asserts every slide is otherwise **identical** to its source section, and
that every app screen is identical to its slide's content pane. It runs as part
of `npm run build` and fails the build on any drift.

```
build/
  build-deck.mjs      prototype → dist/deck
  build-app.mjs       prototype → dist/app
  verify.mjs          proves the output only differs where intended
  lib/dcsource.mjs    index-based extraction (never re-serialises markup)
  lib/apprail.mjs     the rail, shared by both builds
  lib/assets.mjs      stylesheet + font copying
  app-src/            the app's own router and chrome (app.js, app.css)
```

## The deck

`deck-stage.js` is copied over unchanged and does all the work: keyboard
navigation, the thumbnail rail, speaker notes, auto-scaling to the viewport, and
`@media print` (Print → Save as PDF gives one slide per page). Slides are plain
`<section>` elements in the light DOM, so `ds-styles.css` styles them normally.

All 17 slides carry their original `data-label` and `data-speaker-notes`.

## The app

`app.js` is a ~120-line hash router. Every screen ships in the page as a
`<template>`; navigating clones one into the shell, lights the matching rail
item, and wires the links. Routes:

```
#/                    → sign-in (entry point)
#/sign-in  #/apply
#/dashboard  #/directory  #/profile
#/events  #/events/summit
#/learning  #/learning/course
#/messages  #/messages/thread
#/announcements  #/partners  #/about
```

Three things had to change to turn a fixed-size mockup into an app, and all
three are applied mechanically by the build rather than edited into the markup:

1. **The frame is gone.** Each slide drew its screen inside a 1280×840 (or
   1060×1000, …) card. The app drops the card and lets the viewport play that
   part — the panes were already flex/grid, so they fill it.
2. **Clipped regions scroll.** `overflow:hidden` in the mockups existed to keep
   content inside the frame; in the app those become `overflow:auto`. Truncation
   (`overflow:hidden;text-overflow:ellipsis`) is left alone.
3. **Implied navigation is real.** The mockups are static, so elements that
   obviously *should* navigate — a member card, `← Directory`, `All events →` —
   get a `data-link` at render time, matched by their text or position. The
   markup itself is untouched, which is what keeps `verify.mjs` green.

Below 1080px the shell scrolls horizontally rather than reflowing: the
transcript records this as a desktop-only design on a 1280px canvas, and no
mobile layout was ever drawn.

## What is deliberately not built

- **Partners** has a rail entry but no mockup — the designer listed it, with
  mobile screens and an admin/secretariat console, as the next thing to draw.
  `#/partners` renders a labelled stand-in that says exactly that. It is not a
  design; replace it when the real screen exists.
- **Detail screens exist for one event, one course and one thread.** Those rows
  navigate; the other rows are inert rather than pointing at a page that was
  never designed. Same reason the directory's corporate-member card doesn't link
  to an organisation profile.
- **Nothing has state.** Buttons, tabs, segmented controls, upvotes and form
  fields render their designed state and do not change it. There is no backend,
  no auth and no data layer — "Sign in" is a link to the dashboard.
- **The 2a–2d variation slides stay deck-only.** They are alternative
  directions (masthead nav, dense table, compact feed, standing-brief dashboard)
  for the client to choose between, not screens of the app.

## Content

All names, figures, board members, and the MTP / mission / vision text are the
designer's placeholders, carried over verbatim as agreed. They are concentrated
in the `<template>` blocks of `dist/app/index.html` and the matching sections of
`project/CSCP Platform Deck.dc.html` — when the Council supplies real wording,
edit the prototype and re-run `npm run build` so both outputs stay in step.

## Fonts

`ds-styles.css` pulls Archivo from Google Fonts. Both builds rewrite that one
`@import` to a self-hosted copy in `vendor/archivo/` (variable weight, latin +
latin-ext, ~68KB total, OFL-1.1) so the deck presents and the app runs with no
network. Nothing else in the stylesheet is modified.
