import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// Pin the Vite root to this frontend directory regardless of the cwd the
// process is launched from (npm --prefix can leave cwd ambiguous).
const rootDir = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  root: rootDir,
  server: {
    port: 5173,
    host: true,
  },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
  },
});
