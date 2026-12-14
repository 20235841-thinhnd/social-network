import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import prefixSelector from 'postcss-prefix-selector';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  css: {
    postcss: {
      plugins: [
        prefixSelector({
          prefix: ':where(.user-app)',
          includeFiles: [/[/\\]user[/\\]index\.css$/],
          transform(prefix, selector, prefixedSelector) {
            // Tailwind's nested selectors are already scoped by their parent.
            if (selector.startsWith('&')) return selector;
            if (selector === '*') return `${prefix}, ${prefixedSelector}`;
            if (/^(:root|:host|html|body)(?=$|[\s:])/.test(selector)) {
              return selector.replace(/:root|:host|html|body/g, prefix);
            }
            return prefixedSelector;
          },
        }),
      ],
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
    proxy: {
      '/api': { target: 'http://localhost:5000', changeOrigin: true },
    },
  },
  preview: {
    proxy: {
      '/api': { target: 'http://localhost:5000', changeOrigin: true },
    },
  },
});
