---
version: 1
slug: "src-pages-landingpage-landingpage-tsx"
primary_target: "src/pages/LandingPage/LandingPage.tsx"
related_targets: ["src/pages/DeputyListPage/DeputyListPage.tsx","src/pages/DeputyPage/DeputyPage.tsx","src/styles/index.css"]
---

# Debaixo d'olho: whole-app makeover

Scope: the web app's visual world, logo and shared components, proved on home, /lista and the deputy page, then carried to every route. Routes, queries and data rules do not change.
Mode: operate (look someone up, read the record), with one persuasive surface, the home.
Audience: Portuguese voters on a phone, "tu". Task: from a postcode or a name to a deputy's attendance and initiatives, each with its source.
Proof: real rows from the production database. No invented figures.
Constraints: PRODUCT.md and AGENTS.md. No score, ranking or winner; party colours identify and never judge; no interface colour reads as a party; no size difference between deputies or between parties. WCAG 2.2 AA, 390 px.
Direction chosen without an interview, from a list of seven that was put in order after the draw.
Open: none that blocks the build. The dark theme has tokens but no switch in the interface.

## Direction contract

THESIS: The Parliament is a phone book. You look someone up; it never tells you who is best.

OWN-WORLD: Yellow and black directory: yellow fields that own whole regions, white listing pages, black thumb index, guide words, dotted leaders to the figure, boxed notices of mixed sizes for the site's own tools only.

STORY: Find your circle, find the name, read the line, check the source.

FIRST VIEWPORT: Yellow cover from edge to edge, navigation included. Left: the h1 at up to 6rem and the postcode field with its black button, the main action. Right: the eye mark, very large, its flat lower lid resting on the cover's bottom edge and its pupil looking down at the first listing lines of the circles.

FORM: Telephone directory, position 4 of 7. SEED REFERENCE: seed:ce765d99b1159be8

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
