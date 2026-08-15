import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

/**
 * Production embed build — outputs a single IIFE script + CSS bundle
 * for script-tag injection on vanimoftz.com.pg.
 */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react()],
    define: {
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(
        env.VITE_API_BASE_URL ||
          'https://vanimo-ftz-demo.onrender.com/api',
      ),
    },
    build: {
      outDir: 'dist/embed',
      emptyOutDir: true,
      lib: {
        entry: resolve(__dirname, 'src/embed.jsx'),
        name: 'VanimoChatWidget',
        formats: ['iife'],
        fileName: () => 'vanimo-chat-widget.js',
      },
      cssCodeSplit: false,
      rollupOptions: {
        output: {
          assetFileNames: 'vanimo-chat-widget.[ext]',
          inlineDynamicImports: true,
        },
      },
    },
  };
});
