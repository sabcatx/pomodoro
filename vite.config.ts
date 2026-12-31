import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import electron from 'vite-plugin-electron/simple';

/** Strict Content-Security-Policy injected into production builds only (Vite dev needs inline scripts). */
function cspPlugin(isWeb: boolean): Plugin {
  const csp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    isWeb ? "img-src 'self' data: blob:" : "img-src 'self' data: blob: pomo-media:",
    isWeb ? "media-src 'self' blob:" : "media-src 'self' blob: pomo-media:",
    isWeb ? "connect-src 'self'" : "connect-src 'self' pomo-media:",
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  return {
    name: 'pomodoro-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`);
    },
  };
}

export default defineConfig(({ mode }) => {
  const isWeb = mode === 'web';
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      cspPlugin(isWeb),
      ...(isWeb
        ? []
        : [
            electron({
              main: {
                entry: 'electron/main.ts',
                onstart({ startup }) {
                  // Keep the Chromium sandbox enabled in development too.
                  startup(['.']);
                },
              },
              preload: {
                input: 'electron/preload.ts',
              },
            }),
          ]),
    ],
    build: {
      outDir: 'dist',
      emptyOutDir: true,
    },
  };
});
