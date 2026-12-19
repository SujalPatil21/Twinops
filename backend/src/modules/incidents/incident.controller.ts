import type { Response } from 'express';
import type { ApiSuccessResponse, IncidentDTO } from '@twinops/shared';
import type { AuthenticatedRequest } from '../../middleware/auth.middleware.js';
import { emitIncidentUpdated } from '../../sockets/socketGateway.js';
import {
  incidentIdParamSchema,
  listIncidentsQuerySchema,
  updateIncidentSchema,
} from './incident.schema.js';
import {
  getIncidentById,
  listIncidents,
  transitionIncidentStatus,
} from './incident.service.js';

export async function listIncidentsController(
  req: AuthenticatedRequest,
  res: Response<ApiSuccessResponse<IncidentDTO[]>>,
): Promise<void> {
  const query = listIncidentsQuerySchema.parse(req.query);
  const result = await listIncidents(query);

  res.status(200).json({
    success: true,
    data: result.items,
    meta: result.meta,
  });
}

export async function getIncidentController(
  req: AuthenticatedRequest,
  res: Response<
    ApiSuccessResponse<{ incident: IncidentDTO; currentImpactedAssetIds: string[] }>
  >,
): Promise<void> {
  const { id } = incidentIdParamSchema.parse(req.params);
  const result = await getIncidentById(id);

  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function updateIncidentController(
  req: AuthenticatedRequest,
  res: Response<ApiSuccessResponse<IncidentDTO>>,
): Promise<void> {
  const { id } = incidentIdParamSchema.parse(req.params);
  const input = updateIncidentSchema.parse(req.body);
  const updated = await transitionIncidentStatus(
    id,
    input.status,
    input.resolutionNote,
    req.operator!,
  );

  emitIncidentUpdated({
    incidentId: updated.id,
    assetId: updated.assetId,
    status: updated.status,
    severity: updated.severity,
    peakSeverity: updated.peakSeverity,
    recoveryEligible: updated.recoveryEligible,
    lastSeenAt: updated.lastSeenAt,
    revision: updated.revision,
  });

  res.status(200).json({
    success: true,
    data: updated,
  });
}
