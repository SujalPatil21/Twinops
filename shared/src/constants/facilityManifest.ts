import type { AssetType, AssetZone, Vector3D } from '../types/domain.js';

export type FloorLevel = 1 | 2 | 3;

export interface FacilitySlotDefinition {
  slot: string;
  zone: AssetZone;
  floor: FloorLevel;
  allowedType: AssetType;
  modelKey: 'server' | 'cooling' | 'ups' | 'network';
  modelFile: string;
  position: Vector3D;
  rotationY: number;
  initialAssetCode?: string;
  initialAssetName?: string;
  initialDependencyCodes?: readonly string[];
}

export const FACILITY_MODELS = {
  facility: '/models/facility.glb',
  assembledPreview: '/models/facility_preview.glb',
  equipment: {
    server: '/models/server_rack.glb',
    cooling: '/models/cooling_unit.glb',
    ups: '/models/ups_unit.glb',
    network: '/models/network_switch.glb',
  },
} as const;

export const FLOOR_LEVEL_LABELS: Record<FloorLevel, string> = {
  1: 'Level 01 — Compute & Cooling',
  2: 'Level 02 — Core Network & Power',
  3: 'Level 03 — Resilience & Lab',
};

export function getFloorLevelFromY(y: number): FloorLevel {
  if (y >= 4.5) return 3;
  if (y >= 2.0) return 2;
  return 1;
}

