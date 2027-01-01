import { CatmullRomCurve3, Vector3 } from 'three';
import { facilities } from '../data/facilities.js';

// Metres, X east and Z south. These positions are centres of the rectangles in MASTER_LAYOUT_START.svg.
export const region = { name: 'Gulf Range', description: 'Atlantic coastal industrial corridor' };
export const complexes = {
  works: {
    name: 'Production Complex', description: 'Bayline Works · vehicle production and assembly',
    center: [850, 850], camera: [1000, 110, 1028], target: [864, 7, 828],
  },
  coast: {
    name: 'Launch Complex', description: 'LC-01 · horizontal integration and launch',
    center: [2150, 850], camera: [1982, 110, 1087], target: [2165, 9, 826],
  },
  range: {
    name: 'Test Complex', description: 'Palmetto Range · research and propulsion testing',
    center: [850, 2050], camera: [1060, 186, 2180], target: [819, 9, 1996],
  },
};

const placements = {
  engine: [792.5, 787.5], structures: [911, 751], assembly: [930, 852],
  warehouse: [785, 850], admin: [826, 908],
  pad1: [2232.5, 802.5], hif: [2085, 805], launch_tanks: [2222.5, 882.5], launch_control: [2090, 872.5],
  stage_test: [704, 1826], merlin_test: [930, 2047.5], test_workshop: [795, 1990], test_tanks: [898, 2170], test_control: [782.5, 2035],
};
const grades = { works: 4.4, coast: 3.9, range: 4.25 };
export const earthLayout = Object.fromEntries(Object.entries(placements).map(([id, [x, z]]) => {
  const { complex, width, depth } = facilities[id];
  return [id, { id, complex, width, depth, x, z, y: grades[complex] }];
}));

// Gentle grading is confined to the actual facilities; the ground between them remains natural.
export const gradedSites = Object.values(earthLayout).map(site => ({ ...site, verge: 16 }));
// Grade the continuous yard and rail bed between the buildings, including their shoulders.
for (const [complex,x,z,width,depth] of [
  ['works',857,835,265,215], ['coast',2157,844,270,173], ['range',860,2076,210,223],
]) gradedSites.push({x,z,width,depth,y:grades[complex],verge:12});

export const constructionBounds = {
  works: [460, 570, 1195, 1080],
  coast: [1800, 545, 2520, 1040],
  range: [490, 1800, 1500, 2640],
};

export const launchRail = {
  from: [2064, 805], to: [earthLayout.pad1.x, earthLayout.pad1.z],
  deckY: earthLayout.pad1.y + 2.45,
};

export function railForPad(site) {
  return site ? { from: [2135, 804], to: [site.x, site.z], deckY: site.y + 2.45 } : launchRail;
}

const nodeId = ([x, z]) => `road:${x}:${z}`;
export function roadEdge(id, points, width = 6, primary = false) {
  return { id, from: nodeId(points[0]), to: nodeId(points.at(-1)), width, primary, points };
}
const west = [268, 1450], worksJ = [850, 1426], testJ = [1050, 1438], launchJ = [2150, 1437];
const worksOuter = [865, 928], worksApron = [861, 884], worksMid = [835, 859], worksNorth = [846, 812], worksHead = [850, 792];
const coastOuter = [2144, 936], coastMid = [2153, 894], coastPad = [2166, 841], coastHead = [2145, 820];
const rangeTop = [850, 1989], rangeYard = [839, 2019], rangeStorage = [860, 2074];

export const regionRoads = [
  roadEdge('main-west', [west, [480, 1427], [663, 1419], worksJ], 8, true),
  roadEdge('main-works', [worksJ, [943, 1433], testJ], 8, true),
  roadEdge('main-east', [testJ, [1280, 1456], [1540, 1459], [1770, 1436], [1950, 1425], launchJ], 8, true),
  roadEdge('main-coast', [launchJ, [2320, 1419], [2495, 1408], [2635, 1434]], 8, true),
  roadEdge('works-access', [worksJ, [832, 1220], [842, 1050], worksOuter]),
  roadEdge('works-south', [worksOuter, [869, 904], worksApron]),
  roadEdge('works-apron', [worksApron, worksMid]),
  roadEdge('dock-assembly-front', [worksApron, [909, 884]]),
  roadEdge('works-mid', [worksMid, worksNorth]),
  roadEdge('works-north', [worksNorth, worksHead]),
  roadEdge('dock-admin', [worksOuter, [826, 928]]),
  roadEdge('dock-warehouse', [worksMid, [817, 860], [806, 872], [787, 875]]),
  roadEdge('dock-structures', [worksNorth, [866, 797], [883, 787], [909, 784]]),
  roadEdge('dock-engine', [worksHead, [838, 793], [833, 811], [812, 816]]),
  roadEdge('coast-access', [launchJ, [2142, 1240], [2148, 1092], coastOuter]),
  roadEdge('coast-south', [coastOuter, coastMid]),
  roadEdge('coast-mid', [coastMid, coastPad]),
  roadEdge('coast-north', [coastPad, coastHead]),
  roadEdge('dock-launch-control', [coastMid, [2128, 889], [2090, 889]]),
  roadEdge('dock-launch-tanks', [coastMid, [2175, 903], [2205, 904]]),
  roadEdge('dock-pad', [coastPad, [2191, 841], [2206, 839]]),
  roadEdge('dock-hif', [coastHead, [2129, 805]]),
  roadEdge('range-access', [testJ, [937, 1553], [859, 1735], [846, 1900], rangeTop]),
  roadEdge('range-north', [rangeTop, rangeYard]),
  roadEdge('range-mid', [rangeYard, rangeStorage]),
  roadEdge('dock-workshop', [rangeTop, [828, 1994], [811, 2006]]),
  roadEdge('dock-test-control', [rangeYard, [811, 2017], [784, 2021]]),
  roadEdge('dock-stage-stand', [rangeTop, [829, 1955], [780, 1934], [735, 1905], [704, 1853]], 8),
  roadEdge('dock-test-stand', [rangeYard, [890, 2021], [930, 2031]]),
  roadEdge('dock-test-storage', [rangeStorage, [871, 2100], [875, 2144], [889, 2155]]),
];

export function asRoadCurve(road) {
  return { ...road, curve: new CatmullRomCurve3(road.points.map(([x, z]) => new Vector3(x, 0, z))) };
}
export const roadCurves = regionRoads.map(asRoadCurve);
export function roadNetwork(expansions = []) {
  const edges = [...regionRoads, ...expansions.flatMap(site => site.road ? [site.road] : [])];
  const nodes = Object.fromEntries(edges.flatMap(edge => [[edge.from, edge.points[0]], [edge.to, edge.points.at(-1)]]));
  return { nodes, edges };
}
