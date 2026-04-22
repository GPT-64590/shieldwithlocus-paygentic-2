import { z } from 'zod';

/**
 * Zod schema factory for environment variables. Each app calls `parseEnv`
 * with the schema describing the env it needs. Fails fast on missing vars.
 */
export function parseEnv<T extends z.ZodRawShape>(shape: T): z.infer<z.ZodObject<T>> {
  const schema = z.object(shape);
  // Escape hatch for build-time execution (e.g. `next build` collecting page
  // data) where real env vars aren't available. Runtime boots still validate.
  if (process.env.SKIP_ENV_VALIDATION === '1') {
    return {} as z.infer<z.ZodObject<T>>;
  }
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment variables:\n${issues}`);
  }
  return parsed.data;
}

export const envString = z.string().min(1);
export const envUrl = z.string().url();
export const envInt = z.coerce.number().int();
export const envHex64 = z.string().regex(/^[0-9a-f]{64}$/i, 'must be 64-character hex string');
