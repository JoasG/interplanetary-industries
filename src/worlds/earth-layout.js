import { CatmullRomCurve3, Vector3 } from 'three';

// Metres, with north toward the sea (-Z). The sites share one continuous region.
export const region = {
  name: 'Gulf Range',
  description: 'Atlantic coastal industrial corridor',
  camera: [2220, 4160, 5130],
  target: [190, 18, 1060],
};

export const complexes = {
  coast: {
    name: 'Coastal Launch Complex', description: 'LC-01 · Integration and launch',
    camera: [1435, 176, -178], target: [1721, 16, -493],
  },
  works: {
    name: 'Bayline Works', description: 'MFG-01 · Vehicle manufacturing',
    camera: [-1625, 138, 913], target: [-1350, 24, 643],
  },
  range: {
    name: 'Palmetto Engine Range', description: 'ETS-01 · Merlin acceptance testing',
    camera: [-1182, 141, 3435], target: [-951, 38, 3193],
  },
};

export const earthLayout = {
  pad: { complex: 'coast', x: 1740, z: -615, y: 3.4, angle: 0, focus: [0, 19, 0] },
  assembly: { complex: 'coast', x: 1740, z: -379, y: 3.4, angle: Math.PI, focus: [0, 6, 0] },
  propellant: { complex: 'coast', x: 1654, z: -594, y: 3.4, angle: -.15, focus: [0, 5, 0] },
  factory: { complex: 'works', x: -1350, z: 640, y: 20.0, angle: .24, focus: [8, 8, 9] },
  test: { complex: 'range', x: -960, z: 3190, y: 32.5, angle: -.42, focus: [0, 8, 0] },
};

export const earthExpansionSites = [
  { id: 'coastal-east', complex: 'coast', x: 2120, z: -480, angle: -.24, width: 230, depth: 250 },
  { id: 'bayline-north', complex: 'works', x: -1480, z: 305, angle: .21, width: 285, depth: 220 },
  { id: 'palmetto-east', complex: 'range', x: -620, z: 3200, angle: -.37, width: 270, depth: 250 },
];

export const gradedSites = [
  { x: 1740, z: -508, width: 256, depth: 355, angle: 0, y: 3.4, verge: 34 },
  { x: -1353, z: 665, width: 315, depth: 229, angle: .24, y: 20.0, verge: 84 },
  { x: -963, z: 3205, width: 251, depth: 190, angle: -.42, y: 32.5, verge: 87 },
];

export const launchRail = {
  hangarZ: earthLayout.assembly.z + 14,
  padZ: earthLayout.pad.z,
  deckY: earthLayout.pad.y + 2.45,
};

export const regionRoads = [
  {
    name: 'Gulf Range Parkway', width: 8.4, primary: true,
    points: [[-5700, 1160], [-4750, 1190], [-4070, 1000], [-3480, 780], [-2920, 833], [-2380, 908],
      [-1900, 823], [-1510, 791], [-1140, 760], [-790, 710], [-365, 472], [128, 383], [510, 365],
      [825, 244], [1046, 81], [1160, -72], [1332, -248], [1456, -298], [1615, -290], [1740, -289],
      [1855, -313], [1990, -355], [2112, -332], [2240, -240], [2480, -152], [2790, -148], [3145, -12], [3440, 89], [4050, 122]],
  },
  {
    name: 'Palmetto Access', width: 7.05, primary: true,
    points: [[-790, 710], [-707, 803], [-668, 977], [-571, 1214], [-606, 1455], [-823, 1756], [-910, 2000],
      [-885, 2260], [-1049, 2606], [-1180, 2791], [-1170, 2974], [-1055, 3055], [-980, 3099]],
  },
  { width: 7.0, points: [[-1448, 785], [-1447, 753], [-1434, 719], [-1390, 705], [-1349, 707], [-1246, 703]] },
  { width: 7.0, points: [[-980, 3099], [-965, 3132], [-904, 3134], [-865, 3152], [-854, 3202]] },
  { width: 7.8, points: [[1855, -313], [1842, -365], [1827, -442], [1832, -508], [1815, -564], [1793, -587]] },
  { width: 6.4, points: [[1627, -291], [1629, -382], [1630, -483], [1647, -544], [1650, -562]] },
  { width: 6.2, points: [[1831, -412], [1812, -401], [1775, -405], [1740, -417], [1715, -422], [1664, -431], [1632, -448]] },
];

export const roadCurves = regionRoads.map(road => ({
  ...road,
  curve: new CatmullRomCurve3(road.points.map(([x, z]) => new Vector3(x, 0, z))),
}));
