import js from '@eslint/js'
import hooks from 'eslint-plugin-react-hooks'
import globals from 'globals'

export default [
  { ignores: ['audit/**', 'dist/**', 'node_modules/**', 'brand/**'] },
  {
    files: ['src/**/*.{js,jsx}', 'scripts/*.mjs', 'test/*.mjs', 'public/_worker.js', 'public/theme.js', 'vite.config.js', 'eslint.config.js'],
    languageOptions: { ecmaVersion: 'latest', parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: { ...js.configs.recommended.rules, 'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'none' }], 'no-empty': ['error', { allowEmptyCatch: true }] },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
  },
  { files: ['src/**/*.{js,jsx}', 'public/theme.js'], languageOptions: { globals: { ...globals.browser, ...globals.worker } } },
  { files: ['scripts/*.mjs', 'test/*.mjs', 'vite.config.js', 'eslint.config.js'], languageOptions: { globals: globals.node } },
  { files: ['test/browser-regressions.mjs'], languageOptions: { globals: globals.browser } },
  { files: ['public/_worker.js'], languageOptions: { globals: { ...globals.worker, HTMLRewriter: 'readonly' } } },
  {
    files: ['src/**/*.{js,jsx}'],
    plugins: { 'react-hooks': hooks },
    rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'error' },
  },
]