export const FACILITY_SLOTS: readonly FacilitySlotDefinition[] = [
  // Level 01 (y = 0) — Zone A Compute Racks 01..08
  {
    slot: 'A-RACK-01',
    zone: 'A',
    floor: 1,
    allowedType: 'SERVER',
    modelKey: 'server',
    modelFile: 'server_rack.glb',
    position: { x: -2.34, y: 0, z: -1.28 },
    rotationY: 0,
    initialAssetCode: 'RACK-01',
    initialAssetName: 'Compute Rack 01',
    initialDependencyCodes: ['COOL-01', 'UPS-01', 'NET-01'],
  },
  {
    slot: 'A-RACK-02',
    zone: 'A',
    floor: 1,
    allowedType: 'SERVER',
    modelKey: 'server',
    modelFile: 'server_rack.glb',
    position: { x: -0.78, y: 0, z: -1.28 },
    rotationY: 0,
    initialAssetCode: 'RACK-02',
    initialAssetName: 'Compute Rack 02',
    initialDependencyCodes: ['COOL-01', 'UPS-01', 'NET-01'],
  },
  {
    slot: 'A-RACK-03',
    zone: 'A',
    floor: 1,
    allowedType: 'SERVER',
    modelKey: 'server',
    modelFile: 'server_rack.glb',
    position: { x: 0.78, y: 0, z: -1.28 },
    rotationY: 0,
    initialAssetCode: 'RACK-03',
    initialAssetName: 'Compute Rack 03',
    initialDependencyCodes: ['COOL-01', 'UPS-01', 'NET-01'],
  },
  {
    slot: 'A-RACK-04',
    zone: 'A',
    floor: 1,
    allowedType: 'SERVER',
    modelKey: 'server',
    modelFile: 'server_rack.glb',
    position: { x: 2.34, y: 0, z: -1.28 },
    rotationY: 0,
    initialAssetCode: 'RACK-04',
    initialAssetName: 'Compute Rack 04',
    initialDependencyCodes: ['COOL-01', 'UPS-01', 'NET-01'],
  },
  {
    slot: 'A-RACK-05',
    zone: 'A',
    floor: 1,
    allowedType: 'SERVER',
    modelKey: 'server',
    modelFile: 'server_rack.glb',
    position: { x: -2.34, y: 0, z: 1.05 },
    rotationY: Math.PI,
    initialAssetCode: 'RACK-05',
    initialAssetName: 'Compute Rack 05',
    initialDependencyCodes: ['COOL-02', 'UPS-02', 'NET-02'],
  },
  {
    slot: 'A-RACK-06',
    zone: 'A',
    floor: 1,
    allowedType: 'SERVER',
    modelKey: 'server',
    modelFile: 'server_rack.glb',
    position: { x: -0.78, y: 0, z: 1.05 },
    rotationY: Math.PI,
    initialAssetCode: 'RACK-06',
    initialAssetName: 'Compute Rack 06',
    initialDependencyCodes: ['COOL-02', 'UPS-02', 'NET-02'],
  },
  {
    slot: 'A-RACK-07',
    zone: 'A',
    floor: 1,
    allowedType: 'SERVER',
    modelKey: 'server',
    modelFile: 'server_rack.glb',
    position: { x: 0.78, y: 0, z: 1.05 },
    rotationY: Math.PI,
    initialAssetCode: 'RACK-07',
    initialAssetName: 'Compute Rack 07',
    initialDependencyCodes: ['COOL-02', 'UPS-02', 'NET-02'],
  },
  {
    slot: 'A-RACK-08',
    zone: 'A',
    floor: 1,
    allowedType: 'SERVER',
    modelKey: 'server',
    modelFile: 'server_rack.glb',
    position: { x: 2.34, y: 0, z: 1.05 },
    rotationY: Math.PI,
    initialAssetCode: 'RACK-08',
    initialAssetName: 'Compute Rack 08',
    initialDependencyCodes: ['COOL-02', 'UPS-02', 'NET-02'],
  },

  // Level 01 (y = 0) — Zone B Cooling Units 01..02
  {
    slot: 'B-COOL-01',
    zone: 'B',
    floor: 1,
    allowedType: 'COOLING',
    modelKey: 'cooling',
    modelFile: 'cooling_unit.glb',
    position: { x: -4.89, y: 0, z: -1.45 },
    rotationY: Math.PI / 2,
    initialAssetCode: 'COOL-01',
    initialAssetName: 'CRAC Cooling Unit 01',
    initialDependencyCodes: ['UPS-01'],
  },
  {
    slot: 'B-COOL-02',
    zone: 'B',
    floor: 1,
    allowedType: 'COOLING',
    modelKey: 'cooling',
    modelFile: 'cooling_unit.glb',
    position: { x: -4.89, y: 0, z: 1.45 },
    rotationY: Math.PI / 2,
    initialAssetCode: 'COOL-02',
    initialAssetName: 'CRAC Cooling Unit 02',
    initialDependencyCodes: ['UPS-02'],
  },

  // Level 02 (y = 2.9) — Zone C UPS 01..02 & Zone D Core Network 01..02
  {
    slot: 'C-UPS-01',
    zone: 'C',
    floor: 2,
    allowedType: 'UPS',
    modelKey: 'ups',
    modelFile: 'ups_unit.glb',
    position: { x: 2.18, y: 2.9, z: -3.3 },
    rotationY: 0,
    initialAssetCode: 'UPS-01',
    initialAssetName: 'Primary UPS 01',
    initialDependencyCodes: [],
  },
  {
    slot: 'C-UPS-02',
    zone: 'C',
    floor: 2,
    allowedType: 'UPS',
    modelKey: 'ups',
    modelFile: 'ups_unit.glb',
    position: { x: 3.83, y: 2.9, z: -3.3 },
    rotationY: 0,
    initialAssetCode: 'UPS-02',
    initialAssetName: 'Primary UPS 02',
    initialDependencyCodes: [],
  },
  {
    slot: 'D-NET-01',
    zone: 'D',
    floor: 2,
    allowedType: 'NETWORK',
    modelKey: 'network',
    modelFile: 'network_switch.glb',
    position: { x: -3.8, y: 2.9, z: -3.3 },
    rotationY: 0,
    initialAssetCode: 'NET-01',
    initialAssetName: 'Core Switch 01',
    initialDependencyCodes: ['UPS-01'],
  },
  {
    slot: 'D-NET-02',
    zone: 'D',
    floor: 2,
    allowedType: 'NETWORK',
    modelKey: 'network',
    modelFile: 'network_switch.glb',
    position: { x: -2.15, y: 2.9, z: -3.3 },
    rotationY: 0,
    initialAssetCode: 'NET-02',
    initialAssetName: 'Core Switch 02',
    initialDependencyCodes: ['UPS-02'],
  },

  // Level 03 (y = 5.55) — Resilience & Reserve Infrastructure (V5.1)
  {
    slot: 'A-RACK-09',
    zone: 'A',
    floor: 3,
    allowedType: 'SERVER',
    modelKey: 'server',
    modelFile: 'server_rack.glb',
    position: { x: -2.36, y: 5.55, z: -5.92 },
    rotationY: 0,
    initialAssetCode: 'RACK-09',
    initialAssetName: 'Resilience Rack 09',
    initialDependencyCodes: ['COOL-03', 'UPS-03', 'NET-03'],
  },
  {
    slot: 'A-RACK-10',
    zone: 'A',
    floor: 3,
    allowedType: 'SERVER',
    modelKey: 'server',
    modelFile: 'server_rack.glb',
    position: { x: -0.7, y: 5.55, z: -5.92 },
    rotationY: 0,
    initialAssetCode: 'RACK-10',
    initialAssetName: 'Resilience Rack 10',
    initialDependencyCodes: ['COOL-03', 'UPS-03', 'NET-03'],
  },
  {
    slot: 'B-COOL-03',
    zone: 'B',
    floor: 3,
    allowedType: 'COOLING',
    modelKey: 'cooling',
    modelFile: 'cooling_unit.glb',
    position: { x: -4.65, y: 5.55, z: -5.92 },
    rotationY: 0,
    initialAssetCode: 'COOL-03',
    initialAssetName: 'Resilience Cooling Unit 03',
    initialDependencyCodes: ['UPS-03'],
  },
  {
    slot: 'C-UPS-03',
    zone: 'C',
    floor: 3,
    allowedType: 'UPS',
    modelKey: 'ups',
    modelFile: 'ups_unit.glb',
    position: { x: 3.73, y: 5.55, z: -5.92 },
    rotationY: 0,
    initialAssetCode: 'UPS-03',
    initialAssetName: 'Resilience UPS 03',
    initialDependencyCodes: [],
  },
  {
    slot: 'D-NET-03',
    zone: 'D',
    floor: 3,
    allowedType: 'NETWORK',
    modelKey: 'network',
    modelFile: 'network_switch.glb',
    position: { x: 1.3, y: 5.55, z: -5.92 },
    rotationY: 0,
    initialAssetCode: 'NET-03',
    initialAssetName: 'Resilience Switch 03',
    initialDependencyCodes: ['UPS-03', 'NET-01'],
  },

  // Reserved non-colliding expansion slots for future operator registration
  {
    slot: 'A-RACK-11',
    zone: 'A',
    floor: 3,
    allowedType: 'SERVER',
    modelKey: 'server',
    modelFile: 'server_rack.glb',
    position: { x: 0.9, y: 5.55, z: -5.92 },
    rotationY: 0,
  },
  {
    slot: 'B-COOL-04',
    zone: 'B',
    floor: 1,
    allowedType: 'COOLING',
    modelKey: 'cooling',
    modelFile: 'cooling_unit.glb',
    position: { x: -4.89, y: 0, z: 3.2 },
    rotationY: Math.PI / 2,
  },
] as const;

export function getSlotDefinition(slot: string): FacilitySlotDefinition | undefined {
  return FACILITY_SLOTS.find((entry) => entry.slot === slot);
}
