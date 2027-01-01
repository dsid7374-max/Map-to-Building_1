# Map-to-Building_1 — Architectural PDF / Floor Plan to 3D Studio

Live demo on GitHub Pages: **https://dsid7374-max.github.io/Map-to-Building_1/**

Interactive browser-based architectural showcase & **zero-server PDF / image floor plan scanner**. Upload your own single- or multi-page PDF (or PNG/JPG/WebP images), automatically detect walls, doorways, rooms, and PDF labels locally in your browser, and explore the resulting multi-level 3D residence with a luxury editorial presentation interface.

## Key Features
- **Waterfront Arrival View (`ARRIVAL`):** Low sunset hero view with coral-rose-indigo twilight sky, distant city skyline silhouettes, shimmering water, glowing soffit/bollard/pool lights, numbered hero hotspots (`01` Living room, `02` Master bedroom, `03` Infinity pool), and 3 clickable real-WebGL thumbnail cards.
- **Top-Down Dollhouse Cutaways (`GROUND` / `FIRST` / `ROOF`):** Ceiling slabs hide automatically to reveal furnished rooms inside. Floating `Choose a floor` dropdown, numbered circular pins (`01`–`21`), and dark-glass **hover preview cards** displaying real rendered WebGL snapshots of each room.
- **360° Live Room Viewer:** Click any pin or hero card to step inside the live 3D room framed with a rotating **SVG compass radar dial** (`0°–360°` heading + FOV wedge), drag/swipe 360° look, scroll wheel zoom, interactive kitchen drawers/doors, and `NEXT ROOM →` navigation.
- **Continuous Time-of-Day Solar Slider:** Smoothly scrub from **6:00 AM** sunrise through **3:30 PM** daylight, **6:45 PM** coral-rose sunset, and **10:00 PM** starry night—dynamically updating sky dome, sun azimuth, shadows, water reflections, underwater cyan pool beacons, bollards, and interior cove lighting.
- **Real Multi-Page PDF & Image Scanner (`UPLOAD PDF`):** Uses an inlined `pdfjs-dist` worker (zero external CDN, zero `fetch()` calls, works offline and under strict CSP) to render and scan each PDF page floor-by-floor, match embedded PDF room labels (`Living`, `Kitchen`, `Dining`, `Garage`, `Piano`, `Closet`, `Bedroom`, `Bath`, etc.), let you tweak room types/dimensions, and animate floors rising into 3D.
- **Guided Agent Tour (`TOUR ▶`):** Smooth spline walkthrough from Waterfront Arrival through the pool, living room, grand piano lounge, kitchen drawers, dining salon, 2-car gallery garage, floating stairs, master suite, spa bath, and rooftop pergola lounge—with optional Web Speech API voice narration.
- **100% Free & Self-Contained:** Bundled via `vite-plugin-singlefile` into a single `index.html` with zero paid APIs and zero server uploads.

## Preview Screenshots
![Arrival Sunset View](media/arrival_645pm.png)
![Top-Down Dollhouse with Live Preview Card](media/dollhouse_ground_645pm.png)
![360° Live Room Viewer — Living Room](media/room360_living.png)
![Multi-Page PDF Scan to 3D Dollhouse](media/pdf_uploaded_dollhouse.png)

## Local Development
```bash
cd app
npm install
npm run dev
npm run build
```
The compiled single-file bundle is copied to repo root `index.html` for GitHub Pages (`.nojekyll`).

> **Note:** Geometry, reflections, and lighting run in real-time WebGL2 inside the user's browser so arbitrary uploaded PDFs build immediately with no server rendering required; as such, real-time browser shading differs from offline path-traced CGI renders.
