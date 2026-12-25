import type { Plugin } from 'vite';

const MODULE_ID = 'virtual:asset-manifest';
const RESOLVED_ID = `\0${MODULE_ID}`;
const RELEVANT = /\.(png|json)$/i;

/**
 * Stellt dem Spiel die Liste aller Dateien in public/assets bereit. So fragt die Registry nur
 * Grafiken ab, die es wirklich gibt, und ein neues PNG erscheint im Dev-Server von selbst.
 */
export function assetManifest(): Plugin {
  let folder = '';
  return {
    name: 'triadia-asset-manifest',
    configResolved(config) {
      folder = `${config.publicDir}/assets`;
    },
    resolveId(id) {
      return id === MODULE_ID ? RESOLVED_ID : null;
    },
    async load(id) {
      if (id !== RESOLVED_ID) return null;
      const files: string[] = [];
      const visit = async (relative: string): Promise<void> => {
        const entries = await this.fs.readdir(`${folder}/${relative}`, { withFileTypes: true });
        for (const entry of entries) {
          const path = `${relative}${entry.name}`;
          if (entry.isDirectory()) await visit(`${path}/`);
          else if (RELEVANT.test(entry.name)) files.push(path);
        }
      };
      await visit('').catch(() => this.warn(`${folder} fehlt, es werden nur gemalte Grafiken benutzt.`));
      return `export const assetFiles = ${JSON.stringify(files.sort())};`;
    },
    configureServer(server) {
      const refresh = (path: string): void => {
        const normal = path.replaceAll('\\', '/');
        if (!normal.startsWith(folder) || !RELEVANT.test(normal)) return;
        const module = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (module) server.moduleGraph.invalidateModule(module);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', refresh);
      server.watcher.on('change', refresh);
      server.watcher.on('unlink', refresh);
    },
  };
}
