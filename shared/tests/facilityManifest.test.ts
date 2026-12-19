import { describe, expect, it } from 'vitest';
import {
  ASSET_METRIC_SPECS,
  FACILITY_SLOTS,
  getDefaultThresholdsForType,
  getFloorLevelFromY,
  getSlotDefinition,
} from '../src/index.js';

describe('facilityManifest & metrics (V5.1)', () => {
  it('defines 19 initial asset slots with unique slot IDs, codes, and 37 dependency edges', () => {
    const initialSlots = FACILITY_SLOTS.filter((s) => Boolean(s.initialAssetCode));
    expect(initialSlots).toHaveLength(19);

    const uniqueSlots = new Set(FACILITY_SLOTS.map((s) => s.slot));
    expect(uniqueSlots.size).toBe(FACILITY_SLOTS.length);

    const uniqueCodes = new Set(initialSlots.map((s) => s.initialAssetCode));
    expect(uniqueCodes.size).toBe(19);

    const edgeCount = initialSlots.reduce(
      (sum, s) => sum + (s.initialDependencyCodes?.length ?? 0),
      0,
    );
    expect(edgeCount).toBe(37);
  });

  it('includes non-colliding reserved expansion slots and accurate floor levels', () => {
    const reserved = FACILITY_SLOTS.filter((s) => !s.initialAssetCode);
    expect(reserved.length).toBeGreaterThanOrEqual(2);
    expect(getSlotDefinition('A-RACK-11')?.floor).toBe(3);
    expect(getSlotDefinition('NET-03') ?? getSlotDefinition('D-NET-03')?.position.y).toBe(5.55);
    expect(getFloorLevelFromY(0)).toBe(1);
    expect(getFloorLevelFromY(2.9)).toBe(2);
    expect(getFloorLevelFromY(5.55)).toBe(3);
  });

  it('provides ordered warning and critical thresholds for every asset type', () => {
    for (const [assetType, spec] of Object.entries(ASSET_METRIC_SPECS)) {
      const defaults = getDefaultThresholdsForType(assetType as keyof typeof ASSET_METRIC_SPECS);
      for (const [metric, threshold] of Object.entries(defaults)) {
        expect(spec.metrics[metric]).toBeDefined();
        if (threshold.direction === 'HIGH_IS_BAD') {
          expect(threshold.warning).toBeLessThan(threshold.critical);
        } else {
          expect(threshold.warning).toBeGreaterThan(threshold.critical);
        }
      }
    }
  });
});
