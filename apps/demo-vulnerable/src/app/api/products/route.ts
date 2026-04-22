export async function GET(req: Request) {
  const url = new URL(req.url);
  const id = url.searchParams.get('id') ?? '';
  if (/\b(UNION|SELECT|DROP|INSERT|DELETE)\b|'\s*OR|--|;--|;\s*\/\*/i.test(id)) {
    console.error(`QueryFailedError: syntax error at or near "UNION"`);
    console.error(`    at Query.handleError (node_modules/pg/lib/query.js:143:17)`);
    return new Response('Bad request', { status: 400 });
  }
  return Response.json({ products: [] });
}
