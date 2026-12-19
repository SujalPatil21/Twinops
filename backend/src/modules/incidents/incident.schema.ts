import { z } from 'zod';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const incidentIdParamSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid incident ID'),
});

export const listIncidentsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  status: z.enum(['DETECTED', 'ACKNOWLEDGED', 'INVESTIGATING', 'RESOLVED']).optional(),
  severity: z.enum(['WARNING', 'CRITICAL']).optional(),
  assetId: z.string().regex(objectIdRegex, 'Invalid asset ID').optional(),
  isOpen: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
});

export const updateIncidentSchema = z.object({
  status: z.enum(['ACKNOWLEDGED', 'INVESTIGATING', 'RESOLVED']),
  resolutionNote: z.string().trim().max(500).optional(),
});
