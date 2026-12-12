import nx from '@nx/eslint-plugin';
import globals from 'globals';

export default [
  ...nx.configs['flat/base'],
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          allow: [],
          depConstraints: [
            {
              sourceTag: 'scope:core',
              onlyDependOnLibsWithTags: ['scope:core'],
            },
            {
              sourceTag: 'scope:signals',
              onlyDependOnLibsWithTags: ['scope:core', 'scope:signals'],
            },
            {
              sourceTag: 'scope:forms',
              onlyDependOnLibsWithTags: [
                'scope:core',
                'scope:signals',
                'scope:forms',
                'scope:template',
              ],
            },
            {
              sourceTag: 'scope:rules',
              onlyDependOnLibsWithTags: ['scope:core', 'scope:rules'],
            },
            {
              sourceTag: 'scope:template',
              onlyDependOnLibsWithTags: ['scope:core', 'scope:template'],
            },
            {
              sourceTag: 'scope:demo',
              onlyDependOnLibsWithTags: [
                'scope:core',
                'scope:signals',
                'scope:forms',
                'scope:rules',
                'scope:template',
              ],
            },
          ],
        },
      ],
    },
  },
  ...nx.configs['flat/typescript'],
  ...nx.configs['flat/javascript'],
  {
    files: ['**/*.spec.ts', '**/*.spec.tsx', '**/*.spec.js', '**/*.spec.jsx'],
    languageOptions: {
      globals: {
        ...globals.jest,
      },
    },
  },
];
