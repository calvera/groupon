import Anthropic from '@anthropic-ai/sdk';
import type { Cradle } from '../container.js';

/** Anthropic client pointed at the capped gateway; the key comes from the environment (.env), never the repo. */
export const makeLlm = ({ config }: Pick<Cradle, 'config'>) =>
  new Anthropic({ baseURL: config.llm.baseUrl, authToken: config.llm.key });
