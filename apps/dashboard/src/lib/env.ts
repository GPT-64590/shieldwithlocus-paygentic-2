import { parseEnv, envString, envUrl, envHex64 } from '@shield/shared';

export const env = parseEnv({
  DATABASE_URL: envUrl,
  ENCRYPTION_KEY: envHex64,
  NEXTAUTH_SECRET: envString,
  NEXTAUTH_URL: envUrl.optional(),
  AGENT_INTERNAL_URL: envUrl.default('http://localhost:4000'),
  LOCUS_API_BASE: envUrl.default('https://beta-api.buildwithlocus.com/v1'),
});
