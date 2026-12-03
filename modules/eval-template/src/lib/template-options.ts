import type { CompileTemplateOptions } from './template';

// `compileTemplate`'s options (docs/eval-template/plan.md § 3.4, § 5), read as
// `eval-rules`' `compileRule` reads its own: an unknown key throws, a symbol or
// a non-enumerable one included, and a key set to `undefined` is absent. A
// mistake here is the host's code, so it throws; the text never does.

/** The ten options, each resolved. The compiled template carries them. */
export interface TemplateSettings {
  readonly start: string;
  readonly end: string;
  readonly output: 'html' | 'text';
  readonly nestedBlocks: boolean;
  readonly nestedValues: boolean;
  readonly colonIdentifiers: boolean;
  readonly caseInsensitive: boolean;
  readonly contextReadOnly: boolean;
  readonly stopOnErrorCount: number;
  readonly maxNestedLevel: number;
}

/** The design's defaults, and § 8 q1's and q5's. */
export const DEFAULT_SETTINGS: TemplateSettings = Object.freeze({
  start: '{{',
  end: '}}',
  output: 'html',
  nestedBlocks: false,
  nestedValues: true,
  colonIdentifiers: false,
  caseInsensitive: false,
  contextReadOnly: true,
  stopOnErrorCount: 100,
  maxNestedLevel: 2,
});

/** The most `maxNestedLevel` may be (§ 8 q5). */
export const MAX_NESTED_LEVEL = 100;

const OPTIONS = [
  'start',
  'end',
  'output',
  'nestedBlocks',
  'nestedValues',
  'colonIdentifiers',
  'caseInsensitive',
  'contextReadOnly',
  'stopOnErrorCount',
  'maxNestedLevel',
] as const;

const FLAGS = ['nestedBlocks', 'nestedValues', 'colonIdentifiers', 'caseInsensitive', 'contextReadOnly'] as const;

/** A first character § 8 q2 refuses: a letter, a digit, `_`, `$`, `.`, `:`, or one outside ASCII. */
const REFUSED_FIRST = /^[A-Za-z0-9_$.:]/;

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

/** The options, checked and copied. */
export const readTemplateOptions = (options: CompileTemplateOptions | undefined): TemplateSettings => {
  if (options === undefined) {
    return DEFAULT_SETTINGS;
  }
  if (!isPlainObject(options)) {
    throw new TypeError('compileTemplate: the options are an object.');
  }
  for (const key of Reflect.ownKeys(options)) {
    if (typeof key !== 'string' || !(OPTIONS as readonly string[]).includes(key)) {
      throw new Error(
        `compileTemplate: unknown option "${String(key)}". The options are start, end, output, nestedBlocks, ` +
        `nestedValues, colonIdentifiers, caseInsensitive, contextReadOnly, stopOnErrorCount and maxNestedLevel.` +
        (key === 'onError' || key === 'onErrorPrint'
          ? ' onError and onErrorPrint are renderTemplate\'s options.'
          : '')
      );
    }
  }
  // Read once each, so a getter runs once and the settings hold what was checked.
  const read = (key: (typeof OPTIONS)[number]): unknown => (options as Record<string, unknown>)[key];
  // P-1 (SR51): only `undefined` is absent and takes the default. `null` is a
  // value, so it reaches its option's check below and throws there.
  const readOrDefault = (key: Exclude<(typeof OPTIONS)[number], (typeof FLAGS)[number]>): unknown => {
    const value = read(key);
    return value === undefined ? DEFAULT_SETTINGS[key] : value;
  };

  const flags = {} as Record<(typeof FLAGS)[number], boolean>;
  for (const key of FLAGS) {
    const value = read(key);
    // P-1 (SR51): an option of the wrong type throws.
    if (value !== undefined && typeof value !== 'boolean') {
      throw new TypeError(`compileTemplate: the option ${key} is a boolean.`);
    }
    flags[key] = typeof value === 'boolean' ? value : DEFAULT_SETTINGS[key];
  }

  const output = readOrDefault('output');
  // P-1 (SR51): an output other than 'html' or 'text' throws.
  if (output !== 'html' && output !== 'text') {
    throw new TypeError(`compileTemplate: the option output is 'html' or 'text'.`);
  }

  const start = delimiter('start', readOrDefault('start'));
  const end = delimiter('end', readOrDefault('end'));
  if (start === end) {
    throw new Error(`compileTemplate: the options start and end are both ${JSON.stringify(start)}: they differ.`);
  }

  const stopOnErrorCount = bound(
    'stopOnErrorCount',
    readOrDefault('stopOnErrorCount'),
    Number.POSITIVE_INFINITY,
    'a positive integer'
  );
  const maxNestedLevel = bound(
    'maxNestedLevel',
    readOrDefault('maxNestedLevel'),
    MAX_NESTED_LEVEL,
    `a positive integer of at most ${MAX_NESTED_LEVEL}`
  );

  return { start, end, output, ...flags, stopOnErrorCount, maxNestedLevel };
};

/** A delimiter (reading 5, § 8 q2). */
const delimiter = (key: 'start' | 'end', value: unknown): string => {
  // P-1 (SR51): a delimiter that is not a string throws.
  if (typeof value !== 'string') {
    throw new TypeError(`compileTemplate: the option ${key} is a string.`);
  }
  if (value === '') {
    throw new Error(`compileTemplate: the option ${key} is empty: a delimiter has at least one character.`);
  }
  if (REFUSED_FIRST.test(value) || value.charCodeAt(0) > 0x7f) {
    throw new Error(
      `compileTemplate: the option ${key} starts with ${JSON.stringify(value.charAt(0))}: a delimiter does not ` +
      `start with a letter, a digit, _, $, ., : or a character outside ASCII.`
    );
  }
  if (/\s/.test(value)) {
    throw new Error(`compileTemplate: the option ${key} holds whitespace, which a delimiter does not.`);
  }
  if (value.includes('\\')) {
    throw new Error(`compileTemplate: the option ${key} holds a backslash, which a delimiter does not.`);
  }
  return value;
};

/** A bound of § 8 q5: a positive integer, at most `max`. */
const bound = (key: string, value: unknown, max: number, what: string): number => {
  if (typeof value !== 'number') {
    throw new TypeError(`compileTemplate: the option ${key} is ${what}.`);
  }
  if (!Number.isInteger(value) || value < 1 || value > max) {
    throw new RangeError(`compileTemplate: the option ${key} is ${what}.`);
  }
  return value;
};
