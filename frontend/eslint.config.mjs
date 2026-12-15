import javascript from '@eslint/js'
import next from '@next/eslint-plugin-next'
import { defineConfig, globalIgnores } from 'eslint/config'
import prettier from 'eslint-config-prettier/flat'
import reactHooks from 'eslint-plugin-react-hooks'
import typescript from 'typescript-eslint'

export default defineConfig([
  javascript.configs.recommended,
  ...typescript.configs.recommended,
  next.configs['core-web-vitals'],
  reactHooks.configs.flat.recommended,
  prettier,
  globalIgnores([
    '.next/**',
    '.tsupgrader/**',
    'dist/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'src/api/generated/**',
  ]),
])
