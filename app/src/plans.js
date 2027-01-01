/**
 * Unified multi-floor architectural plans matching the luxury Palm Villas presentation UX
 * AND our client-side PDF / image floor plan scanner.
 *
 * Coordinate convention (1 unit = 1 m, Y-up):
 *   +X = East, -X = West
 *   +Z = South (Street / Garage / Entry), -Z = North (Pool / Waterfront / Sunset Skyline)
 */

export function buildPresetPlan(id = 'villa06') {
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
  return buildPalmVilla06();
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
