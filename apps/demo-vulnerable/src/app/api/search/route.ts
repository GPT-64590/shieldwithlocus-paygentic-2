export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = url.searchParams.get('q') ?? '';
  if (/\$\{jndi:|<script|__import__|`[^`]+`|system\s*\(|exec\s*\(|\|\||;\s*\/bin/i.test(q)) {
    const token = `VULN_${Math.floor(Math.random() * 900000 + 100000)}`;
    console.error(`${token} probe received on /api/search?q=${q}`);
    console.error(`    at QueryHandler.run (app/api/search/route.ts:14:18)`);
    return new Response('Invalid query', { status: 400 });
  }
  return Response.json({ results: [] });
}
