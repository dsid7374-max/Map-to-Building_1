/**
 * Unified multi-floor architectural plans matching the luxury Palm Villas presentation UX
 * AND our client-side PDF / image floor plan scanner.
 *
 * Coordinate convention (1 unit = 1 m, Y-up):
 *   +X = East, -X = West
 *   +Z = South (Street / Garage / Entry), -Z = North (Pool / Waterfront / Sunset Skyline)
 */

export function buildPresetPlan(id = 'proposed2') {
  if (id === 'villa06') return buildPalmVilla06();
  if (id === 'loft1') {
    const p = buildPalmVilla06();
    p.name = 'Garden Loft';
    p.tagline = 'VILLA 02 · SINGLE LEVEL';
    p.floors = [p.floors[0]];
    p.stairs = [];
    p.hasRooftop = false;
    p.viewpoints = p.viewpoints.filter((v) => v.floorIndex === 0 || v.group === 'Outside');
    p.tourStops = p.tourStops.filter((s) => s.floorIndex === 0 || s.id === 'roof_final');
    return p;
  }
  if (id === 'duplex2') {
    const p = buildPalmVilla06();
    p.name = 'Courtyard Duplex';
    p.tagline = 'VILLA 04 · TWO LEVELS';
    p.floors = p.floors.slice(0, 2);
    p.stairs = p.stairs.slice(0, 1);
    p.hasRooftop = false;
    p.viewpoints = p.viewpoints.filter((v) => v.floorIndex <= 1 || v.id === 'aerial');
    p.tourStops = p.tourStops.filter((s) => s.floorIndex <= 1);
    return p;
  }
  return buildProposedResidence();
}

/**
 * Exact metric architectural model of the user's non-square 2-level duplex residence
 * (39'-0" × ~68'-4" skewed parallelogram plot, ZERO swimming pool, 21 RCC structural columns,
 * twin front driveways for 4 cars, 2 lifts, 2 staircases, 2 OPEN TO SKY lightwell shafts,
 * and stepped front balconies). Neutral naming only — zero private titleblock info.
 */
