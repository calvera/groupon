import { asFunction, asValue, createContainer, InjectionMode } from 'awilix';
import type { Params } from './domain/value.js';
import { makeApp } from './http/app.js';
import { makeCards, type Cards } from './services/cards.js';
import { makeDataset, type Dataset } from './services/dataset.js';
import { makeFiles, type Files } from './services/files.js';
import { makeMarks, type Marks } from './services/marks.js';
import { makeParams } from './services/params.js';
import { makeReplies, type Replies } from './services/replies.js';

export interface Config {
  dataDir: string; outDir: string; todayFile: string; marksFile: string; port: number; token: string | undefined;
}

/** Everything the container can hand out; services name what they need from here. */
export interface Cradle {
  config: Config; files: Files; params: Params; dataset: Dataset; replies: Replies; cards: Cards; marks: Marks;
  app: ReturnType<typeof makeApp>;
}

export const defaultConfig = (): Config => ({
  dataDir: 'data/', outDir: 'out/', todayFile: 'routing/input/todays_soldouts.csv', marksFile: 'out/marks.jsonl',
  port: Number(process.env.PORT ?? 3000), token: process.env.REP_TOKEN, // optional: require ?k=TOKEN
});

/** The composition root. Tests re-register any name (e.g. `files`) with `asValue(fake)`. */
export function buildContainer(config: Partial<Config> = {}) {
  const container = createContainer<Cradle>({ injectionMode: InjectionMode.PROXY, strict: true });
  container.register({
    config: asValue({ ...defaultConfig(), ...config }),
    files: asFunction(makeFiles).singleton(),
    params: asFunction(makeParams).singleton(),
    dataset: asFunction(makeDataset).singleton(),
    replies: asFunction(makeReplies).singleton(),
    cards: asFunction(makeCards).singleton(),
    marks: asFunction(makeMarks).singleton(),
    app: asFunction(makeApp).singleton(),
  });
  return container;
}
