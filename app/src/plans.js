/**
 * Built-in multi-floor architectural presets sharing the unified plan schema
 * used identically by uploaded floor-plan images.
 *
 * Coordinate convention (1 unit = 1 m, Y-up):
 *   +X = East, -X = West
 *   +Z = South (Street / Entrance), -Z = North (Pool / Sea View)
 */

export function buildPresetPlan(id = 'sora3') {
  if (id === 'loft1') {
    const p = buildSoraThreeFloor();
    p.name = 'Garden Loft Villa';
    p.subtitle = 'Single-Level Coastal Pavilion';
    p.floors = [p.floors[0]];
    p.stairs = [];
    p.hasRooftop = false;
    p.viewpoints = p.viewpoints.filter((v) => v.floorIndex === 0 || v.group === 'Outside');
    p.tourStops = p.tourStops.filter((s) => s.floorIndex === 0 || s.id === 'roof_final');
    return p;
  }
  if (id === 'duplex2') {
    const p = buildSoraThreeFloor();
    p.name = 'Courtyard Duplex';
    p.subtitle = 'Two-Story Contemporary Home';
    p.floors = p.floors.slice(0, 2);
    p.stairs = p.stairs.slice(0, 1);
    p.hasRooftop = false;
    p.viewpoints = p.viewpoints.filter((v) => v.floorIndex <= 1 || v.group === 'Outside');
    p.tourStops = p.tourStops.filter((s) => s.floorIndex <= 1 || s.id === 'roof_final');
    return p;
  }
  return buildSoraThreeFloor();
}

