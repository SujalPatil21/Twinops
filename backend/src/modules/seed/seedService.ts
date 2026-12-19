import bcrypt from 'bcrypt';
import type { Types } from 'mongoose';
import { FACILITY_SLOTS, getDefaultThresholdsForType } from '@twinops/shared';
import { AssetModel } from '../assets/asset.model.js';
import { UserModel } from '../auth/user.model.js';
import { SettingsModel } from '../settings/settings.model.js';

export interface SeedResult {
  operatorEmail: string;
  assetsSeeded: number;
}

export async function seedDatabase(options?: {
  demoEmail?: string;
  demoPassword?: string;
}): Promise<SeedResult> {
  const demoEmail = (
    options?.demoEmail ??
    process.env.DEMO_OPERATOR_EMAIL ??
    'operator@twinops.local'
  )
    .trim()
    .toLowerCase();
  const demoPassword =
    options?.demoPassword ?? process.env.DEMO_OPERATOR_PASSWORD ?? 'ChangeMeLocalDemo!2026';

  const passwordHash = await bcrypt.hash(demoPassword, 10);
  await UserModel.findOneAndUpdate(
    { email: demoEmail },
    {
      $setOnInsert: {
        email: demoEmail,
        role: 'OPERATOR',
      },
      $set: {
        passwordHash,
      },
    },
    { upsert: true, new: true },
  );

  await SettingsModel.findOneAndUpdate(
    { key: 'singleton' },
    {
      $setOnInsert: {
        key: 'singleton',
        simulationIntervalMs: 5000,
      },
    },
    { upsert: true, new: true },
  );

  const initialSlots = FACILITY_SLOTS.filter((slot) => Boolean(slot.initialAssetCode));
  const codeToId = new Map<string, Types.ObjectId>();

  // Pass 1: upsert all 14 assets by stable code
  for (const slotDef of initialSlots) {
    const code = slotDef.initialAssetCode!;
    const asset = await AssetModel.findOneAndUpdate(
      { code },
      {
        $setOnInsert: {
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
        },
      },
      { upsert: true, new: true },
    );
    codeToId.set(code, asset._id as Types.ObjectId);
  }

  // Pass 2: resolve initialDependencyCodes to ObjectIds
  for (const slotDef of initialSlots) {
    const code = slotDef.initialAssetCode!;
    const dependencyIds = (slotDef.initialDependencyCodes ?? [])
      .map((depCode) => codeToId.get(depCode))
      .filter((id): id is Types.ObjectId => Boolean(id));

    await AssetModel.updateOne(
      { code, dependencyIds: { $size: 0 } },
      { $set: { dependencyIds } },
    );
  }

  return {
    operatorEmail: demoEmail,
    assetsSeeded: initialSlots.length,
  };
}
