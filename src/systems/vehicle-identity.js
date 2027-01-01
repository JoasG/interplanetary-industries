import { generations } from '../data/research.js';
import { buildConfiguration } from './hardware.js';

export const rocketSerial = serial => 'SN-' + String(serial).padStart(3, '0');

export function productionRevision(state, type) {
  return state.revisions[generations[type]?.integration]?.findLast(revision => revision.maturity === 'qualified')?.number;
}

export function makeVehicle(state, type, status, revision = productionRevision(state, type), kit = [], lines = []) {
  const vehicle = { id: state.nextId++, serial: state.nextVehicleSerial++, type, revision, status };
  buildConfiguration(state, vehicle, kit, lines);
  return vehicle;
}
