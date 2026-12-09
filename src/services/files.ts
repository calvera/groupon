import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parse } from 'csv-parse/sync';
import type { Row } from '../domain/types.js';

/** The file system as the app sees it; swap it in tests. */
export interface Files {
  exists(path: string): boolean;
  readText(path: string): string;
  readJson<T = any>(path: string): T;
  /** A CSV file as row objects (all values strings). */
  readCsv(path: string): Row[];
  write(path: string, text: string): void;
  append(path: string, text: string): void;
}

export const makeFiles = (): Files => ({
  exists: existsSync,
  readText: (path) => readFileSync(path, 'utf8'),
  readJson: (path) => JSON.parse(readFileSync(path, 'utf8')),
  readCsv: (path) => parse(readFileSync(path), { columns: true, skip_empty_lines: true }),
  write: (path, text) => writeFileSync(path, text),
  append: (path, text) => { mkdirSync(dirname(path), { recursive: true }); appendFileSync(path, text); },
});
