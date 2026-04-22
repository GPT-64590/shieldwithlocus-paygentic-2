import { parseEnv, envString, envUrl, envHex64, envInt } from '@shield/shared';
import { z } from 'zod';

export const env = parseEnv({
  DATABASE_URL: envUrl,
  ENCRYPTION_KEY: envHex64,
  LOCUS_API_BASE: envUrl.default('https://beta-api.buildwithlocus.com/v1'),
  GOOGLE_GENERATIVE_AI_API_KEY: envString,
  AGENT_PORT: envInt.default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  // Optional — when set, the agent seeds a workspace for the public demo account
  // on boot and subscribes to the operator's services. Without it, the demo
  // account sees no log streams because it has no connected Locus workspace.
  SHIELD_DEMO_CLAW_KEY: envString.optional(),
  // Optional — comma-separated Locus service IDs to monitor under the demo
  // workspace. Required for the demo experience (Locus has no workspace-wide
  // list endpoint, so we have to enumerate explicitly).
  SHIELD_DEMO_SERVICE_IDS: envString.optional(),
});
