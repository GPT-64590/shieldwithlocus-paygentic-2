import type { LocusEndpoints } from '@shield/locus-client';
import { writeAudit } from './audit.js';

export async function captureForensics(args: {
  endpoints: LocusEndpoints;
  incidentId: string;
  serviceId: string;
  locusServiceId: string;
  ioc: string;
}): Promise<void> {
  try {
    const breadth = await args.endpoints.searchLogs(args.locusServiceId, args.ioc, { since: '24h', limit: 100 });
    await writeAudit({
      incidentId: args.incidentId,
      serviceId: args.serviceId,
      actionKind: 'breadth_search',
      actorKind: 'agent',
      payload: { ioc: args.ioc, since: '24h' },
      response: { matchCount: breadth.matchCount, truncated: breadth.truncated },
      statusCode: 200,
    });
  } catch (err) {
    await writeAudit({
      incidentId: args.incidentId,
      serviceId: args.serviceId,
      actionKind: 'breadth_search',
      actorKind: 'agent',
      errorMessage: (err as Error).message,
    });
  }
}
