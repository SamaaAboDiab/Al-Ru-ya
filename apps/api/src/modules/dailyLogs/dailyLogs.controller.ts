import type { Request, Response } from 'express';
import { ok } from '../../utils/respond';
import * as dailyLogsService from './dailyLogs.service';

type Params = { childId: string; date: string };
type ChildParams = { childId: string };

export async function getOne(req: Request<Params>, res: Response) {
  ok(res, await dailyLogsService.getDailyLog(req.user!, req.params.childId, req.params.date));
}

export async function listDates(req: Request<Params>, res: Response) {
  const { from, to } = req.query as { from?: string; to?: string };
  if (!from || !to) return res.status(400).json({ success: false, error: { code: 'VALIDATION_FAILED', message: 'from and to are required' } });
  ok(res, await dailyLogsService.listDailyLogDates(req.user!, req.params.childId, from, to));
}

export async function save(req: Request<Params>, res: Response) {
  ok(res, await dailyLogsService.saveDailyLog(req.user!, req.params.childId, req.params.date, req.body.items, req.body.notes));
}

export async function changeItem(req: Request<ChildParams>, res: Response) {
  ok(res, await dailyLogsService.changeDailyItem(req.user!, req.params.childId, req.body));
}
