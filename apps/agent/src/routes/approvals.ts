import { Hono } from 'hono';
import { applyApproval, rejectApproval } from '../response/approvals.js';

export const approvalsRoute = new Hono();

approvalsRoute.post('/api/approvals/:id/approve', async (c) => {
  const id = c.req.param('id');
  const { actedBy } = await c.req.json<{ actedBy: string }>();
  await applyApproval(id, actedBy);
  return c.json({ ok: true });
});

approvalsRoute.post('/api/approvals/:id/reject', async (c) => {
  const id = c.req.param('id');
  const { actedBy } = await c.req.json<{ actedBy: string }>();
  await rejectApproval(id, actedBy);
  return c.json({ ok: true });
});
