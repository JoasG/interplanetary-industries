// Coordinates are metres, with positive Z inland and Y up.
export const earthLayout = {
  pad: { x: -103, z: -55, y: 1.65, angle: 0, focus: [0, 15, 0] },
  propellant: { x: -14, z: -49, y: 1.65, angle: 0, focus: [0, 4, 0] },
  assembly: { x: 87, z: 12, y: 1.65, angle: -0.07, focus: [0, 8, 0] },
};

export const earthExpansionSites = [
  { id: 'east-apron', x: 173, z: -18, y: 1.65, angle: -0.07, width: 58, depth: 56 },
  { id: 'inland-operations', x: 128, z: 104, y: 1.65, angle: 0, width: 63, depth: 45 },
];

export const rocketBaseY = 4.65;
