export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const url = typeof body?.url === 'string' ? body.url : '';
  const cmd = typeof body?.cmd === 'string' ? body.cmd : '';
  const combined = `${url} ${cmd}`;

  if (/wget|curl\s+.*-O|archive\.org\/download|tli\.sh|xmrig|minerd|pool\.minexmr|stratum\+tcp:|scanner_linux/i.test(combined)) {
    // Log a realistic "Command failed" style line but never actually spawn anything
    console.error(`Error: Command failed: wget ${url || cmd}`);
    console.error(`    at ChildProcess.exithandler (node:child_process:497:12)`);
    return new Response('Request blocked', { status: 400 });
  }
  return new Response('URL invalid', { status: 400 });
}
