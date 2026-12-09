import { serve } from '@hono/node-server';
import { buildContainer } from './container.js';

const { app, config } = buildContainer().cradle;
serve({ fetch: app.fetch, port: config.port }, () => console.log(`rep tool on http://localhost:${config.port}/${config.token ? '?k=' + config.token : ''}`));