export function buildProposedResidence() {
  const plotPoly = [
    [-5.94, -10.14], // NW (0.52m further south than NE!)
    [5.94, -10.66],  // NE
    [5.94, 10.14],   // SE
    [-5.94, 10.66],  // SW (0.52m further south than SE!)
  ];
  const gfFloorPoly = [
    [-5.94, -10.14],
    [5.94, -10.66],
    [5.94, 5.57],
    [-5.94, 5.80],
  ];
  const gfDrivewayPoly = [
    [-5.94, 5.80],
    [5.94, 5.57],
    [5.94, 10.14],
    [-5.94, 10.66],
  ];
  const ffFloorPoly = [
    [-5.94, -10.10],
    [5.94, -10.62],
    [5.94, 10.07],
    [3.75, 10.07],
    [3.75, 10.60],
    [0.22, 10.60],
    [0.22, 9.20],
    [-2.08, 9.20],
    [-2.08, 10.60],
    [-5.94, 10.60],
  ];

  // Exact 21 RCC structural columns matching both floors
  const rccColumns = [
    [0, -8.96, 0.22, 0.45], [-5.83, -8.73, 0.22, 0.44], [0, -4.68, 0.22, 0.44],
    [-5.83, -4.46, 0.22, 0.45], [0, -0.48, 0.22, 0.44], [-5.83, -0.26, 0.22, 0.44],
    [0, 5.79, 0.22, 0.45], [-5.83, 5.79, 0.22, 0.45], [0, 9.06, 0.22, 0.45],
    [-5.83, 9.06, 0.22, 0.45], [0, 1.26, 0.22, 0.44], [-4.2, -0.37, 0.44, 0.22],
    [-5.72, 1.37, 0.44, 0.22], [-4.2, 1.37, 0.44, 0.22], [5.83, -8.96, 0.22, 0.45],
    [5.83, -4.68, 0.22, 0.44], [5.83, -0.48, 0.22, 0.44], [5.83, 5.57, 0.22, 0.45],
    [5.83, 8.84, 0.22, 0.44], [1.64, 1.15, 0.45, 0.22], [1.64, -0.59, 0.45, 0.22],
  ].map(([x, z, w, d]) => ({ x, z, w, d }));

  // Inset slightly inside outer wall to keep ExtrudeGeometry triangulation watertight
  const gfOtsHoles = [
    [[-5.68, -9.94], [-0.26, -10.18], [-0.26, -9.00], [-5.68, -9.00]],
    [[0.26, -10.20], [3.22, -10.34], [3.22, -9.28], [0.26, -9.28]],
  ];
  const ffOtsHoles = [
    [[-5.68, -9.92], [-2.52, -10.06], [-2.52, -8.92], [-5.68, -8.92]],
    [[0.26, -10.18], [2.26, -10.27], [2.26, -8.35], [0.26, -8.35]],
  ];

  const stairW = { xMin: -5.80, xMax: -3.72, zMin: -4.14, zMax: -1.56 };
  const stairE = { xMin: 0.14, xMax: 2.25, zMin: 2.28, zMax: 5.56 };

  return {
    id: 'proposed2',
    name: 'Proposed Residence',
    tagline: '2-LEVEL · 39×68 FT PLOT · NO POOL',
    subtitle: 'Custom Non-Square 2-Level Twin-Bay Residence',
    siteMode: 'urban_plot',
    style: 'minimal',
    hasPool: false,
    hasRooftop: false,
    hasSkyline: false,
    plotPolygon: plotPoly,
    footprint: { xMin: -5.94, xMax: 5.94, zMin: -10.66, zMax: 10.66 },
    floors: [
      {
        id: 'f0',
        index: 0,
        shortLabel: 'GROUND',
        code: 'G',
        name: 'Ground floor',
        elevationY: 0.0,
        height: 3.35,
        floorPolygon: gfFloorPoly,
        drivewayPolygon: gfDrivewayPoly,
        drivewayDivider: [0.0, 5.80, 0.0, 10.40],
        drivewayCars: [
          { x: -4.40, z: 8.41, color: '#b5312c' },
          { x: -1.96, z: 8.41, color: '#22252b' },
          { x: 1.46, z: 8.05, color: '#e5e2dc' },
          { x: 3.90, z: 8.05, color: '#33526e' },
        ],
        columns: rccColumns,
        openToSkyHoles: gfOtsHoles,
        stairHole: stairE,
        stairHoles: [stairW, stairE],
        walls: [
          // Skewed North rear boundary walls (exact angled geometry!)
          { start: [-5.94, -10.14], end: [-0.0, -10.40], t: 0.22, exterior: true, openings: [] },
          { start: [0.0, -10.40], end: [3.34, -10.55], t: 0.22, exterior: true, openings: [] },
          { start: [3.34, -10.55], end: [5.94, -10.66], t: 0.22, exterior: true, openings: [{ type: 'window', offset: 0.45, width: 1.65, sill: 0.9, head: 2.35 }] },
          // West & East perimeter walls
          { start: [-5.90, -10.14], end: [-5.90, 5.80], t: 0.22, exterior: true, openings: [
            { type: 'window', offset: 2.4, width: 2.1, sill: 0.8, head: 2.4 },
            { type: 'window', offset: 12.6, width: 1.5, sill: 0.9, head: 2.3 },
          ] },
          { start: [5.90, -10.66], end: [5.90, 5.57], t: 0.22, exterior: true, openings: [
            { type: 'window', offset: 1.4, width: 1.8, sill: 0.95, head: 2.35 },
            { type: 'window', offset: 5.5, width: 2.2, sill: 0.65, head: 2.45 },
            { type: 'window', offset: 10.6, width: 3.1, sill: 0.45, head: 2.65 },
          ] },
          // South front facade (facing twin driveways — zero swimming pool!)
          { start: [-5.90, 5.80], end: [-0.0, 5.80], t: 0.22, exterior: true, openings: [
            { type: 'door', kind: 'pivot', offset: 3.65, width: 1.25, sill: 0.0, head: 2.55 },
            { type: 'window', offset: 0.8, width: 1.8, sill: 0.6, head: 2.4 },
          ] },
          { start: [0.0, 5.57], end: [5.90, 5.57], t: 0.22, exterior: true, openings: [
            { type: 'door', kind: 'pivot', offset: 2.55, width: 1.25, sill: 0.0, head: 2.55 },
            { type: 'window', offset: 4.15, width: 1.35, sill: 0.55, head: 2.55 },
          ] },
          // Central twin-bay dividing wall (x = 0)
          { start: [0.0, -10.40], end: [0.0, 5.80], t: 0.22, openings: [] },
          // West wing interior walls
          { start: [-5.88, -8.86], end: [0.0, -8.86], t: 0.16, openings: [{ type: 'window', offset: 1.2, width: 2.4, sill: 0.4, head: 2.6 }] },
          { start: [-5.88, -5.18], end: [-3.72, -5.18], t: 0.15, openings: [] },
          { start: [-3.72, -5.18], end: [-3.72, -1.52], t: 0.15, openings: [] },
          { start: [-5.72, -0.26], end: [-4.18, -0.26], t: 0.15, openings: [] },
          { start: [-4.18, -0.26], end: [-4.18, 1.30], t: 0.15, openings: [] },
          { start: [-5.72, 1.30], end: [-4.18, 1.30], t: 0.15, openings: [{ type: 'door', kind: 'hinged', offset: 0.32, width: 0.9, sill: 0.0, head: 2.25 }] },
          { start: [-5.88, 2.88], end: [-3.98, 2.88], t: 0.15, openings: [] },
          { start: [-3.98, 1.48], end: [-3.98, 2.88], t: 0.15, openings: [{ type: 'door', kind: 'hinged', offset: 0.26, width: 0.78, sill: 0.0, head: 2.2 }] },
          { start: [-2.88, -1.52], end: [-2.88, 5.80], t: 0.15, openings: [{ type: 'door', kind: 'hinged', offset: 3.1, width: 0.95, sill: 0.0, head: 2.3 }] },
          // East wing interior walls (exact room widths!)
          { start: [0.0, -9.18], end: [3.40, -9.18], t: 0.16, openings: [{ type: 'window', offset: 0.65, width: 1.85, sill: 0.5, head: 2.5 }] },
          { start: [3.40, -10.55], end: [3.40, -2.08], t: 0.16, openings: [{ type: 'door', kind: 'hinged', offset: 6.2, width: 1.0, sill: 0.0, head: 2.3 }] },
          { start: [3.40, -6.12], end: [5.90, -6.12], t: 0.15, openings: [{ type: 'door', kind: 'hinged', offset: 0.55, width: 1.15, sill: 0.0, head: 2.35 }] },
          { start: [0.0, -4.85], end: [3.40, -4.85], t: 0.15, openings: [{ type: 'door', kind: 'hinged', offset: 2.15, width: 0.88, sill: 0.0, head: 2.25 }] },
          { start: [1.73, -4.85], end: [1.73, -2.10], t: 0.15, openings: [{ type: 'door', kind: 'hinged', offset: 0.7, width: 0.82, sill: 0.0, head: 2.2 }] },
          { start: [0.0, -2.10], end: [3.40, -2.10], t: 0.15, openings: [] },
          { start: [0.0, -0.70], end: [1.73, -0.70], t: 0.15, openings: [{ type: 'door', kind: 'hinged', offset: 0.55, width: 0.8, sill: 0.0, head: 2.2 }] },
          { start: [1.73, -2.10], end: [1.73, -0.70], t: 0.15, openings: [] },
          { start: [0.0, -0.48], end: [1.62, -0.48], t: 0.15, openings: [] },
          { start: [0.0, 1.08], end: [1.62, 1.08], t: 0.15, openings: [{ type: 'door', kind: 'hinged', offset: 0.35, width: 0.9, sill: 0.0, head: 2.25 }] },
        ],
        rooms: [
          { id: 'gf_living', num: '01', name: 'Drg. / Living hall', subtitle: "13'-4½\" × 25'-7½\" · Main entry", type: 'living', floorMat: 'travertine', bounds: [2.25, 5.80, -2.05, 5.50], camPos: [2.85, 1.62, 4.75], lookAt: [4.65, 1.32, 0.25], hero: true },
          { id: 'gf_drive', num: '03', name: 'Driveway (4 Cars)', subtitle: 'Twin bays · No pool', type: 'garage', floorMat: 'darkstone', isOutdoor: true, bounds: [-5.88, 5.88, 5.82, 10.22], camPos: [-1.5, 2.15, 13.8], lookAt: [0.0, 1.25, 7.6], hero: true },
          { id: 'gf_kitchen', num: '04', name: 'Kitchen', subtitle: "8'-0\" × 14'-0\" · Rear east", type: 'kitchen', floorMat: 'travertine', bounds: [3.44, 5.82, -10.30, -6.14], camPos: [4.0, 1.62, -6.65], lookAt: [5.0, 1.1, -9.2], openDrawers: true },
          { id: 'gf_dining', num: '05', name: 'Dining space', subtitle: "8'-0\" × 13'-6\" · Beside kitchen", type: 'dining', floorMat: 'oak', bounds: [3.44, 5.82, -6.08, -2.14], camPos: [4.1, 1.62, -2.75], lookAt: [4.75, 1.1, -4.6] },
          { id: 'gf_bed', num: '06', name: 'Bed room', subtitle: "10'-10½\" × 14'-0\" · Ground", type: 'bedroom', floorMat: 'oak', bounds: [0.14, 3.36, -9.14, -4.89], camPos: [0.75, 1.62, -5.55], lookAt: [2.0, 1.15, -7.8] },
          { id: 'gf_dress', num: '07', name: 'Dress', subtitle: "5'-3\" × 8'-10½\"", type: 'closet', floorMat: 'oak', bounds: [1.76, 3.36, -4.82, -2.14], camPos: [2.5, 1.62, -2.55], lookAt: [2.55, 1.2, -4.2] },
          { id: 'gf_toilet_e', num: '08', name: 'Toilet (East)', subtitle: "5'-3\" × 8'-10½\"", type: 'bath', floorMat: 'travertine', bounds: [0.14, 1.70, -4.82, -2.14], camPos: [0.9, 1.62, -2.55], lookAt: [0.9, 1.15, -4.2] },
          { id: 'gf_pw', num: '09', name: 'PW room', subtitle: "5'-6\" × 4'-6\"", type: 'bath', floorMat: 'travertine', bounds: [0.14, 1.70, -2.06, -0.72], camPos: [0.9, 1.62, -0.95], lookAt: [0.9, 1.15, -1.85] },
          { id: 'gf_lift_e', num: '10', name: 'Lift (East)', subtitle: "5'-1½\" × 5'-1½\"", type: 'lift', floorMat: 'darkstone', bounds: [0.14, 1.60, -0.44, 1.04], camPos: [0.85, 1.62, 1.85], lookAt: [0.85, 1.35, 0.25] },
          { id: 'gf_stair_e', num: '11', name: 'East staircase', subtitle: 'UP to First floor', type: 'hall', floorMat: 'travertine', bounds: [0.14, 2.25, 2.28, 5.54], camPos: [1.2, 1.62, 5.1], lookAt: [1.2, 2.2, 2.8] },
          { id: 'gf_hall_w', num: '12', name: 'Ground floor hall', subtitle: 'West wing main lounge', type: 'lounge', floorMat: 'travertine', bounds: [-5.80, -0.14, -8.80, -4.28], camPos: [-4.8, 1.62, -4.8], lookAt: [-2.1, 1.25, -7.2] },
          { id: 'gf_hall_fw', num: '13', name: 'West entry hall', subtitle: 'Foyer & circulation', type: 'gallery', floorMat: 'travertine', bounds: [-2.82, -0.14, 1.48, 5.72], camPos: [-1.45, 1.62, 5.05], lookAt: [-1.45, 1.35, -0.8] },
          { id: 'gf_stair_w', num: '14', name: 'West staircase', subtitle: 'UP to First floor', type: 'hall', floorMat: 'travertine', bounds: [-5.80, -3.72, -4.12, -1.56], camPos: [-4.75, 1.62, -1.85], lookAt: [-4.75, 2.1, -3.8] },
          { id: 'gf_lift_w', num: '15', name: 'Lift (West)', subtitle: "5'-1½\" × 5'-1½\"", type: 'lift', floorMat: 'darkstone', bounds: [-5.70, -4.20, -0.22, 1.26], camPos: [-4.95, 1.62, 2.0], lookAt: [-4.95, 1.35, 0.5] },
          { id: 'gf_toilet_w', num: '16', name: 'Toilet (West)', subtitle: "5'-10½\" × 4'-6\"", type: 'bath', floorMat: 'travertine', bounds: [-5.80, -4.02, 1.48, 2.86], camPos: [-4.9, 1.62, 2.6], lookAt: [-4.9, 1.15, 1.7] },
          { id: 'gf_ots_nw', num: '17', name: 'Open to sky (NW)', subtitle: 'Natural lightwell shaft', type: 'open_to_sky', floorMat: 'deck', isOutdoor: true, bounds: [-5.72, -0.22, -10.02, -8.94], camPos: [-3.0, 2.4, -7.8], lookAt: [-3.0, 0.9, -9.5] },
          { id: 'gf_ots_nc', num: '18', name: 'Open to sky (NC)', subtitle: 'Natural lightwell shaft', type: 'open_to_sky', floorMat: 'deck', isOutdoor: true, bounds: [0.22, 3.26, -10.30, -9.24], camPos: [1.7, 2.4, -8.2], lookAt: [1.7, 0.9, -9.8] },
        ],
      },
      {
        id: 'f1',
        index: 1,
        shortLabel: 'FIRST',
        code: '01',
        name: 'First floor',
        elevationY: 3.60,
        height: 3.25,
        floorPolygon: ffFloorPoly,
        columns: rccColumns,
        openToSkyHoles: ffOtsHoles,
        stairHole: stairE,
        stairHoles: [stairW, stairE],
        balconies: [
          { xMin: -5.92, xMax: -2.08, zMin: 8.98, zMax: 10.58, sideL: true, sideR: true },
          { xMin: 0.22, xMax: 3.75, zMin: 9.04, zMax: 10.58, sideL: true, sideR: true },
          { xMin: 3.75, xMax: 5.92, zMin: 9.04, zMax: 10.05, sideL: false, sideR: true },
        ],
        walls: [
          // Skewed North rear boundary walls matching Ground
          { start: [-5.94, -10.10], end: [0.0, -10.36], t: 0.22, exterior: true, openings: [] },
          { start: [0.0, -10.36], end: [2.38, -10.47], t: 0.22, exterior: true, openings: [] },
          { start: [2.38, -10.47], end: [5.94, -10.62], t: 0.22, exterior: true, openings: [{ type: 'window', offset: 0.6, width: 2.0, sill: 0.5, head: 2.45 }] },
          // West & East exterior walls
          { start: [-5.90, -10.10], end: [-5.90, 9.02], t: 0.22, exterior: true, openings: [
            { type: 'window', offset: 2.2, width: 1.8, sill: 0.6, head: 2.4 },
            { type: 'window', offset: 15.8, width: 2.0, sill: 0.55, head: 2.45 },
          ] },
          { start: [5.90, -10.62], end: [5.90, 9.06], t: 0.22, exterior: true, openings: [
            { type: 'window', offset: 2.1, width: 2.2, sill: 0.5, head: 2.5 },
            { type: 'window', offset: 12.6, width: 2.4, sill: 0.55, head: 2.5 },
          ] },
          // Straightened South room front walls opening onto stepped balconies!
          { start: [-5.90, 8.94], end: [-3.0, 8.94], t: 0.22, exterior: true, openings: [{ type: 'door', kind: 'sliding_glass', offset: 0.45, width: 1.9, sill: 0.0, head: 2.45 }] },
          { start: [-3.0, 9.04], end: [0.0, 9.04], t: 0.22, exterior: true, openings: [{ type: 'door', kind: 'sliding_glass', offset: 0.5, width: 1.85, sill: 0.0, head: 2.45 }] },
          { start: [0.0, 9.04], end: [5.90, 9.04], t: 0.22, exterior: true, openings: [
            { type: 'window', offset: 0.45, width: 1.0, sill: 1.1, head: 2.25 },
            { type: 'door', kind: 'sliding_glass', offset: 2.6, width: 2.4, sill: 0.0, head: 2.45 },
          ] },
          // Center dividing wall (x = 0)
          { start: [0.0, -10.36], end: [0.0, 9.04], t: 0.22, openings: [] },
          // West wing interior walls
          { start: [-5.88, -8.84], end: [-2.40, -8.84], t: 0.15, openings: [{ type: 'window', offset: 0.7, width: 1.8, sill: 0.5, head: 2.4 }] },
          { start: [-2.40, -10.06], end: [-2.40, -5.12], t: 0.15, openings: [{ type: 'door', kind: 'hinged', offset: 3.1, width: 0.9, sill: 0.0, head: 2.25 }] },
          { start: [-5.88, -5.12], end: [0.0, -5.12], t: 0.15, openings: [{ type: 'door', kind: 'hinged', offset: 4.1, width: 0.95, sill: 0.0, head: 2.25 }] },
          { start: [-3.72, -5.12], end: [-3.72, -1.52], t: 0.15, openings: [] },
          { start: [-5.72, -0.22], end: [-4.18, -0.22], t: 0.15, openings: [] },
          { start: [-4.18, -0.22], end: [-4.18, 1.30], t: 0.15, openings: [] },
          { start: [-5.88, 2.92], end: [-3.00, 2.92], t: 0.15, openings: [] },
          { start: [-5.88, 4.54], end: [-3.00, 4.54], t: 0.15, openings: [] },
          { start: [-3.00, 2.92], end: [-3.00, 8.98], t: 0.15, openings: [{ type: 'door', kind: 'hinged', offset: 3.4, width: 0.9, sill: 0.0, head: 2.25 }] },
          { start: [-1.74, 2.42], end: [-1.74, 5.70], t: 0.15, openings: [] },
          { start: [-1.74, 5.70], end: [0.0, 5.70], t: 0.15, openings: [{ type: 'door', kind: 'hinged', offset: 0.35, width: 0.9, sill: 0.0, head: 2.25 }] },
          // East wing interior walls
          { start: [2.40, -10.46], end: [2.40, -4.86], t: 0.16, openings: [{ type: 'door', kind: 'hinged', offset: 3.6, width: 0.95, sill: 0.0, head: 2.25 }] },
          { start: [0.0, -4.86], end: [5.90, -4.86], t: 0.16, openings: [{ type: 'door', kind: 'hinged', offset: 1.3, width: 0.95, sill: 0.0, head: 2.25 }] },
          { start: [3.29, -4.86], end: [3.29, -1.72], t: 0.15, openings: [] },
          { start: [4.44, -4.86], end: [4.44, 1.30], t: 0.15, openings: [] },
          { start: [4.44, -1.76], end: [5.90, -1.76], t: 0.15, openings: [] },
          { start: [0.0, 1.28], end: [5.90, 1.28], t: 0.15, openings: [] },
          { start: [0.0, 5.68], end: [5.90, 5.68], t: 0.15, openings: [{ type: 'door', kind: 'hinged', offset: 3.2, width: 0.95, sill: 0.0, head: 2.25 }] },
          { start: [1.92, 5.68], end: [1.92, 9.04], t: 0.15, openings: [{ type: 'door', kind: 'hinged', offset: 0.5, width: 0.85, sill: 0.0, head: 2.2 }] },
          { start: [0.0, 7.14], end: [1.92, 7.14], t: 0.15, openings: [] },
        ],
        rooms: [
          { id: 'ff_bed_ne', num: '02', name: 'Master bedroom (NE)', subtitle: "11'-4½\" × 18'-9\" · Rear suite", type: 'master_bedroom', floorMat: 'oak', bounds: [2.44, 5.80, -10.30, -4.90], camPos: [3.1, 5.22, -5.55], lookAt: [4.4, 4.78, -8.5], hero: true },
          { id: 'ff_bed_nw', num: '19', name: 'Bed room (NW)', subtitle: "11'-4½\" × 12'-1½\"", type: 'bedroom', floorMat: 'oak', bounds: [-5.80, -2.44, -8.78, -5.16], camPos: [-5.1, 5.22, -5.7], lookAt: [-3.9, 4.75, -7.8] },
          { id: 'ff_kitchen', num: '20', name: 'Kitchen (First)', subtitle: "7'-6\" × 16'-7½\"", type: 'kitchen', floorMat: 'travertine', bounds: [-2.36, -0.14, -9.98, -5.16], camPos: [-1.75, 5.22, -5.8], lookAt: [-0.85, 4.7, -8.5] },
          { id: 'ff_terrace', num: '21', name: 'Terrace', subtitle: 'Open courtyard terrace', type: 'rooftop', floorMat: 'deck', isOutdoor: true, bounds: [0.14, 2.36, -8.18, -4.90], camPos: [1.25, 5.22, -5.3], lookAt: [1.25, 4.85, -7.5] },
          { id: 'ff_dining_w', num: '22', name: 'Dining / Living hall', subtitle: "11'-10½\" × 21'-10½\"", type: 'dining', floorMat: 'oak', bounds: [-3.66, -0.14, -5.04, 1.46], camPos: [-2.9, 5.22, 0.8], lookAt: [-1.2, 4.7, -3.1] },
          { id: 'ff_bed_mr', num: '23', name: 'Bed room (Mid)', subtitle: "10'-6\" × 13'-9\"", type: 'bedroom', floorMat: 'oak', bounds: [0.14, 3.24, -4.80, -0.64], camPos: [0.75, 5.22, -1.2], lookAt: [2.1, 4.75, -3.4] },
          { id: 'ff_living_e', num: '24', name: 'Living hall (East)', subtitle: "13'-4½\" × 14'-6\"", type: 'living', floorMat: 'travertine', bounds: [2.32, 5.80, 1.32, 5.62], camPos: [2.95, 5.22, 4.9], lookAt: [4.65, 4.85, 2.3] },
          { id: 'ff_lobby_e', num: '25', name: 'Lobby', subtitle: "8'-6\" × 6'-3\"", type: 'gallery', floorMat: 'travertine', bounds: [1.70, 4.38, -0.58, 1.24], camPos: [3.0, 5.22, 0.9], lookAt: [3.0, 4.85, -0.4] },
          { id: 'ff_bed_sw', num: '26', name: 'Bed room (SW)', subtitle: "9'-4½\" × 14'-6\" · Balcony", type: 'bedroom', floorMat: 'oak', bounds: [-5.80, -3.04, 4.60, 8.86], camPos: [-5.1, 5.22, 8.1], lookAt: [-4.1, 4.75, 5.5] },
          { id: 'ff_bed_sc', num: '27', name: 'Bed room (SC)', subtitle: "9'-6\" × 14'-4½\" · Balcony", type: 'bedroom', floorMat: 'oak', bounds: [-2.94, -0.14, 5.74, 8.96], camPos: [-2.3, 5.22, 8.2], lookAt: [-1.1, 4.75, 6.4] },
          { id: 'ff_bed_se', num: '28', name: 'Bed room (SE)', subtitle: "13'-0\" × 11'-0\" · Balcony", type: 'bedroom', floorMat: 'oak', bounds: [1.96, 5.80, 5.72, 8.96], camPos: [2.6, 5.22, 8.25], lookAt: [4.3, 4.75, 6.4] },
          { id: 'ff_deck_c', num: '29', name: 'Landscaping deck', subtitle: 'Central open lightwell', type: 'open_to_sky', floorMat: 'deck', isOutdoor: true, bounds: [-1.70, -0.14, 2.44, 3.66], camPos: [-0.9, 5.22, 3.4], lookAt: [-0.9, 4.5, 2.7] },
        ],
      },
    ],
    exteriorHotspots: [],
    stairs: [
      { fromFloor: 0, toFloor: 1, x: -4.76, zStart: -1.78, zEnd: -3.96, width: 1.05 },
      { fromFloor: 0, toFloor: 1, x: 1.18, zStart: 5.30, zEnd: 2.50, width: 1.15 },
    ],
    viewpoints: [
      { id: 'arrival', name: 'Street Arrival', group: 'Outside', floorIndex: 0, pos: [2.6, 4.0, 22.8], lookAt: [0.0, 3.3, 0.2] },
      { id: 'aerial', name: 'Roof & Aerial', group: 'Outside', floorIndex: 1, pos: [14.5, 16.5, 20.5], lookAt: [0.0, 2.2, 0.0] },
    ],
    tourStops: [
      { id: 'arr', floorIndex: 0, room: 'Street Arrival', pos: [2.6, 4.0, 22.8], lookAt: [0.0, 3.3, 0.2], caption: 'Welcome to Proposed Residence — built strictly to the skewed 39×68 ft parallelogram plot with twin driveways and zero swimming pool.' },
      { id: 'drive', floorIndex: 0, room: 'Twin Driveway (4 Cars)', pos: [-1.5, 2.15, 13.8], lookAt: [0.0, 1.25, 7.6], caption: 'Four-car covered driveway split down the center beneath the cantilevered First floor balconies.' },
      { id: 'gf_living', floorIndex: 0, room: 'Drg. / Living Hall', pos: [2.85, 1.62, 4.75], lookAt: [4.65, 1.32, 0.25], caption: 'Main 13\'-4½" × 25\'-7½" drawing and living hall positioned along the east front facade.' },
      { id: 'gf_dining', floorIndex: 0, room: 'Dining Space', pos: [4.1, 1.62, -2.75], lookAt: [4.75, 1.1, -4.6], caption: 'Dedicated 8\'-0" × 13\'-6" dining space leading directly into the rear east kitchen.' },
      { id: 'gf_kitchen', floorIndex: 0, room: 'Kitchen', pos: [4.0, 1.62, -6.65], lookAt: [5.0, 1.1, -9.2], openDrawers: true, caption: 'Rear 8\'-0" × 14\'-0" kitchen against the slanted north boundary wall.' },
      { id: 'gf_bed', floorIndex: 0, room: 'Ground Bedroom', pos: [0.75, 1.62, -5.55], lookAt: [2.0, 1.15, -7.8], caption: 'Ground floor 10\'-10½" × 14\'-0" bedroom lit by the adjacent Open to Sky shaft.' },
      { id: 'stairs', floorIndex: 1, room: 'East Staircase', pos: [1.18, 2.3, 5.1], lookAt: [1.18, 4.1, 2.5], caption: 'Ascending to the First floor, served by both east and west staircases and twin lifts.' },
      { id: 'ff_master', floorIndex: 1, room: 'Master Bedroom (NE)', pos: [3.1, 5.22, -5.55], lookAt: [4.4, 4.78, -8.5], caption: 'Spacious 11\'-4½" × 18\'-9" rear-east master suite tucked right under the slanted north wall.' },
      { id: 'ff_living', floorIndex: 1, room: 'Living Hall (East)', pos: [2.95, 5.22, 4.9], lookAt: [4.65, 4.85, 2.3], caption: 'First-floor living lounge flanked by three stepped front balconies and six family bedrooms.' },
      { id: 'aerial_end', floorIndex: 1, room: 'Aerial Overview', pos: [14.5, 16.5, 20.5], lookAt: [0.0, 2.2, 0.0], caption: 'Complete non-square 2-level duplex with 21 aligned RCC columns, 2 lifts, 2 stairs, and Open to Sky shafts.' },
    ],
  };
}

