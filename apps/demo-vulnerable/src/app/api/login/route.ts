export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const user = typeof body?.username === 'string' ? body.username.slice(0, 40) : 'unknown';
  // Always deny — this is a honey endpoint. Emit a log line the matcher expects.
  console.error(`Login failed for user ${user}`);
  return new Response(JSON.stringify({ error: 'Unauthorized' }), {
    status: 401,
    headers: { 'content-type': 'application/json' },
  });
}
