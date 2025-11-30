import js from '@eslint/js';
import globals from 'globals';
import jestPlugin from 'eslint-plugin-jest';
import importPlugin from 'eslint-plugin-import';
import nPlugin from 'eslint-plugin-n';
import promisePlugin from 'eslint-plugin-promise';

const jestFlatConfig = jestPlugin.configs['flat/recommended'];

export default [
  {
    ignores: ['dist/**', 'node_modules/**']
  },
  js.configs.recommended,
  {
    files: ['src/**/*.js', 'demo/**/*.js'],
    languageOptions: {
      sourceType: 'module',
      ecmaVersion: 'latest',
      globals: {
        ...globals.browser,
        ...globals.es2021
      }
    },
    plugins: {
      import: importPlugin,
      n: nPlugin,
      promise: promisePlugin
    },
    rules: {
      'no-console': ['warn', { allow: ['warn', 'error', 'info', 'debug', 'log'] }],
      'import/order': ['warn', { 'newlines-between': 'always' }],
      'n/no-missing-import': 'off'
    }
  },
  {
    ...jestFlatConfig,
    files: ['tests/**/*.js'],
    languageOptions: {
      ...jestFlatConfig.languageOptions,
      sourceType: 'module',
      ecmaVersion: 'latest',
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.jest
      }
    },
    rules: {
      ...jestFlatConfig.rules,
      'jest/expect-expect': 'off'
    }
  }
];

