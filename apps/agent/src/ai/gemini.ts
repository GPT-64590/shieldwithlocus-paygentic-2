import { google } from '@ai-sdk/google';
import { streamObject } from 'ai';
import { IncidentReportSchema, type IncidentReport } from './schema.js';
import { buildSystemPrompt } from './prompt.js';
import { trimBundle, isRetryable } from './failure.js';

export interface IncidentBundle {
  incident: {
    id: string;
    severity: string;
    service: { name: string; id: string; framework_hint?: string };
    window: { start: string; end: string };
    matched_iocs: Array<{ id: string; count: number; category: string }>;
    evidence_lines: Array<{ ts: string; match?: string; line: string }>;
    actions_taken: Array<{ kind: string; status: string; at: string }>;
  };
}

export type ReportStatus = 'ready' | 'failed';

export interface ReportResult {
  status: ReportStatus;
  report: IncidentReport | null;
  errorMessage?: string;
}

/** Progressively-filled view of the final IncidentReport — what the AI SDK
 * emits on each partial step. Every field is optional (and may itself be
 * partially filled) as the model streams tokens. */
export type PartialIncidentReport = Partial<{
  classification: Partial<IncidentReport['classification']>;
  timeline: Array<Partial<IncidentReport['timeline'][number]>>;
  remediation: Partial<IncidentReport['remediation']>;
  suggested_ioc: Partial<NonNullable<IncidentReport['suggested_ioc']>> | null;
  executive_summary: string;
}>;

export async function generateIncidentReport(args: {
  apiKey: string;
  bundle: IncidentBundle;
  /** Optional override for testing. */
  modelId?: string;
  /** Called for every partial snapshot while the model streams. Lets callers
   * forward the growing report to a live UI (e.g. the dashboard's Analyst
   * panel). Fire-and-forget; errors inside the callback are swallowed so the
   * stream is never interrupted. */
  onPartial?: (partial: PartialIncidentReport) => void;
}): Promise<ReportResult> {
  process.env.GOOGLE_GENERATIVE_AI_API_KEY = args.apiKey;
  const modelId = args.modelId ?? 'gemini-3.1-flash-lite-preview';

  const model = google(modelId, {
    safetySettings: [
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_HARASSMENT',        threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_HATE_SPEECH',       threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
    ],
  });
  const system = buildSystemPrompt();

  const attempt = async (bundle: IncidentBundle): Promise<IncidentReport> => {
    const stream = streamObject({
      model,
      schema: IncidentReportSchema,
      system,
      prompt: JSON.stringify(bundle),
      temperature: 0.2,
    });

    // Forward each partial snapshot to the caller's UI hook.
    if (args.onPartial) {
      for await (const partial of stream.partialObjectStream) {
        try {
          args.onPartial(partial as PartialIncidentReport);
        } catch {
          // never break the stream on a UI-side hiccup
        }
      }
    } else {
      // Still consume so the stream completes and .object resolves.
      for await (const _ of stream.partialObjectStream) {
        void _;
      }
    }

    return (await stream.object) as IncidentReport;
  };

  try {
    const report = await attempt(args.bundle);
    return { status: 'ready', report };
  } catch (err) {
    if (!isRetryable(err)) {
      return { status: 'failed', report: null, errorMessage: (err as Error).message };
    }
    try {
      const trimmed = trimBundle(args.bundle, 20);
      const report = await attempt(trimmed);
      return { status: 'ready', report };
    } catch (err2) {
      return { status: 'failed', report: null, errorMessage: (err2 as Error).message };
    }
  }
}
