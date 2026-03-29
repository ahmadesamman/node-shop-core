import pluginJs from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettierConfig from 'eslint-config-prettier';
import security from 'eslint-plugin-security';

export default [
  {
    ignores: ['dist/', 'node_modules/'],
  },

  pluginJs.configs.recommended,

  ...tseslint.configs.recommended,

  {
    rules: {
      '@typescript-eslint/no-unused-vars': 'error',

      '@typescript-eslint/explicit-function-return-type': 'off',

      '@typescript-eslint/no-explicit-any': 'off',
    },
  },

  security.configs.recommended,

  prettierConfig,
];
