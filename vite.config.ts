/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    // Core logic is pure TypeScript, so tests run in plain Node (no DOM needed).
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
