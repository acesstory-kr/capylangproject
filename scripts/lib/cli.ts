// CLI 공통: 저장소 루트와 인자 읽기.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export function parseArgs(argv: string[]): { flags: Set<string>; values: Map<string, string> } {
  const flags = new Set<string>();
  const values = new Map<string, string>();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (!a.startsWith('--')) continue;
    const [k, v] = a.slice(2).split('=', 2) as [string, string | undefined];
    if (v !== undefined) values.set(k, v);
    else if (argv[i + 1] && !argv[i + 1]!.startsWith('--')) values.set(k, argv[++i]!);
    else flags.add(k);
  }
  return { flags, values };
}

export function abs(p: string | undefined): string | undefined {
  return p ? path.resolve(process.cwd(), p) : undefined;
}
