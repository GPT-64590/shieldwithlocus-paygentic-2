// Labeled-fake OpenAI key for the secret_exposure demo path.
// Must have Shannon entropy >= 4.0 so the secret_openai contextCheck fires
// (shared/detection/patterns.ts filters low-entropy strings to avoid flagging
// obvious test placeholders as real credentials). Plain `sk-FAKEFAKEFAKE…`
// was correctly ignored (entropy ~3.2) — this value has entropy ~5.1 and
// still reads clearly as a demo thanks to the demo/pROJ prefix cue.
//
// Hardcoded intentionally — a prior FAKE_API_KEY env override on the Locus
// service drifted to a stale low-entropy value and silently broke detection.
// Treating this as code, not config, prevents the stale-env drift.
const FAKE_KEY = 'sk-demoFAKEpROJQx9mT4wY7cK2vN8bJ3hL5rZaFg';

export async function GET() {
  // This endpoint intentionally "accidentally" prints what looks like an API key.
  // The value is a labeled-fake; demos the EXPOSURE detection path end-to-end.
  console.log(`using api key: ${FAKE_KEY}`);
  return Response.json({ status: 'debug info printed' });
}
