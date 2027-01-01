import { facilities } from '../data/facilities.js';
import { expansionTerms } from '../data/upgrades.js';
import { asRoadCurve, constructionBounds, earthLayout, launchRail, roadCurves, roadEdge, roadNetwork } from './earth-layout.js';
import { groundHeight } from './earth-surface.js';

const start = Object.values(earthLayout);
const infrastructureClearance = 1.8;
const detachedStageSites = [[1266, 2405], [1420, 2576], [651, 2310]];
const detached = kind => ['stand', 'stage-stand'].includes(kind);
const detachedStandSites = [[1160, 2157], [947, 2350], [1266, 2405], [651, 2310], [1420, 2576], [605, 1991], [1160, 1870]];
// Each physical reservation is relative to the original facility. Dimensions
// include the apron, so later construction also clears the loading face.
const growth = {
  pad1: [['Launch Pad 2',0,-108,65,65]],
  engine: [['Clean assembly wing',-47,0,29,30,'clean'],null,['Compressor house',6,-25,19,15,'plant']],
  structures: [['Forming line extension',62,0,34,40,'forming'],null,['Tooling shop',-19,-29,33,18,'clean']],
  assembly: [null,['Parallel integration bay',0,-27,65,19,'bay'],['Handling plant',-49,-3,18,15,'plant']],
  warehouse: [['Dispatch docks',-27,3,19,25,'dock'],null,['Bulk store',0,-23,32,21,'clean']],
  admin: [['Records wing',-20,-2,15,11,'office'],null,['Engineering offices',-4,-13,15,11,'office']],
  hif: [null,['Second integration position',-6,-24,55,18,'bay'],['Service plant',-42,2,14,17,'plant']],
  launch_control: [null,['Communications wing',-16,-1,12,12,'office']],
  test_control: [['Telemetry wing',-13,1,11,8,'office'],null,['Equipment room',0,10,12,10,'plant']],
  test_workshop: [['Service bay',-22,0,14,19,'dock'],null,['Inspection shop',2,-16,18,12,'clean']],
  launch_tanks: [['Cryogenic vessel pair',30,1,15,23,'cryo'],['Pump and metering skid',9,-22,16,9,'plant'],['Bulk storage pair',-7,-26,15,17,'bulk']],
  test_tanks: [['Test vessel pair',3,17,18,14,'bulk'],['Valve house',-17,0,9,13,'plant']],
};
const internalNames = {engine:'Tooling refit',structures:'Line reconfiguration',assembly:'Bay refit',warehouse:'Racking refit',admin:'Office refit',hif:'Integration tooling',launch_control:'Console refit',test_control:'Telemetry refit',test_workshop:'Shop refit',launch_tanks:'Storage system refit',test_tanks:'Storage system refit'};
const [railStart, railEnd] = [launchRail.from, launchRail.to];

export function footprintDistance(site, x, z) {
  return Math.hypot(Math.max(0, Math.abs(x - site.x) - site.width / 2),
    Math.max(0, Math.abs(z - site.z) - site.depth / 2));
}

export function footprintsOverlap(a, b) {
  return Math.abs(a.x - b.x) < (a.width + b.width) / 2 - .001 &&
    Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 - .001;
}

function samples(road) {
  return road.curve.getSpacedPoints(Math.max(1, Math.ceil(road.curve.getLength() / 2.8)));
}

const baseRoadSamples = roadCurves.map(road => ({ width: road.width, points: samples(road) }));
const railSamples = samples(asRoadCurve(roadEdge('launch-rail', [railStart, railEnd], 7)));

function conflictWithRoad(site, roads) {
  return roads.some(({ width, points }) =>
    points.some(point => footprintDistance(site, point.x, point.z) < width / 2 + infrastructureClearance));
}

function surfaceLevels(site) {
  const values = [];
  for (const u of [-.5, 0, .5]) for (const v of [-.5, 0, .5]) {
    values.push(groundHeight(site.x + site.width * u, site.z + site.depth * v));
  }
  return values;
}

function sheltered(site, occupied) {
  const radius = facilities[site.parentId ?? site.id].bufferM;
  return occupied.every(other => {
    const otherRadius = facilities[other.parentId ?? other.id].bufferM;
    if (radius && otherRadius) return Math.hypot(site.x - other.x, site.z - other.z) >= radius + otherRadius;
    if (radius) return footprintDistance(other, site.x, site.z) >= radius;
    if (otherRadius) return footprintDistance(site, other.x, other.z) >= otherRadius;
    return true;
  });
}

function eligible(site, occupied, roads) {
  const [left, top, right, bottom] = constructionBounds[site.complex];
  if (site.x - site.width / 2 < left || site.x + site.width / 2 > right ||
      site.z - site.depth / 2 < top || site.z + site.depth / 2 > bottom) return false;
  if (occupied.some(other => footprintsOverlap(site, other)) ||
      conflictWithRoad(site, roads) ||
      (site.complex === 'coast' && conflictWithRoad(site, [{ width: 7, points: railSamples }])) ||
      !sheltered(site, occupied)) return false;
  const heights = surfaceLevels(site);
  return Math.min(...heights) >= 1.0 && Math.max(...heights) - Math.min(...heights) < 1.55;
}

