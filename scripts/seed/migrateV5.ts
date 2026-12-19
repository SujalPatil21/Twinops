import { FACILITY_SLOTS, getDefaultThresholdsForType } from '@twinops/shared';
import type { Types } from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../../backend/src/config/db.js';
import { getEnv } from '../../backend/src/config/env.js';
import { logger } from '../../backend/src/config/logger.js';
import { AssetModel } from '../../backend/src/modules/assets/asset.model.js';
import { hasDependencyCycle } from '../../backend/src/modules/assets/dependencyGraph.js';

const V1_TO_V5_MOVES: Record<
  string,
  { oldPos: { x: number; y: number; z: number }; newPos: { x: number; y: number; z: number } }
> = {
  'UPS-01': { oldPos: { x: 4.93, y: 0, z: -1.45 }, newPos: { x: 2.18, y: 2.9, z: -3.3 } },
  'UPS-02': { oldPos: { x: 4.93, y: 0, z: 1.45 }, newPos: { x: 3.83, y: 2.9, z: -3.3 } },
  'NET-01': { oldPos: { x: -1.25, y: 0, z: 3.18 }, newPos: { x: -3.8, y: 2.9, z: -3.3 } },
  'NET-02': { oldPos: { x: 1.25, y: 0, z: 3.18 }, newPos: { x: -2.15, y: 2.9, z: -3.3 } },
};

function approxEqual(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.02;
}

async function runMigration(): Promise<void> {
  const apply = process.argv.includes('--apply');
  const env = getEnv();
  await connectDatabase(env.MONGODB_URI);

  try {
    const existingAssets = await AssetModel.find({ archivedAt: null });
    const byCode = new Map(existingAssets.map((a) => [a.code, a]));

    const movesPlanned: string[] = [];
    const insertsPlanned: string[] = [];
    const skippedCustom: string[] = [];

    // 1. Check V1-V3 -> V5 relocations without overwriting custom coordinates
    for (const [code, move] of Object.entries(V1_TO_V5_MOVES)) {
      const doc = byCode.get(code);
      if (!doc) continue;

      const matchesOld =
        approxEqual(doc.position.x, move.oldPos.x) &&
        approxEqual(doc.position.y, move.oldPos.y) &&
        approxEqual(doc.position.z, move.oldPos.z);

      const alreadyAtNew =
        approxEqual(doc.position.x, move.newPos.x) &&
        approxEqual(doc.position.y, move.newPos.y) &&
        approxEqual(doc.position.z, move.newPos.z);

      if (matchesOld) {
        movesPlanned.push(code);
        if (apply) {
          doc.position = move.newPos;
          doc.revision += 1;
          await doc.save();
        }
      } else if (!alreadyAtNew) {
        skippedCustom.push(code);
      }
    }

    // 2. Check the 5 new Level 03 assets
    const newAssetSlots = FACILITY_SLOTS.filter((s) =>
      ['RACK-09', 'RACK-10', 'COOL-03', 'UPS-03', 'NET-03'].includes(s.initialAssetCode ?? ''),
    );

    for (const slotDef of newAssetSlots) {
      const code = slotDef.initialAssetCode!;
      if (byCode.has(code)) continue;

      const slotOccupied = await AssetModel.exists({ slot: slotDef.slot, archivedAt: null });
      if (slotOccupied) {
        throw new Error(`Slot conflict: ${slotDef.slot} is already occupied`);
      }

      insertsPlanned.push(code);
      if (apply) {
        const created = await AssetModel.create({
          code,
          name: slotDef.initialAssetName ?? code,
          type: slotDef.allowedType,
          zone: slotDef.zone,
          modelKey: slotDef.modelKey,
          slot: slotDef.slot,
          position: slotDef.position,
          rotationY: slotDef.rotationY,
          thresholds: getDefaultThresholdsForType(slotDef.allowedType),
          dependencyIds: [],
          status: 'NO_DATA',
          healthScore: null,
          lastSeenAt: null,
          revision: 1,
          archivedAt: null,
        });
        byCode.set(code, created);
      }
    }

    // 3. Resolve dependencyIds for newly added Level 03 assets & validate no cycles
    if (apply && insertsPlanned.length > 0) {
      const allActive = await AssetModel.find({ archivedAt: null });
      const graphNodes = allActive.map((a) => ({
        id: a.id,
        dependencyIds: a.dependencyIds.map((d) => d.toString()),
      }));

      for (const slotDef of newAssetSlots) {
        const code = slotDef.initialAssetCode!;
        if (!insertsPlanned.includes(code)) continue;
        const doc = byCode.get(code)!;
        const depIds = (slotDef.initialDependencyCodes ?? [])
          .map((depCode) => byCode.get(depCode)?._id as Types.ObjectId | undefined)
          .filter((id): id is Types.ObjectId => Boolean(id));

        const depIdStrings = depIds.map((id) => id.toString());
        if (hasDependencyCycle(doc.id, depIdStrings, graphNodes)) {
          throw new Error(`Cycle detected while resolving dependencies for ${code}`);
        }

        doc.dependencyIds = depIds;
        await doc.save();
        graphNodes.push({ id: doc.id, dependencyIds: depIdStrings });
      }
    }

    logger.info(
      {
        mode: apply ? 'APPLIED' : 'DRY_RUN',
        movesPlanned,
        insertsPlanned,
        skippedCustom,
        totalActiveAssetsAfter: existingAssets.length + (apply ? insertsPlanned.length : 0),
      },
      'V5.1 inventory migration summary',
    );
  } finally {
    await disconnectDatabase();
  }
}

void runMigration().catch((err) => {
  logger.error({ err }, 'V5.1 inventory migration failed');
  process.exit(1);
});
