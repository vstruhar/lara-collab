import { after } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  resolve: { alias: { '@': process.cwd() + '/resources/js' } },
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
after(() => server.close());

export const load = (path: string) => server.ssrLoadModule('/resources/js/' + path);