function connectStand(site, occupied, expansions) {
  const { nodes } = roadNetwork(expansions);
  // Try existing junctions near the installation, shortest routes first.
  const goal = [site.x, site.z - site.depth / 2 - 7];
  const distance = ([x, z]) => Math.hypot(x - goal[0], z - goal[1]);
  const anchors = Object.values(nodes).filter(p => p[1] > 1930 && distance(p) < 490).sort((a, b) => distance(a) - distance(b));
  for (const origin of anchors) {
    for (const points of [[origin, goal], [origin, [origin[0], goal[1] - 13], goal]]) {
      const unique = points.filter((p, i) => !i || p[0] !== points[i - 1][0] || p[1] !== points[i - 1][1]);
      if (unique.length < 2) continue;
      const road = roadEdge(`access-${site.id}`, unique);
      const pointsOnRoad = samples(asRoadCurve(road));
      if (occupied.some(building => conflictWithRoad(building, [{ width: road.width, points: pointsOnRoad }])) ||
          pointsOnRoad.some(p => groundHeight(p.x, p.z) < .75)) continue;
      return road;
    }
  }
  return null;
}

function nextExpansion(parentId, expansions, count) {
  if (!Object.hasOwn(facilities, parentId)) return null;
  const facility = facilities[parentId];
  const upgrade = facility.upgrade;
  if (!upgrade) return null;
  const base = earthLayout[facility.location ?? parentId];
  const id = parentId + '-annex-' + (count + 1);
  const design = growth[parentId]?.[count];
  const internal = {id, parentId, complex:base.complex, x:base.x, z:base.z, y:base.y, width:0, depth:0, internal:true, name:internalNames[parentId]};
  if (facility.kind === 'department') return { ...internal, name: upgrade.name };
  if (!detached(facility.kind) && !design) return internal;
  const occupied = [...start, ...expansions.filter(site => !site.internal)];
  const roads = [...baseRoadSamples, ...expansions.filter(site => site.road).map(site =>
    ({ width: site.road.width, points: samples(asRoadCurve(site.road)) }))];
  const options = facility.kind === 'stage-stand' ? detachedStageSites : facility.kind === 'stand' ? detachedStandSites : [[base.x + design[1], base.z + design[2]]];
  for (const [x, z] of options) {
    const site = {
      id, parentId, complex:base.complex, x, z, width:design?.[3] ?? upgrade.width,
      depth:design?.[4] ?? upgrade.depth, form:design?.[5] ?? facility.kind, name:design?.[0] ?? upgrade.name,
      y:(facility.kind === 'pad' || detached(facility.kind)) ? groundHeight(x,z) : base.y,
    };
    if (!eligible(site, occupied, roads)) continue;
    if (detached(facility.kind)) {
      site.road = connectStand(site, [...occupied, site], expansions);
      if (!site.road) continue;
    }
    return site;
  }
  return detached(facility.kind) ? null : internal;
}

function builtStep(site) {
  return Number(site.id.split('-').at(-1)) - 1;
}

function physicalSteps(id) {
  if (facilities[id].kind === 'department') return [0];
  if (facilities[id].kind === 'stage-stand') return [0];
  if (facilities[id].kind === 'stand') return detachedStandSites.map((_, step) => step);
  return (growth[id] ?? []).flatMap((design, step) => design ? [step] : []);
}

export function planExpansion(id, expansions) {
  for (const [level, step] of physicalSteps(id).entries()) {
    if (expansions.some(site => site.parentId === id && builtStep(site) === step)) continue;
    const site = nextExpansion(id, expansions, step);
    if (site && (!site.internal || facilities[id].kind === 'department')) return { ...site, ...expansionTerms(id, level) };
  }
  return null;
}

// Old saves retain their purchased levels and the geometry from their original steps.
export function restoreExpansions(order) {
  if (!Array.isArray(order)) return null;
  const sites = [], counts = new Map();
  for (const entry of order) {
    const legacy = typeof entry === 'string';
    const id = legacy ? entry : entry?.parentId;
    if (!Object.hasOwn(facilities, id) || !facilities[id].upgrade) return null;
    const step = legacy ? counts.get(id) ?? 0 : entry.step;
    if (!Number.isSafeInteger(step) || step < 0 || sites.some(site => site.parentId === id && builtStep(site) === step)) return null;
    const site = nextExpansion(id, sites, step);
    if (!site) return null;
    counts.set(id, step + 1);
    const level = physicalSteps(id).indexOf(step);
    if (legacy || entry.legacy === true) {
      if (!facilities[id].upgrade.gain) return null;
      sites.push({ ...site, legacy: true, gain: facilities[id].upgrade.gain, monthly: 65_000 });
    } else {
      if (level < 0 || (site.internal && facilities[id].kind !== 'department')) return null;
      sites.push({ ...site, ...expansionTerms(id, level) });
    }
  }
  return sites;
}

export const expansionRecord = site => ({
  parentId: site.parentId, step: builtStep(site), ...(site.legacy ? { legacy: true } : {}),
});
