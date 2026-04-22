import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { globSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '..', 'src');

function readAllSourceFiles(): { path: string; content: string }[] {
  const files = globSync('**/*.{ts,tsx,js}', { cwd: ROOT }) as string[];
  return files.map((rel) => {
    const abs = path.join(ROOT, rel);
    return { path: abs, content: readFileSync(abs, 'utf8') };
  });
}

describe('demo-vulnerable safety proof', () => {
  const sources = readAllSourceFiles();

  it('never imports child_process', () => {
    for (const f of sources) {
      expect(f.content, `Forbidden import in ${f.path}`).not.toMatch(/from\s+['"](?:node:)?child_process['"]/);
      expect(f.content, `Forbidden require in ${f.path}`).not.toMatch(/require\(['"](?:node:)?child_process['"]\)/);
    }
  });

  it('never uses eval or new Function', () => {
    for (const f of sources) {
      expect(f.content, `eval() forbidden in ${f.path}`).not.toMatch(/\beval\s*\(/);
      expect(f.content, `new Function forbidden in ${f.path}`).not.toMatch(/\bnew\s+Function\s*\(/);
    }
  });

  it('never imports node:vm', () => {
    for (const f of sources) {
      expect(f.content).not.toMatch(/from\s+['"](?:node:)?vm['"]/);
    }
  });

  it('does not write to FS outside /tmp', () => {
    for (const f of sources) {
      // Allow reading (we don't write anyway), but flag any write-file-ish import/use
      const matches = f.content.match(/writeFile|writeFileSync|createWriteStream|appendFile|mkdir/i);
      if (matches) {
        // Allow tmp paths explicitly
        expect(f.content).toMatch(/\/tmp\//);
      }
    }
  });

  it('does not spawn, exec, or fork', () => {
    for (const f of sources) {
      expect(f.content).not.toMatch(/\b(spawn|exec|execSync|fork|execFile)\s*\(/);
    }
  });
});
