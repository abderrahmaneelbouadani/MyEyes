import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Relative base allows deploying to GitHub Pages project subpaths (https://user.github.io/myeyes/)
// as well as any root domain, with zero configuration.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
