import type { IocCategory, Severity } from '@shield/shared';

export interface IocPattern {
  id: string;
  category: IocCategory;
  /** Raw regex string — compiled into a composite per-category matcher. */
  regex: string;
  /** Severity assigned on each solo match (before frequency rules). */
  baseSeverity: Severity;
  /** Optional rationale shown in dashboard + Gemini context. */
  description?: string;
  /** Optional context check to reduce false positives. Runs on the matched line. */
  contextCheck?: (line: string) => boolean;
}

const nearWord = (line: string, words: string[]) =>
  words.some((w) => new RegExp(`\\b${w}\\b`, 'i').test(line));

/** Shannon entropy — high-entropy strings tend to be real credentials, not UUIDs. */
function shannonEntropy(s: string): number {
  const counts = new Map<string, number>();
  for (const c of s) counts.set(c, (counts.get(c) ?? 0) + 1);
  let e = 0;
  for (const n of counts.values()) {
    const p = n / s.length;
    e -= p * Math.log2(p);
  }
  return e;
}

export const BUILTIN_PATTERNS: IocPattern[] = [
  // ── RCE probes ──────────────────────────────────────────────
  { id: 'rce_vuln_token',      category: 'rce_probe',     regex: 'VULN_[0-9]{6}',                                   baseSeverity: 'MEDIUM', description: 'Botnet fingerprint token (Mirai-family)' },
  { id: 'rce_jndi',            category: 'rce_probe',     regex: '\\$\\{jndi:(ldap|ldaps|rmi|dns):',                 baseSeverity: 'HIGH',   description: 'Log4Shell JNDI injection' },
  { id: 'rce_shell_exec',      category: 'rce_probe',     regex: '(?:/bin/(?:sh|bash)\\s*-c|\\bexec\\s+[a-z/]+)',    baseSeverity: 'HIGH',   description: 'Shell execution hint' },
  { id: 'rce_cmd_failed',      category: 'rce_probe',     regex: 'Command failed:\\s*(?:wget|curl|chmod|/bin/)',     baseSeverity: 'HIGH',   description: 'Child-process exit from shell command' },
  { id: 'rce_chmod_x',         category: 'rce_probe',     regex: 'chmod\\s+\\+x\\s',                                 baseSeverity: 'MEDIUM', description: 'Making payload executable' },

  // ── Scanner probes ──────────────────────────────────────────
  { id: 'scanner_dotenv',      category: 'scanner_probe', regex: 'GET\\s+/\\.env(\\s|\\?|$)',                        baseSeverity: 'LOW', description: '.env file probe' },
  { id: 'scanner_git_config',  category: 'scanner_probe', regex: 'GET\\s+/\\.git/config',                            baseSeverity: 'LOW', description: '.git/config probe' },
  { id: 'scanner_wp',          category: 'scanner_probe', regex: 'GET\\s+/(wp-admin|wp-login|wp-content)',           baseSeverity: 'LOW', description: 'WordPress path probe' },
  { id: 'scanner_phpmyadmin',  category: 'scanner_probe', regex: 'GET\\s+/(phpMyAdmin|phpmyadmin)',                  baseSeverity: 'LOW', description: 'phpMyAdmin probe' },
  { id: 'scanner_actuator',    category: 'scanner_probe', regex: 'GET\\s+/(actuator|healthz|debug)\\b',              baseSeverity: 'LOW', description: 'Spring Actuator / debug endpoint probe' },
  { id: 'scanner_aws_creds',   category: 'scanner_probe', regex: 'GET\\s+/\\.aws/credentials',                       baseSeverity: 'LOW', description: '.aws/credentials probe' },

  // ── Malware deployment ─────────────────────────────────────
  { id: 'malware_xmrig',       category: 'malware_deploy', regex: '\\b(xmrig|minerd|cpuminer|kdevtmpfsi)\\b',        baseSeverity: 'CRITICAL', description: 'Known miner binary reference' },
  { id: 'malware_pool',        category: 'malware_deploy', regex: '(pool\\.minexmr\\.com|xmr\\.pool\\.minergate|stratum\\+tcp://)', baseSeverity: 'CRITICAL', description: 'Mining pool connection' },
  { id: 'malware_cdn',         category: 'malware_deploy', regex: '(archive\\.org/download|tli\\.sh|scanner_linux|innocentzero|hackedyoulol)', baseSeverity: 'HIGH', description: 'Known malware hosting / botnet handle' },

  // ── Secret exposure ────────────────────────────────────────
  {
    id: 'secret_openai',
    category: 'secret_exposure',
    regex: 'sk-[a-zA-Z0-9]{20,}',
    baseSeverity: 'EXPOSURE',
    description: 'OpenAI-style API key',
    contextCheck: (line) => {
      const m = line.match(/sk-[a-zA-Z0-9]{20,}/);
      if (!m) return false;
      return shannonEntropy(m[0]) >= 4.0;
    },
  },
  {
    id: 'secret_aws_access_key',
    category: 'secret_exposure',
    regex: 'AKIA[A-Z0-9]{16}',
    baseSeverity: 'EXPOSURE',
    description: 'AWS access key id',
    contextCheck: (line) => nearWord(line, ['aws', 'credential', 'access', 'key', 'secret']) || shannonEntropy(line) >= 4.5,
  },
  { id: 'secret_github_pat',   category: 'secret_exposure', regex: 'ghp_[a-zA-Z0-9]{36}',                            baseSeverity: 'EXPOSURE', description: 'GitHub personal access token' },
  { id: 'secret_locus',        category: 'secret_exposure', regex: 'claw_[a-zA-Z0-9_]{16,}',                         baseSeverity: 'EXPOSURE', description: 'Locus API key' },
  { id: 'secret_private_key',  category: 'secret_exposure', regex: '-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----', baseSeverity: 'EXPOSURE', description: 'PEM-encoded private key block' },
  {
    id: 'secret_jwt',
    category: 'secret_exposure',
    regex: 'eyJ[A-Za-z0-9_-]{10,}\\.eyJ[A-Za-z0-9_-]{10,}\\.',
    baseSeverity: 'EXPOSURE',
    description: 'JWT (header.payload.signature shape)',
    contextCheck: (line) => !line.includes('example.com') && !line.includes('xxxxxxxx'),
  },

  // ── Auth brute force ───────────────────────────────────────
  { id: 'auth_failed_login',   category: 'auth_brute_force', regex: 'Login failed for user',                          baseSeverity: 'MEDIUM' },
  { id: 'auth_401',            category: 'auth_brute_force', regex: '\\b401\\s+Unauthorized\\b',                      baseSeverity: 'MEDIUM' },
  { id: 'auth_invalid_pw',     category: 'auth_brute_force', regex: '(invalid password|bad credentials|password mismatch)', baseSeverity: 'MEDIUM' },

  // ── SQL injection errors ──────────────────────────────────
  { id: 'sqli_syntax',         category: 'sqli_error', regex: 'syntax error at or near\\s+"(?:UNION|SELECT|DROP|\';)', baseSeverity: 'MEDIUM' },
  { id: 'sqli_queryfailed',    category: 'sqli_error', regex: 'QueryFailedError',                                      baseSeverity: 'MEDIUM' },
  { id: 'sqli_sqlstate',       category: 'sqli_error', regex: 'SQLSTATE\\[\\w+\\]',                                    baseSeverity: 'MEDIUM' },
  { id: 'sqli_ora',            category: 'sqli_error', regex: 'ORA-\\d{5}',                                            baseSeverity: 'MEDIUM' },
];
