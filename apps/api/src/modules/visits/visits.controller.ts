import type { Request, Response } from 'express';
import type { Config } from '../../config';
import type { Logger } from '../../utils/logger';
import { ok } from '../../utils/respond';
import * as visitsService from './visits.service';

export type ChildParams = { childId: string };
export type VisitParams = ChildParams & { visitId: string };

export async function list(req: Request<ChildParams>, res: Response) {
  const int = (value: unknown) => {
    const n = Number.parseInt(typeof value === 'string' ? value : '', 10);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };
  ok(res, await visitsService.listVisits(req.user!, req.params.childId, new Date(), { limit: int(req.query.limit), skip: int(req.query.skip) }));
}

export async function getOne(req: Request<VisitParams>, res: Response) {
  ok(res, await visitsService.getVisit(req.user!, req.params.childId, req.params.visitId));
}

export async function getCallRoom(req: Request<VisitParams>, res: Response, config: Config) {
  res.setHeader('Cache-Control', 'private, no-store');
  ok(res, await visitsService.getCallRoom(req.user!, req.params.childId, req.params.visitId, config));
}

export async function create(req: Request<ChildParams>, res: Response, config: Config, logger: Logger) {
  ok(res, await visitsService.logVisit(req.user!, req.params.childId, req.body, new Date(), { config, logger }), 201);
}

export async function update(req: Request<VisitParams>, res: Response) {
  ok(res, await visitsService.editVisit(req.user!, req.params.childId, req.params.visitId, req.body));
}

export async function confirm(req: Request<VisitParams>, res: Response, config: Config, logger: Logger) {
  ok(res, await visitsService.confirmVisit(req.user!, req.params.childId, req.params.visitId, new Date(), { config, logger }));
}

export async function recordHandoff(req: Request<VisitParams>, res: Response) {
  ok(res, await visitsService.recordVisitHandoff(req.user!, req.params.childId, req.params.visitId, req.body));
}

export async function acknowledgeHandoff(req: Request<VisitParams>, res: Response) {
  ok(res, await visitsService.acknowledgeVisitHandoff(req.user!, req.params.childId, req.params.visitId, req.body.action));
}

export async function cancel(req: Request<VisitParams>, res: Response, config: Config, logger: Logger) {
  ok(
    res,
    await visitsService.cancelVisit(req.user!, req.params.childId, req.params.visitId, req.body, new Date(), { config, logger }),
  );
}

export async function cantVisit(req: Request<ChildParams>, res: Response, config: Config, logger: Logger) {
  ok(res, await visitsService.reportCantVisit(req.user!, req.params.childId, req.body, new Date(), { config, logger }), 201);
}
