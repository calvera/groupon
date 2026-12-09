import { asFunction, asValue, createContainer, InjectionMode } from 'awilix';
import type Anthropic from '@anthropic-ai/sdk';
import type { Params } from './domain/value.js';
import { makeApp } from './http/app.js';
import { makeCards, type Cards } from './services/cards.js';
import { makeDataset, type Dataset } from './services/dataset.js';
import { makeFiles, type Files } from './services/files.js';
import { makeFlags, type Flags } from './services/flags.js';
import { makeLabeler, type Labeler } from './services/labeler.js';
import { makeLlm } from './services/llm.js';
import { makeMarks, type Marks } from './services/marks.js';
import { makeParams } from './services/params.js';
import { makeReplies, type Replies } from './services/replies.js';
import { makeTexts, type Texts } from './services/texts.js';

export interface Config {
  dataDir: string; outDir: string; todayFile: string; marksFile: string; port: number; token: string | undefined;
  llm: { baseUrl: string | undefined; key: string | undefined; model: string; batchSize: number; concurrency: number };
}

/** Everything the container can hand out; services name what they need from here. */
export interface Cradle {
  config: Config; files: Files; llm: Anthropic; labeler: Labeler; texts: Texts; flags: Flags; params: Params; dataset: Dataset; replies: Replies; cards: Cards; marks: Marks;
  app: ReturnType<typeof makeApp>;
}

export const defaultConfig = (): Config => ({
  dataDir: 'data/', outDir: 'out/', todayFile: 'routing/input/todays_soldouts.csv', marksFile: 'out/marks.jsonl',
  port: Number(process.env.PORT ?? 3000), token: process.env.REP_TOKEN, // optional: require ?k=TOKEN
  llm: { baseUrl: process.env.LLM_BASE_URL, key: process.env.LLM_KEY, model: 'claude-haiku-5-5', batchSize: 25, concurrency: 4 },
});

/** The composition root. Tests re-register any name (e.g. `files`) with `asValue(fake)`. */
export function buildContainer(config: Partial<Config> = {}) {
  const container = createContainer<Cradle>({ injectionMode: InjectionMode.PROXY, strict: true });
  container.register({
    config: asValue({ ...defaultConfig(), ...config }),
    files: asFunction(makeFiles).singleton(),
    llm: asFunction(makeLlm).singleton(),
    labeler: asFunction(makeLabeler).singleton(),
    texts: asFunction(makeTexts).singleton(),
    flags: asFunction(makeFlags).singleton(),
    params: asFunction(makeParams).singleton(),
    dataset: asFunction(makeDataset).singleton(),
    replies: asFunction(makeReplies).singleton(),
    cards: asFunction(makeCards).singleton(),
    marks: asFunction(makeMarks).singleton(),
    app: asFunction(makeApp).singleton(),
  });
  return container;
}