export function buildPalmVilla06() {
  return {
    name: 'Sora Residence',
    tagline: 'VILLA 06 · BEACHFRONT',
    subtitle: 'Luxury 3-Level Waterfront Residence',
    style: 'coastal',
    hasPool: true,
    hasRooftop: true,
    hasSkyline: true,
    footprint: { xMin: -8.0, xMax: 8.0, zMin: -5.6, zMax: 5.6 },
    floors: [
      {
        id: 'f0',
        index: 0,
        shortLabel: 'GROUND',
        code: 'G',
        name: 'Ground floor',
        elevationY: 0.0,
        height: 3.4,
        walls: [
          // North Waterfront Facade (massive floor-to-ceiling bronze glazing overlooking pool & sunset sea!)
          { start: [-8.0, -5.6], end: [-2.4, -5.6], t: 0.28, openings: [{ type: 'door', kind: 'sliding_glass', offset: 0.45, width: 4.7, sill: 0.0, head: 3.05 }] },
          { start: [-2.4, -5.6], end: [2.8, -5.6], t: 0.28, openings: [{ type: 'door', kind: 'sliding_glass', offset: 0.35, width: 4.5, sill: 0.0, head: 3.05 }] },
          { start: [2.8, -5.6], end: [8.0, -5.6], t: 0.28, openings: [{ type: 'door', kind: 'sliding_glass', offset: 0.4, width: 4.4, sill: 0.0, head: 3.05 }] },
          // South Street Facade (garage + entry)
          { start: [-8.0, 5.6], end: [-2.6, 5.6], t: 0.28, openings: [{ type: 'window', offset: 0.55, width: 4.2, sill: 0.0, head: 2.65 }] },
          { start: [-2.6, 5.6], end: [2.6, 5.6], t: 0.28, openings: [{ type: 'door', kind: 'pivot', offset: 1.9, width: 1.4, sill: 0.0, head: 2.9 }] },
          { start: [2.6, 5.6], end: [8.0, 5.6], t: 0.28, openings: [{ type: 'window', offset: 1.2, width: 3.0, sill: 0.7, head: 2.75 }] },
          // West & East Side Walls
          { start: [-8.0, -5.6], end: [-8.0, 5.6], t: 0.28, openings: [{ type: 'window', offset: 2.2, width: 2.4, sill: 0.55, head: 2.85 }] },
          { start: [8.0, -5.6], end: [8.0, 5.6], t: 0.28, openings: [{ type: 'window', offset: 2.2, width: 2.6, sill: 0.55, head: 2.85 }] },
          // Interior partitions matching the Palm Villas ground layout
          { start: [-2.6, 0.8], end: [-2.6, 5.6], t: 0.18, openings: [{ type: 'door', kind: 'hinged', offset: 2.6, width: 1.0, sill: 0.0, head: 2.4 }] },
          { start: [-8.0, 0.8], end: [-2.6, 0.8], t: 0.18, openings: [] },
          { start: [1.4, 2.4], end: [3.2, 2.4], t: 0.18, openings: [{ type: 'door', kind: 'hinged', offset: 0.42, width: 0.96, sill: 0.0, head: 2.38 }] },
          { start: [1.4, 2.4], end: [1.4, 5.6], t: 0.18, openings: [] },
          { start: [3.2, 2.4], end: [3.2, 5.6], t: 0.18, openings: [] },
        ],
        rooms: [
          { id: 'living', num: '01', name: 'Living room', subtitle: 'Double-height · Sea view', type: 'living', floorMat: 'travertine', bounds: [-8.0, -1.5, -5.6, 0.8], camPos: [-6.4, 1.65, -0.15], lookAt: [-2.6, 1.38, -4.8], hero: true },
          { id: 'garage', num: '04', name: 'Garage', subtitle: 'Two-car gallery', type: 'garage', floorMat: 'darkstone', bounds: [-8.0, -2.6, 0.8, 5.6], camPos: [-5.3, 2.25, 5.25], lookAt: [-5.3, 0.72, 1.75] },
          { id: 'entry', num: '05', name: 'Entrance foyer', subtitle: 'Grand double-door arrival', type: 'gallery', floorMat: 'travertine', bounds: [-2.6, -0.5, 0.8, 5.6], camPos: [-1.55, 1.62, 4.4], lookAt: [-1.55, 1.45, -3.5] },
          { id: 'stairs', num: '06', name: 'Floating stairs', subtitle: 'Oak treads · Glass rail', type: 'hall', floorMat: 'travertine', bounds: [-0.5, 1.4, 1.6, 5.6], camPos: [0.45, 1.7, 5.0], lookAt: [0.45, 2.5, 1.4] },
          { id: 'powder', num: '07', name: 'Powder room', subtitle: 'Stone vanity · Brass mirror', type: 'bath', floorMat: 'travertine', bounds: [1.4, 3.2, 2.4, 5.6], camPos: [2.25, 1.6, 4.95], lookAt: [2.3, 1.2, 2.8] },
          { id: 'kitchen', num: '08', name: 'Show kitchen', subtitle: 'Calacatta island · Drawers', type: 'kitchen', floorMat: 'travertine', bounds: [3.2, 8.0, 0.8, 5.6], camPos: [3.95, 1.72, 3.1], lookAt: [6.4, 0.85, 3.1], openDrawers: true },
          { id: 'dining', num: '09', name: 'Dining salon', subtitle: 'Seats eight · Pool terrace', type: 'dining', floorMat: 'oak', bounds: [2.6, 8.0, -5.6, 0.8], camPos: [3.4, 1.62, -0.4], lookAt: [5.6, 1.15, -3.2] },
          { id: 'piano', num: '10', name: 'Piano lounge', subtitle: 'Grand piano · Gulf view', type: 'piano', floorMat: 'travertine', bounds: [-1.5, 2.6, -5.6, 0.8], camPos: [-0.8, 1.62, -0.4], lookAt: [0.6, 1.1, -3.8] },
        ],
        stairHole: { xMin: -0.45, xMax: 1.35, zMin: 1.75, zMax: 5.1 },
      },
      {
        id: 'f1',
        index: 1,
        shortLabel: 'FIRST',
        code: '01',
        name: 'First floor',
        elevationY: 3.65,
        height: 3.2,
        walls: [
          { start: [-8.0, -5.6], end: [8.0, -5.6], t: 0.28, openings: [
            { type: 'window', offset: 0.8, width: 4.4, sill: 0.35, head: 2.8 },
            { type: 'door', kind: 'sliding_glass', offset: 5.9, width: 4.3, sill: 0.0, head: 2.8 },
            { type: 'window', offset: 11.0, width: 4.2, sill: 0.35, head: 2.8 },
          ]},
          { start: [-8.0, 5.6], end: [8.0, 5.6], t: 0.28, openings: [
            { type: 'window', offset: 1.0, width: 3.4, sill: 0.65, head: 2.65 },
            { type: 'window', offset: 11.4, width: 3.4, sill: 0.65, head: 2.65 },
          ]},
          { start: [-8.0, -5.6], end: [-8.0, 5.6], t: 0.28, openings: [{ type: 'window', offset: 2.4, width: 2.4, sill: 0.55, head: 2.7 }] },
          { start: [8.0, -5.6], end: [8.0, 5.6], t: 0.28, openings: [{ type: 'window', offset: 2.4, width: 2.4, sill: 0.55, head: 2.7 }] },
          // Suite partitions
          { start: [-2.8, -5.6], end: [-2.8, 5.6], t: 0.18, openings: [{ type: 'door', kind: 'hinged', offset: 4.2, width: 1.0, sill: 0.0, head: 2.35 }, { type: 'door', kind: 'hinged', offset: 7.4, width: 1.0, sill: 0.0, head: 2.35 }] },
          { start: [2.8, -5.6], end: [2.8, 5.6], t: 0.18, openings: [{ type: 'door', kind: 'hinged', offset: 4.2, width: 1.0, sill: 0.0, head: 2.35 }, { type: 'door', kind: 'hinged', offset: 7.4, width: 1.0, sill: 0.0, head: 2.35 }] },
          { start: [-8.0, 0.2], end: [-2.8, 0.2], t: 0.18, openings: [] },
          { start: [2.8, 0.2], end: [8.0, 0.2], t: 0.18, openings: [] },
        ],
        rooms: [
          { id: 'master', num: '02', name: 'Master bedroom', subtitle: 'Walk-in wardrobe · Spa bath', type: 'master_bedroom', floorMat: 'oak', bounds: [-2.8, 2.8, -5.6, 1.4], camPos: [-1.85, 5.28, 0.55], lookAt: [0.6, 4.72, -4.6], hero: true },
          { id: 'bed_nw', num: '12', name: 'Guest bedroom', subtitle: 'Private balcony suite', type: 'bedroom', floorMat: 'oak', bounds: [-8.0, -2.8, 0.2, 5.6], camPos: [-6.8, 5.25, 4.5], lookAt: [-4.6, 4.75, 1.8] },
          { id: 'spa_bath', num: '16', name: 'Spa bathroom', subtitle: 'Freestanding soaking tub', type: 'bath', floorMat: 'travertine', bounds: [-8.0, -2.8, -5.6, 0.2], camPos: [-6.7, 5.25, -0.9], lookAt: [-4.6, 4.45, -4.3] },
          { id: 'bed_ne', num: '14', name: 'Family suite', subtitle: 'Sunset sea outlook', type: 'bedroom', floorMat: 'oak', bounds: [2.8, 8.0, 0.2, 5.6], camPos: [4.0, 5.25, 4.5], lookAt: [6.2, 4.75, 1.8] },
          { id: 'closet', num: '18', name: 'Walk-in closet', subtitle: 'Illuminated oak millwork', type: 'closet', floorMat: 'oak', bounds: [2.8, 8.0, -5.6, 0.2], camPos: [3.8, 5.25, -0.8], lookAt: [6.4, 4.85, -3.9] },
          { id: 'upper_hall', num: '19', name: 'Atrium landing', subtitle: 'Double-height chandelier view', type: 'hall', floorMat: 'travertine', bounds: [-2.8, 2.8, 1.4, 5.6], camPos: [0.0, 5.25, 4.9], lookAt: [0.0, 5.0, -3.0] },
        ],
        stairHole: { xMin: -0.45, xMax: 1.35, zMin: 1.75, zMax: 5.1 },
      },
      {
        id: 'f2',
        index: 2,
        shortLabel: 'ROOF',
        code: 'R',
        name: 'Rooftop terrace',
        elevationY: 7.1,
        height: 2.9,
        isRooftop: true,
        walls: [],
        rooms: [
          { id: 'rooftop', num: '21', name: 'Rooftop lounge', subtitle: 'Pergola · Fire bowl · Skyline', type: 'rooftop', floorMat: 'deck', bounds: [-7.4, 7.4, -5.0, 5.0], camPos: [-5.4, 8.72, 3.6], lookAt: [1.5, 7.85, -3.5] },
        ],
        stairHole: { xMin: -0.45, xMax: 1.35, zMin: 1.75, zMax: 5.1 },
      },
    ],
    exteriorHotspots: [
      { id: 'pool', num: '03', name: 'Infinity pool', subtitle: 'Private beach · Gulf view', floorIndex: 0, pos: [-1.2, 0.05, -8.6], camPos: [4.0, 1.65, -10.8], lookAt: [-2.6, 1.0, -15.5], hero: true },
      { id: 'cabana', num: '11', name: 'Pool pergola', subtitle: 'Outdoor dining cabana', floorIndex: 0, pos: [6.8, 0.6, -8.6], camPos: [6.8, 1.65, -11.4], lookAt: [6.2, 1.3, -7.2] },
    ],
    stairs: [
      { fromFloor: 0, toFloor: 1, x: 0.45, zStart: 4.9, zEnd: 1.85, width: 1.35 },
      { fromFloor: 1, toFloor: 2, x: 0.45, zStart: 4.9, zEnd: 1.85, width: 1.35 },
    ],
    viewpoints: [
      { id: 'arrival', name: 'Arrival view', group: 'Outside', floorIndex: 0, pos: [0.0, 3.8, -25.8], lookAt: [0.0, 3.0, 0.0] },
      { id: 'pool', name: 'Infinity pool', group: 'Outside', floorIndex: 0, pos: [4.0, 1.65, -10.8], lookAt: [-2.6, 1.0, -15.5] },
      { id: 'aerial', name: 'Roof & aerial', group: 'Outside', floorIndex: 2, pos: [-16.0, 16.5, -19.0], lookAt: [0.0, 3.2, 0.0] },
    ],
    tourStops: [
      { id: 'arr', floorIndex: 0, room: 'Waterfront Arrival', pos: [0.0, 2.7, -23.5], lookAt: [0.0, 3.4, 0.0], caption: 'Welcome to Sora Residence — framed by glowing glass facades, swaying palms, and a private infinity pool overlooking the skyline.' },
      { id: 'pool', floorIndex: 0, room: 'Infinity pool', pos: [6.2, 1.48, -9.8], lookAt: [-1.5, 1.5, -4.0], caption: 'Along the illuminated pool terrace, warm soffit downlights and underwater cyan beacons mirror the evening sky.' },
      { id: 'living', floorIndex: 0, room: 'Living room', pos: [-6.4, 1.65, -0.3], lookAt: [-2.8, 1.45, -4.8], caption: 'Inside the double-height living room, rounded cream boucle seating rests beneath a glowing glass-petal chandelier.' },
      { id: 'piano', floorIndex: 0, room: 'Piano lounge', pos: [-0.8, 1.62, -0.4], lookAt: [0.6, 1.1, -3.8], caption: 'Adjacent sits the grand piano lounge framed by floor-to-ceiling sliding glass opening straight to the water.' },
      { id: 'kitchen', floorIndex: 0, room: 'Show kitchen', pos: [3.95, 1.72, 3.1], lookAt: [6.4, 0.85, 3.1], openDrawers: true, caption: 'The honed Calacatta marble kitchen island features interactive soft-close drawers with plates, bowls, mugs, and cutlery.' },
      { id: 'dining', floorIndex: 0, room: 'Dining salon', pos: [3.4, 1.62, -0.4], lookAt: [5.6, 1.15, -3.2], caption: 'Beside the glass wall, the warm oak dining salon seats eight under soft pendant illumination.' },
      { id: 'garage', floorIndex: 0, room: 'Garage gallery', pos: [-5.3, 1.6, 4.9], lookAt: [-5.3, 1.15, 1.5], caption: 'The illuminated two-car gallery garage features dark stone tiles, linear LED ceiling beams, and glazed courtyard walls.' },
      { id: 'stairs', floorIndex: 1, room: 'Floating stairs', pos: [0.45, 2.7, 4.8], lookAt: [0.45, 4.5, 1.5], caption: 'Heading upstairs along floating backlit oak treads framed by clear glass balustrades and brushed brass.' },
      { id: 'master', floorIndex: 1, room: 'Master bedroom', pos: [-1.7, 5.25, -0.1], lookAt: [0.6, 4.75, -4.6], caption: 'Upstairs, the primary suite opens onto a sweeping sunset sea view with tufted linen bedding and glowing cove light.' },
      { id: 'spa', floorIndex: 1, room: 'Spa bathroom', pos: [-6.7, 5.25, -0.9], lookAt: [-4.6, 4.45, -4.3], caption: 'The spa bath pairs a sculpted freestanding soaking tub with a curved brass filler and warm backlit stone walls.' },
      { id: 'rooftop', floorIndex: 2, room: 'Rooftop lounge', pos: [-5.4, 8.72, 3.6], lookAt: [1.5, 7.85, -3.5], caption: 'Crowning the villa, the rooftop pergola terrace offers cushioned lounge seating, a glowing fire bowl, and 360-degree skyline views.' },
    ],
  };
}
