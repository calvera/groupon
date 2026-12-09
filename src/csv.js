import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';

/** Read a CSV file into an array of row objects (all values strings). */
export const readCsv = (path) => parse(readFileSync(path), { columns: true, skip_empty_lines: true });
