import { DEFAULT_PARAMS, type Params } from '../domain/value.js';
import type { Cradle } from '../container.js';

/** Money-model parameters: the defaults, overridden by out/params.json when it exists. */
export const makeParams = ({ files, config }: Pick<Cradle, 'files' | 'config'>): Params => {
  const path = config.outDir + 'params.json';
  return files.exists(path) ? { ...DEFAULT_PARAMS, ...files.readJson(path) } : DEFAULT_PARAMS;
};
