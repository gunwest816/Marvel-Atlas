import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        entryFileNames: 'atlas.js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
})
