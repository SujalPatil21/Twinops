import { z } from 'zod';
import { ASSET_METRIC_SPECS } from '@twinops/shared';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const thresholdSchema = z
  .object({
    direction: z.enum(['HIGH_IS_BAD', 'LOW_IS_BAD']),
    warning: z.number().finite(),
    critical: z.number().finite(),
    unit: z.string().min(1).max(16),
  })
  .refine(
    (t) => (t.direction === 'HIGH_IS_BAD' ? t.warning < t.critical : t.warning > t.critical),
    {
      message:
        'Thresholds must be ordered: warning < critical for HIGH_IS_BAD, warning > critical for LOW_IS_BAD',
    },
  );

export const listAssetsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(80).optional(),
  type: z.enum(['SERVER', 'COOLING', 'UPS', 'NETWORK']).optional(),
  zone: z.enum(['A', 'B', 'C', 'D']).optional(),
  status: z.enum(['NORMAL', 'WARNING', 'CRITICAL', 'OFFLINE', 'PAUSED', 'NO_DATA']).optional(),
  includeArchived: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

export const createAssetSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{3,20}$/, 'Asset code must be 3-20 uppercase alphanumeric/hyphen chars'),
    name: z.string().trim().min(2).max(80),
    type: z.enum(['SERVER', 'COOLING', 'UPS', 'NETWORK']),
    zone: z.enum(['A', 'B', 'C', 'D']),
    slot: z.string().trim().min(2).max(32),
    thresholds: z.record(z.string(), thresholdSchema).optional(),
    dependencyIds: z.array(z.string().regex(objectIdRegex, 'Invalid dependency ID')).default([]),
  })
  .superRefine((data, ctx) => {
    if (data.thresholds) {
      const allowedMetrics = Object.keys(ASSET_METRIC_SPECS[data.type].metrics);
      for (const key of Object.keys(data.thresholds)) {
        if (!allowedMetrics.includes(key)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['thresholds', key],
            message: `Metric "${key}" is not valid for asset type ${data.type}`,
          });
        }
      }
    }
  });

export const updateAssetSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  slot: z.string().trim().min(2).max(32).optional(),
  thresholds: z.record(z.string(), thresholdSchema).optional(),
  dependencyIds: z.array(z.string().regex(objectIdRegex, 'Invalid dependency ID')).optional(),
});

export const assetIdParamSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid asset ID'),
});
