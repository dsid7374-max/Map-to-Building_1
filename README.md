# Map-to-Building_1 — Architectural PDF / Floor Plan to 3D Studio

Live demo on GitHub Pages: **https://dsid7374-max.github.io/Map-to-Building_1/**

Interactive browser-based architectural showcase & **zero-server AutoCAD vector PDF / floor plan scanner**. Upload single- or multi-page architectural PDFs (or PNG/JPG/WebP images), automatically detect non-square plot boundaries, angled walls, structural columns, staircases, lifts, driveways, rooms, and optional pools locally in your browser, and explore the resulting multi-level 3D building with top-down dollhouse cutaways and live 360° room views.

## Key Features
- **True Non-Square Geometry & Conditional Pool:** Preserves exact skewed/trapezoidal plot polygons (`THREE.Shape` + `ExtrudeGeometry`), angled walls, cantilevered upper slabs, stepped front balconies, and `OPEN TO SKY` lightwell cutouts. Swimming pools are rendered **only** when actually detected in the uploaded PDF (or when explicitly picking a coastal demo preset).
- **Default Showcase — Proposed Residence (2 Levels · No Pool):** Exact metric 2-level twin-bay residence on a skewed `39×68 ft` (`11.89×21.32 m`) urban plot with zero swimming pool, 21 aligned RCC structural columns, twin front driveways for 4 vehicles, 2 lifts, 2 staircases, 2 `OPEN TO SKY` courtyard shafts, Ground Floor `Drg. / Living Hall`, `Kitchen`, `Dining Space`, `Bed Room`, `Dress`, `Toilet`, `PW Room`, and First Floor suites with stepped glass balconies.
- **AutoCAD Vector-Layer PDF Scanner (`UPLOAD PDF`):** Parses Optional-Content CAD layers (`WALL`, `WALL HATCH`, `column hatch`, `boundry wall`, `WIN`, `stair`, `railing`, `FURN`, `FURNITURE`, `COUNT.`, `AR-furniture`, layer `0` vehicles) while filtering borders, titleblocks, and dimensions—using an inlined `pdfjs-dist` worker with zero external CDNs, zero `fetch()` calls, and full `connect-src 'none'` CSP compatibility.
- **Top-Down Dollhouse Cutaways (`GROUND` / `FIRST`):** Automatically hides ceiling slabs to reveal furnished rooms scaled proportionally to actual room dimensions, with numbered circular pins (`01`–`29`), a `Choose a floor` dropdown, and real rendered WebGL hover preview cards.
- **360° Live Room Viewer:** Click any pin or hero card to step inside the live 3D room framed with a rotating **SVG compass radar dial**, drag/swipe 360° look, scroll wheel zoom, interactive doors/drawers, and `NEXT ROOM →` navigation.
- **Continuous Time-of-Day Solar Slider:** Smoothly scrub from **6:00 AM** sunrise through **3:30 PM** daylight, **6:45 PM** sunset, and **10:00 PM** starry night.
- **Guided Agent Tour (`TOUR ▶`):** Smooth spline walkthrough across the residence with optional Web Speech API narration.
- **Photoreal Weathering & Lived-In Architectural Details:** Deterministic seeded randomness (`mulberry32` + `hashStr` — zero `Math.random()` in scene generation), photo-calibrated cool cyan sky-lit shadows, physical-origin exterior weathering (rainwater drip streaks under eaves + rising damp/moss at wall bases), cool-neutral concrete/asphalt/mottled lawn PBR maps, floor-sliced corner downspouts with splash pads, side AC condenser units, electric meter box + conduit, neutral fictional house plate (`04`), curtain rods & window sills, ceramic kitchen backsplash, asymmetric clustered decor, subtle furniture/car yaw jitter, multi-lobe organic trees, muted wall-base grass tufts, and fallen courtyard leaves.
- **Optional Demo Presets:** Switch anytime inside `UPLOAD PDF → Or explore preset` between `Proposed Residence (2 Levels · No Pool)`, `Coastal Villa (with Pool)`, and `Courtyard Duplex (with Pool)`.

## Preview Screenshots
![Ground Floor Dollhouse — Proposed Residence (No Pool)](media/proposed_ground_dollhouse.png)
![First Floor Dollhouse — Proposed Residence](media/proposed_first_dollhouse.png)
![Street Arrival — Twin Driveway & Stepped Balconies](media/proposed_street_arrival.png)
![Aerial Exterior — Skewed Plot Polygon & Zero Pool](media/proposed_aerial.png)
![360° Live Room Viewer — Drg. / Living Hall](media/proposed_living_360.png)
![360° Live Room Viewer — Kitchen Backsplash & Countertop Cluster](media/proposed_kitchen_360.png)
![360° Live Room Viewer — Open to Sky Courtyard & Ground Litter](media/proposed_ots_360.png)
![Live Client-Side CAD PDF Scan — Ground Floor](media/live_studio_gf.png)
![Live Client-Side CAD PDF Scan — First Floor](media/live_studio_ff.png)

## Local Development
```bash
cd app
npm install
npm run dev
npm run build
```
The compiled single-file bundle is copied to repo root `index.html` for GitHub Pages (`.nojekyll`).

> **Note:** Geometry, reflections, and lighting run in real-time WebGL2 directly in the browser so arbitrary uploaded PDFs build immediately with zero server rendering or uploads.
