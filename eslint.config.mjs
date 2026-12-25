import js from '@eslint/js'
import ts from 'typescript-eslint'
const globals = globalThis
export default [
  js.configs.recommended,
  ...ts.configs.recommended,
  { files: ['src/files/media.ts', 'src/callbacks/codec.ts'], rules: { 'no-control-regex': 'off' } },
  { ignores: ['src/generated/**', 'dist/**'] },
  {
    languageOptions: {
      globals: Object.fromEntries(Object.getOwnPropertyNames(globals).map((k) => [k, 'readonly'])),
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
]
