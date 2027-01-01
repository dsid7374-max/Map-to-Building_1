# Map-to-Building_1 — Photorealistic Multi-Floor 3D Walkthrough Studio

Upload **1 or multiple floor-plan images** right in your browser (zero paid APIs, zero backend, zero `fetch()` calls) and instantly explore a smooth, detailed, multi-floor 3D residence with a **real-estate agent guided tour from entrance to rooftop**.

### Live Demo (GitHub Pages)
**[Open Map-to-Building_1 Live →](https://dsid7374-max.github.io/Map-to-Building_1/)**

---

## Key Features
1. **Upload Any Floor Plan (`Upload Plan` Studio):** Upload PNG/JPG/WebP floor plans directly in the browser. A built-in Canvas 2D parser isolates walls (adjustable threshold slider), detects enclosed rooms via flood-fill, overlays detected geometry live, and builds the complete 3D home instantaneously.
2. **Multi-Floor Architecture:** Supports **1, 2, 3, or 4+ floors** plus an optional **Rooftop Pergola Lounge**, automatically aligned **floating oak staircases with glass balustrades and brushed brass rails**, a vertical **Floor Switcher Rail (`Roof | F1 | G | All`)**, and a multi-floor interactive `Plan` minimap.
3. **Smooth Realistic Modeling & Materials:** Beveled `RoundedBoxGeometry` sofas, beds, islands, cabinets, and doors; `LatheGeometry` soaking tub, ceramic vases, and fire bowl; `TubeGeometry` gooseneck faucets, stair handrails, and curved palms; **512px procedural PBR textures** (Calacatta Gold marble, European wide-plank oak, travertine, limewash plaster, boucle fabric with `sheen`, clearcoat ceramics); **Contact AO shadow decals** beneath furniture; pleated linen curtains; recessed LED downlights; potted olive trees with alpha leaf cards; `RoomEnvironment` PMREM reflections; and `ACESFilmicToneMapping`.
4. **Guided Real-Estate Agent Tour (`▶️` Play):** Smoothly walks from the curved street and entrance door → every room on Floor 1 (opening kitchen island drawers automatically!) → up the floating staircase → every upper-floor room → out to the rooftop pergola lounge → final roof & aerial overview, complete with synchronized room narration cards and optional browser Web Speech API voiceover.
5. **Interactive Day / Evening / Night:** Switch live between bright sunlit day, glowing golden dusk, and starry night with glowing underwater pool illumination.

## Preview Gallery

| Evening Pool Terrace | Entrance Gallery (Day) |
| :---: | :---: |
| ![Evening Pool](media/evening_pool.png) | ![Entrance Gallery](media/day_gallery.png) |
| **Guided Agent Tour (Kitchen Island)** | **Rooftop Pergola Lounge** |
| ![Agent Tour](media/tour_agent_card.png) | ![Rooftop Lounge](media/day_rooftop.png) |
| **3-Level Aerial View** | **Upload Floor Plan Studio (Live CV Parser)** |
| ![Aerial 3 Levels](media/day_aerial_3fl.png) | ![Upload Studio](media/upload_studio_parsed.png) |

## Rebuild Locally
```bash
cd app
npm install
npm run build
```
