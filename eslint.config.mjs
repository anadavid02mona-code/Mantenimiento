import js from '@eslint/js';
import hooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['**/dist/**', '**/release/**', '**/node_modules/**', '**/.expo/**', '**/android/**', '.pgdata/**', 'scratch/**'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  { languageOptions: { globals: { ...globals.node, ...globals.browser } }, rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }] } },
  { files: ['apps/{web,desktop,mobile}/**/*.{ts,tsx}'], plugins: { 'react-hooks': hooks }, rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'error' } },
  { files: ['e2e/**'], languageOptions: { globals: globals.browser } },
  { files: ['apps/mobile/**'], rules: { '@typescript-eslint/no-require-imports': 'off' } },
);
