import tseslint from 'typescript-eslint';
import js from '@eslint/js';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

const compilerRules = Object.fromEntries(
  Object.keys(reactHooks.configs.flat.recommended.rules)
    .filter(rule => rule.startsWith('react-hooks/') && rule !== 'react-hooks/rules-of-hooks')
    .map(rule => [rule, 'warn'])
);

export default [
  ...[js.configs.recommended, ...tseslint.configs.recommended].map(config => ({
    ...config,
    files: ['resources/js/**/*.{ts,tsx}', 'tests/js/**/*.ts', 'vite.config.ts'],
  })),
  {
    files: ['resources/js/**/*.{ts,tsx}'],
    plugins: {
      react: react,
      'react-hooks': reactHooks,
    },
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
      globals: {
        ...globals.browser,
        route: 'readonly',
        can: 'readonly',
      },
    },
    settings: {
      react: {
        version: '19.2',
      },
    },
    rules: {
      ...react.configs.flat.recommended.rules,
      ...react.configs.flat['jsx-runtime'].rules,
      ...reactHooks.configs.flat.recommended.rules,
      ...compilerRules,
      'react/prop-types': 'off',
      'react-hooks/exhaustive-deps': 'off',
    },
  },
];
