module.exports = {
  displayName: 'demo',
  preset: '../../jest.preset.js',
  setupFilesAfterEnv: ['<rootDir>/src/test-setup.ts'],
  // F36 and F37: the demo's default timeout is 20 s, not Jest's 5 s. Under a full gate's load
  // on the maintainer's machine, cases of four pages passed 5 s, and each passed on the next
  // run; timed alone, three runs each with nothing else running, none took more than 1,859 ms.
  // A hang still fails. See `docs/backlog-retired.md` F36 and F37.
  testTimeout: 20_000,
  coverageDirectory: '../../coverage/apps/demo',
  transform: {
    '^.+\\.(ts|mjs|js|html)$': [
      'jest-preset-angular',
      {
        tsconfig: '<rootDir>/tsconfig.spec.json',
        stringifyContentPathRegex: '\\.(html|svg)$',
        // `tsconfig.spec.json` sets `isolatedModules: false`, where the application's
        // build has it on, so that ts-jest type-checks the specs (F32). TS151001 is
        // ts-jest's advice to enable `esModuleInterop`, ignored as in eval-core's
        // configuration.
        diagnostics: { ignoreCodes: [151001] },
      },
    ],
  },
  // highlight.js's `lib/languages/*.js` set `module.exports` and no `.default`, and the demo
  // does not set `esModuleInterop`, so here a language's default import is undefined, though
  // tsc passes. Its `es/languages/*.js` export a default: map the import there, and let Jest
  // transform those files. `lib/core.js` sets `.default` itself, and needs neither.
  moduleNameMapper: {
    '^highlight\\.js/lib/languages/(.*)$': '<rootDir>/../../node_modules/highlight.js/es/languages/$1.js',
  },
  transformIgnorePatterns: ['node_modules/(?!(.*\\.mjs$|highlight\\.js/es/languages/))'],
  snapshotSerializers: [
    'jest-preset-angular/build/serializers/no-ng-attributes',
    'jest-preset-angular/build/serializers/ng-snapshot',
    'jest-preset-angular/build/serializers/html-comment',
  ],
};
