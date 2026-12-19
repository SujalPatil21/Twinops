import type { Response } from 'express';
import type { ApiSuccessResponse, AssetDTO, TelemetrySampleDTO } from '@twinops/shared';
import type { AuthenticatedRequest } from '../../middleware/auth.middleware.js';
import {
  assetIdParamSchema,
  createAssetSchema,
  listAssetsQuerySchema,
  updateAssetSchema,
} from './asset.schema.js';
import {
  archiveAsset,
  createAsset,
  getAssetById,
  getAssetImpact,
  getAssetTelemetry,
  listAssets,
  updateAsset,
} from './asset.service.js';

export async function listAssetsController(
  req: AuthenticatedRequest,
  res: Response<ApiSuccessResponse<AssetDTO[]>>,
): Promise<void> {
  const query = listAssetsQuerySchema.parse(req.query);
  const result = await listAssets(query);

  res.status(200).json({
    success: true,
    data: result.items,
    meta: result.meta,
  });
}

export async function getAssetController(
  req: AuthenticatedRequest,
  res: Response<
    ApiSuccessResponse<{ asset: AssetDTO; latestTelemetry: TelemetrySampleDTO | null }>
  >,
): Promise<void> {
  const { id } = assetIdParamSchema.parse(req.params);
  const result = await getAssetById(id);

  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function createAssetController(
  req: AuthenticatedRequest,
  res: Response<ApiSuccessResponse<AssetDTO>>,
): Promise<void> {
  const input = createAssetSchema.parse(req.body);
  const created = await createAsset(input, req.operator!.id);

  res.status(201).json({
    success: true,
    data: created,
  });
}

export async function updateAssetController(
  req: AuthenticatedRequest,
  res: Response<ApiSuccessResponse<AssetDTO>>,
): Promise<void> {
  const { id } = assetIdParamSchema.parse(req.params);
  const input = updateAssetSchema.parse(req.body);
  const updated = await updateAsset(id, input, req.operator!.id);

  res.status(200).json({
    success: true,
    data: updated,
  });
}

export async function deleteAssetController(
  req: AuthenticatedRequest,
  res: Response<ApiSuccessResponse<AssetDTO>>,
): Promise<void> {
  const { id } = assetIdParamSchema.parse(req.params);
  const archived = await archiveAsset(id, req.operator!.id);

  res.status(200).json({
    success: true,
    data: archived,
  });
}

export async function getAssetTelemetryController(
  req: AuthenticatedRequest,
  res: Response<ApiSuccessResponse<TelemetrySampleDTO[]>>,
): Promise<void> {
  const { id } = assetIdParamSchema.parse(req.params);
  const limit = Number(req.query.limit ?? 60);
  const samples = await getAssetTelemetry(id, Number.isFinite(limit) ? limit : 60);

  res.status(200).json({
    success: true,
    data: samples,
  });
}

export async function getAssetImpactController(
  req: AuthenticatedRequest,
  res: Response<
    ApiSuccessResponse<{
      originAssetId: string;
      impacted: Array<{ assetId: string; code: string; name: string; depth: number }>;
    }>
  >,
): Promise<void> {
  const { id } = assetIdParamSchema.parse(req.params);
  const impact = await getAssetImpact(id);

  res.status(200).json({
    success: true,
    data: impact,
  });
}