export function buildSoraThreeFloor() {
  return {
    name: 'Sora Residence',
    subtitle: '3-Level Coastal Architectural Villa',
    style: 'coastal',
    hasPool: true,
    hasRooftop: true,
    footprint: { xMin: -7.0, xMax: 7.0, zMin: -5.0, zMax: 5.0 },
    floors: [
      {
        id: 'f0',
        index: 0,
        name: 'Ground floor',
        elevationY: 0.0,
        height: 3.3,
        walls: [
          // Exterior perimeter
          { start: [-7.0, -5.0], end: [-2.2, -5.0], t: 0.24, openings: [{ type: 'window', offset: 0.85, width: 2.9, sill: 0.35, head: 2.85 }] },
          { start: [-2.2, -5.0], end: [3.2, -5.0], t: 0.24, openings: [{ type: 'door', kind: 'sliding_glass', offset: 0.45, width: 4.5, sill: 0.0, head: 2.88 }] },
          { start: [3.2, -5.0], end: [7.0, -5.0], t: 0.24, openings: [{ type: 'window', offset: 0.65, width: 2.5, sill: 0.35, head: 2.75 }] },
          { start: [-7.0, 5.0], end: [-2.2, 5.0], t: 0.24, openings: [{ type: 'window', offset: 1.15, width: 2.4, sill: 1.05, head: 2.55 }] },
          { start: [-2.2, 5.0], end: [3.2, 5.0], t: 0.24, openings: [
            { type: 'window', offset: 0.75, width: 0.9, sill: 0.25, head: 2.7 },
            { type: 'door', kind: 'pivot', offset: 2.05, width: 1.32, sill: 0.0, head: 2.7 },
          ]},
          { start: [3.2, 5.0], end: [7.0, 5.0], t: 0.24, openings: [{ type: 'window', offset: 1.1, width: 1.6, sill: 1.1, head: 2.65 }] },
          { start: [-7.0, -5.0], end: [-7.0, 0.2], t: 0.24, openings: [{ type: 'window', offset: 1.25, width: 2.6, sill: 0.42, head: 2.82 }] },
          { start: [-7.0, 0.2], end: [-7.0, 5.0], t: 0.24, openings: [] },
          { start: [7.0, -5.0], end: [7.0, 1.4], t: 0.24, openings: [{ type: 'window', offset: 1.15, width: 2.2, sill: 0.55, head: 2.65 }] },
          { start: [7.0, 1.4], end: [7.0, 5.0], t: 0.24, openings: [] },
          // Interior partitions
          { start: [3.2, -5.0], end: [3.2, 1.4], t: 0.16, openings: [{ type: 'door', kind: 'hinged', offset: 4.75, width: 1.0, sill: 0.0, head: 2.38 }] },
          { start: [3.2, 1.4], end: [3.2, 5.0], t: 0.16, openings: [] },
          { start: [3.2, 1.4], end: [7.0, 1.4], t: 0.16, openings: [{ type: 'door', kind: 'hinged', offset: 1.25, width: 0.96, sill: 0.0, head: 2.38 }] },
        ],
        rooms: [
          { id: 'gallery', name: 'Entrance Gallery', type: 'gallery', floorMat: 'travertine', bounds: [-2.2, 3.2, 2.0, 5.0] },
          { id: 'living', name: 'Living / Majlis', type: 'living', floorMat: 'travertine', bounds: [-2.2, 3.2, -5.0, 2.0] },
          { id: 'dining', name: 'Dining Nook', type: 'dining', floorMat: 'oak', bounds: [-7.0, -2.2, -5.0, 0.2] },
          { id: 'kitchen', name: 'Kitchen & Island', type: 'kitchen', floorMat: 'travertine', bounds: [-7.0, -2.2, 0.2, 5.0] },
          { id: 'guest_bed', name: 'Guest Suite', type: 'bedroom', floorMat: 'oak', bounds: [3.2, 7.0, -5.0, 1.4] },
          { id: 'ground_bath', name: 'Bath by the Window', type: 'bath', floorMat: 'travertine', bounds: [3.2, 7.0, 1.4, 5.0] },
        ],
        stairHole: { xMin: 1.45, xMax: 3.12, zMin: 2.15, zMax: 4.88 },
      },
      {
        id: 'f1',
        index: 1,
        name: 'First floor',
        elevationY: 3.55,
        height: 3.1,
        walls: [
          { start: [-7.0, -5.0], end: [0.2, -5.0], t: 0.24, openings: [{ type: 'window', offset: 1.2, width: 4.8, sill: 0.3, head: 2.65 }] },
          { start: [0.2, -5.0], end: [7.0, -5.0], t: 0.24, openings: [{ type: 'door', kind: 'sliding_glass', offset: 1.3, width: 4.1, sill: 0.0, head: 2.65 }] },
          { start: [-7.0, 5.0], end: [7.0, 5.0], t: 0.24, openings: [
            { type: 'window', offset: 1.6, width: 3.0, sill: 0.85, head: 2.45 },
            { type: 'window', offset: 9.2, width: 2.4, sill: 0.95, head: 2.45 },
          ]},
          { start: [-7.0, -5.0], end: [-7.0, 5.0], t: 0.24, openings: [{ type: 'window', offset: 1.5, width: 2.8, sill: 0.45, head: 2.55 }] },
          { start: [7.0, -5.0], end: [7.0, 5.0], t: 0.24, openings: [{ type: 'window', offset: 1.4, width: 2.6, sill: 0.45, head: 2.55 }] },
          // Interior suite dividers
          { start: [0.2, -5.0], end: [0.2, 2.0], t: 0.16, openings: [{ type: 'door', kind: 'hinged', offset: 5.1, width: 1.0, sill: 0.0, head: 2.32 }] },
          { start: [-7.0, 0.4], end: [0.2, 0.4], t: 0.16, openings: [{ type: 'door', kind: 'hinged', offset: 4.8, width: 1.0, sill: 0.0, head: 2.32 }] },
        ],
        rooms: [
          { id: 'master', name: 'Primary Suite', type: 'master_bedroom', floorMat: 'oak', bounds: [0.2, 7.0, -5.0, 2.0] },
          { id: 'lounge_up', name: 'Sky Lounge', type: 'lounge', floorMat: 'oak', bounds: [-7.0, 0.2, -5.0, 0.4] },
          { id: 'study', name: 'Studio & Office', type: 'office', floorMat: 'oak', bounds: [-7.0, 0.2, 0.4, 5.0] },
          { id: 'upper_hall', name: 'Stair Landing', type: 'hall', floorMat: 'travertine', bounds: [0.2, 7.0, 2.0, 5.0] },
        ],
        stairHole: { xMin: 1.45, xMax: 3.12, zMin: 2.15, zMax: 4.88 },
      },
      {
        id: 'f2',
        index: 2,
        name: 'Rooftop terrace',
        elevationY: 6.9,
        height: 2.9,
        isRooftop: true,
        walls: [],
        rooms: [
          { id: 'roof_lounge', name: 'Rooftop Pergola Lounge', type: 'rooftop', floorMat: 'deck', bounds: [-6.4, 6.4, -4.4, 4.4] },
        ],
        stairHole: { xMin: 1.45, xMax: 3.12, zMin: 2.15, zMax: 4.88 },
      },
    ],
    stairs: [
      { fromFloor: 0, toFloor: 1, x: 2.28, zStart: 4.55, zEnd: 2.15, width: 1.25 },
      { fromFloor: 1, toFloor: 2, x: 2.28, zStart: 4.55, zEnd: 2.15, width: 1.25 },
    ],
    viewpoints: [
      { id: 'entrance', name: 'Front Arrival', group: 'Outside', floorIndex: 0, pos: [0.55, 1.65, 8.6], lookAt: [0.2, 2.2, -2.0] },
      { id: 'gallery', name: 'Entrance Gallery', group: 'Ground floor', floorIndex: 0, pos: [0.1, 1.6, 4.05], lookAt: [0.1, 1.45, -5.5] },
      { id: 'living', name: 'Living / Majlis', group: 'Ground floor', floorIndex: 0, pos: [-1.75, 1.55, 0.75], lookAt: [0.85, 1.2, -4.6] },
      { id: 'island', name: 'Kitchen & Island', group: 'Ground floor', floorIndex: 0, pos: [-2.4, 1.72, 2.35], lookAt: [-4.75, 0.72, 2.35] },
      { id: 'dining', name: 'Dining Nook', group: 'Ground floor', floorIndex: 0, pos: [-2.7, 1.6, -0.8], lookAt: [-5.1, 1.15, -3.3] },
      { id: 'guest_bed', name: 'Guest Suite', group: 'Ground floor', floorIndex: 0, pos: [3.85, 1.6, 0.5], lookAt: [5.6, 1.15, -3.2] },
      { id: 'ground_bath', name: 'Bath by Window', group: 'Ground floor', floorIndex: 0, pos: [4.25, 1.6, 2.1], lookAt: [5.85, 0.9, 4.4] },
      { id: 'master', name: 'Primary Suite', group: 'First floor', floorIndex: 1, pos: [1.0, 5.15, 0.85], lookAt: [4.5, 4.7, -3.4] },
      { id: 'lounge_up', name: 'Sky Lounge', group: 'First floor', floorIndex: 1, pos: [-1.0, 5.15, -0.6], lookAt: [-4.8, 4.7, -3.2] },
      { id: 'study', name: 'Studio & Office', group: 'First floor', floorIndex: 1, pos: [-1.2, 5.15, 1.5], lookAt: [-5.0, 4.65, 3.6] },
      { id: 'rooftop', name: 'Rooftop Lounge', group: 'Rooftop', floorIndex: 2, pos: [-5.3, 8.55, 3.2], lookAt: [0.8, 7.65, -3.2] },
      { id: 'pool_terrace', name: 'Pool Terrace', group: 'Outside', floorIndex: 0, pos: [6.4, 1.68, -9.8], lookAt: [-0.4, 2.2, -3.0] },
      { id: 'street', name: 'Coastal Lane', group: 'Outside', floorIndex: 0, pos: [-11.5, 2.4, 16.2], lookAt: [0.5, 2.9, 2.0] },
      { id: 'aerial', name: 'Roof & Aerial', group: 'Outside', floorIndex: 2, pos: [-16.0, 14.8, -17.5], lookAt: [0.0, 3.0, 0.0] },
    ],
    tourStops: [
      { id: 'street', floorIndex: 0, room: 'Coastal Lane', pos: [-9.5, 2.2, 14.8], lookAt: [0.4, 2.8, 3.0], caption: 'Welcome to Sora Residence — a three-level coastal villa framed by palms along a curved private lane.' },
      { id: 'arrival', floorIndex: 0, room: 'Front Arrival', pos: [0.55, 1.65, 7.8], lookAt: [0.3, 1.75, 2.5], caption: 'Travertine stepping stones guide us past manicured coastal planters to the oversized teak pivot front door.' },
      { id: 'gallery', floorIndex: 0, room: 'Entrance Gallery', pos: [0.1, 1.6, 3.95], lookAt: [0.1, 1.45, -5.2], caption: 'Inside the Entrance Gallery, you get an uninterrupted sightline straight to the infinity pool and sea horizon.' },
      { id: 'kitchen', floorIndex: 0, room: 'Kitchen & Island', pos: [-2.4, 1.72, 2.55], lookAt: [-4.85, 0.72, 2.35], openDrawers: true, caption: 'Here is the honed Calacatta marble island — soft-close drawers reveal cutlery trays, dinner plates, bowls, and mugs.' },
      { id: 'dining', floorIndex: 0, room: 'Dining Nook', pos: [-2.75, 1.6, -0.75], lookAt: [-5.1, 1.15, -3.2], caption: 'Adjacent to the kitchen, the oak dining nook seats six beneath warm pendant light overlooking the terrace.' },
      { id: 'living', floorIndex: 0, room: 'Living / Majlis', pos: [-1.4, 1.55, 0.45], lookAt: [0.55, 1.15, -5.5], caption: 'The open living lounge pairs rounded boucle seating, sculpted ceramics, and pleated linen drapes beside sliding glass.' },
      { id: 'pool', floorIndex: 0, room: 'Pool Terrace', pos: [0.2, 1.65, -6.0], lookAt: [0.2, 1.35, -18.0], caption: 'Stepping onto the travertine sun deck, the turquoise infinity pool reflects the sky and coastal horizon.' },
      { id: 'guest', floorIndex: 0, room: 'Guest Suite', pos: [3.85, 1.6, 0.45], lookAt: [5.55, 1.1, -3.1], caption: 'Back inside on the ground floor, the corner Guest Suite enjoys peaceful sea views and warm European oak floors.' },
      { id: 'bath', floorIndex: 0, room: 'Bath by the Window', pos: [4.25, 1.6, 2.15], lookAt: [5.7, 0.9, 4.35], caption: 'Its en-suite spa bath features a sculpted freestanding soaking tub, curved brass filler, and frosted privacy glass.' },
      { id: 'stairs1', floorIndex: 1, room: 'Floating Staircase', pos: [2.25, 2.7, 4.35], lookAt: [2.25, 4.3, 1.5], caption: 'Now let us head upstairs along the floating oak staircase with clear glass balustrades and brushed brass rail.' },
      { id: 'master', floorIndex: 1, room: 'Primary Suite', pos: [1.0, 5.15, 0.9], lookAt: [4.8, 4.65, -3.3], caption: 'Welcome to the First Floor Primary Suite — elevated panoramic glazing opens onto a private glass-rail sea balcony.' },
      { id: 'lounge_up', floorIndex: 1, room: 'Sky Lounge', pos: [-0.9, 5.15, -0.5], lookAt: [-4.8, 4.7, -3.3], caption: 'Across the landing sits the upper Sky Lounge, designed as a serene reading room or family media sanctuary.' },
      { id: 'study', floorIndex: 1, room: 'Studio & Office', pos: [-1.1, 5.15, 1.5], lookAt: [-4.9, 4.65, 3.6], caption: 'Beside it, the sunlit Studio offers a generous oak desk overlooking the tree-lined street below.' },
      { id: 'stairs2', floorIndex: 2, room: 'Ascending to Roof', pos: [2.25, 6.2, 4.35], lookAt: [2.25, 7.9, 1.2], caption: 'One last climb brings us up to the crowning feature of this residence — the private rooftop terrace.' },
      { id: 'rooftop', floorIndex: 2, room: 'Rooftop Pergola Lounge', pos: [-5.3, 8.55, 3.2], lookAt: [0.8, 7.6, -3.0], caption: 'Under the architectural teak pergola you will find cushioned outdoor lounge seating, a glowing fire bowl, and 360-degree views.' },
      { id: 'roof_final', floorIndex: 2, room: 'Complete Residence Overview', pos: [-15.5, 14.5, -17.0], lookAt: [0.0, 3.0, 0.0], caption: 'That concludes our guided tour of Sora Residence — feel free to switch lighting modes or upload your own floor plan anytime.' },
    ],
  };
}
