import { defineConfig } from 'tsup'
export default defineConfig({
  entry: { index: 'src/index.ts', callbacks: 'src/callbacks/index.ts' },
  platform: 'node',
  target: 'node22',
  format: ['esm', 'cjs'],
  splitting: true,
  clean: true,
  dts: true,
})
