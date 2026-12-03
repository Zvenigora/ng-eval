import { compileTemplate, compiledTemplateInternals } from './compile-template';
import { DEFAULT_SETTINGS, readTemplateOptions } from './template-options';
import type { CompileTemplateOptions } from './template';

// What `compileTemplate` throws for (docs/eval-template/plan.md § 3.4, as
// Revision 7 has it): the host's own code, never the text. Each row asserts
// the message, which names the option or the argument (SR18), and beside the
// refusals stand the nearest accepted options.

/** The error `compileTemplate` throws for these options, or `undefined`. */
const thrown = (options: unknown, text: unknown = '{{ a }}'): Error | undefined => {
  try {
    compileTemplate(text as string, options as CompileTemplateOptions);
    return undefined;
  } catch (error) {
    return error as Error;
  }
};

const OPTION_LIST =
  'The options are start, end, output, nestedBlocks, nestedValues, colonIdentifiers, ' +
  'caseInsensitive, contextReadOnly, stopOnErrorCount and maxNestedLevel.';

describe('compileTemplate reads its options', () => {
  it('takes the defaults with no options', () => {
    expect(readTemplateOptions(undefined)).toEqual({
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
    expect(readTemplateOptions({})).toEqual(DEFAULT_SETTINGS);
  });

  it('reads a key set to undefined as absent, as compileRule does', () => {
    // Each of the ten: a check that reads "present" by key, not by value, refuses one of them.
    expect(
      readTemplateOptions({
        start: undefined,
        end: undefined,
        output: undefined,
        nestedBlocks: undefined,
        nestedValues: undefined,
        colonIdentifiers: undefined,
        caseInsensitive: undefined,
        contextReadOnly: undefined,
        stopOnErrorCount: undefined,
        maxNestedLevel: undefined,
      })
    ).toEqual(DEFAULT_SETTINGS);
  });

  it('reads each of the ten keys, and the compiled template carries them', () => {
    const options: Required<CompileTemplateOptions> = {
      start: '[=',
      end: ']',
      output: 'text',
      nestedBlocks: true,
      nestedValues: false,
      colonIdentifiers: true,
      caseInsensitive: true,
      contextReadOnly: false,
      stopOnErrorCount: 7,
      maxNestedLevel: 100,
    };
    expect(readTemplateOptions(options)).toEqual(options);
    const result = compileTemplate('[= a ]', options);
    expect(result.ok).toBe(true);
    expect(result.template && compiledTemplateInternals(result.template)?.settings).toEqual(options);
  });

  it('copies the options: a later change to the caller\'s object changes nothing compiled', () => {
    const options = { start: '[=', end: ']' };
    const result = compileTemplate('[= a ]', options);
    options.start = '<%';
    expect(result.template && compiledTemplateInternals(result.template)?.settings.start).toBe('[=');
  });
});

describe('compileTemplate throws for an option it does not define', () => {
  it('names the key, and lists the ten', () => {
    expect(thrown({ delimiters: ['{{', '}}'] })?.message).toBe(
      `compileTemplate: unknown option "delimiters". ${OPTION_LIST}`
    );
  });

  it.each(['onError', 'onErrorPrint'])('says %s is renderTemplate\'s', (key) => {
    expect(thrown({ [key]: 'throw' })?.message).toBe(
      `compileTemplate: unknown option "${key}". ${OPTION_LIST} onError and onErrorPrint are renderTemplate's options.`
    );
  });

  it('throws for an unknown key set to undefined', () => {
    expect(thrown({ onError: undefined })?.message).toMatch(/^compileTemplate: unknown option "onError"\./);
  });

  it('throws for a symbol key', () => {
    expect(thrown({ [Symbol('start')]: '{{' })?.message).toBe(
      `compileTemplate: unknown option "Symbol(start)". ${OPTION_LIST}`
    );
  });

  it('throws for a non-enumerable key', () => {
    const options = Object.defineProperty({}, 'hidden', { value: true, enumerable: false });
    expect(thrown(options)?.message).toBe(`compileTemplate: unknown option "hidden". ${OPTION_LIST}`);
  });

  it('accepts a non-enumerable key it defines', () => {
    const options = Object.defineProperty({}, 'nestedBlocks', { value: true, enumerable: false });
    expect(thrown(options)).toBeUndefined();
  });
});

describe('compileTemplate throws for options that are not an object (P-1)', () => {
  it.each([
    ['null', null],
    ['an array', []],
    ['a string', '{{'],
    ['a class instance', new Date(0)],
  ])('throws for %s', (_name, options) => {
    const error = thrown(options);
    expect(error).toBeInstanceOf(TypeError);
    expect(error?.message).toBe('compileTemplate: the options are an object.');
  });

  it('accepts an object with no prototype', () => {
    expect(thrown(Object.assign(Object.create(null), { start: '[=' , end: ']' }), '[= a ]')).toBeUndefined();
  });
});

describe('compileTemplate throws for an option of the wrong type (P-1)', () => {
  it.each(['nestedBlocks', 'nestedValues', 'colonIdentifiers', 'caseInsensitive', 'contextReadOnly'])(
    '%s is a boolean',
    (key) => {
      const error = thrown({ [key]: 'yes' });
      expect(error).toBeInstanceOf(TypeError);
      expect(error?.message).toBe(`compileTemplate: the option ${key} is a boolean.`);
      expect(thrown({ [key]: false })).toBeUndefined();
    }
  );

  it.each([['HTML'], ['markdown'], [true]])('output is html or text, not %p', (value) => {
    const error = thrown({ output: value });
    expect(error).toBeInstanceOf(TypeError);
    expect(error?.message).toBe(`compileTemplate: the option output is 'html' or 'text'.`);
  });

  it.each(['html', 'text'])('accepts output %p', (value) => {
    expect(thrown({ output: value })).toBeUndefined();
  });

  it.each(['start', 'end'])('%s is a string', (key) => {
    const error = thrown({ [key]: 7 });
    expect(error).toBeInstanceOf(TypeError);
    expect(error?.message).toBe(`compileTemplate: the option ${key} is a string.`);
  });

  // Only `undefined` is absent: a check that reads `null` as absent, as `??` does, accepts it.
  it.each([
    ['start', 'is a string.'],
    ['end', 'is a string.'],
    ['output', "is 'html' or 'text'."],
    ['nestedBlocks', 'is a boolean.'],
    ['nestedValues', 'is a boolean.'],
    ['colonIdentifiers', 'is a boolean.'],
    ['caseInsensitive', 'is a boolean.'],
    ['contextReadOnly', 'is a boolean.'],
    ['stopOnErrorCount', 'is a positive integer.'],
    ['maxNestedLevel', 'is a positive integer of at most 100.'],
  ])('%s set to null throws', (key, tail) => {
    const error = thrown({ [key]: null });
    expect(error).toBeInstanceOf(TypeError);
    expect(error?.message).toBe(`compileTemplate: the option ${key} ${tail}`);
  });

  it('throws for a text that is not a string, naming the argument', () => {
    const error = thrown(undefined, 42);
    expect(error).toBeInstanceOf(TypeError);
    expect(error?.message).toBe('compileTemplate: the text is a string.');
    expect(thrown(undefined, '')).toBeUndefined();
  });
});

describe('compileTemplate throws for a refused delimiter', () => {
  // Each refusal as `start` and as `end`; the other delimiter is the default.
  const refused: readonly [string, string, string][] = [
    ['is empty', '', 'is empty: a delimiter has at least one character.'],
    ['holds a space', '{ {', 'holds whitespace, which a delimiter does not.'],
    ['holds a tab', '{\t', 'holds whitespace, which a delimiter does not.'],
    ['holds a backslash', '{\\', 'holds a backslash, which a delimiter does not.'],
    ['starts with a letter', 'x}', 'starts with "x": a delimiter does not start with a letter, a digit, _, $, ., : or a character outside ASCII.'],
    ['starts with a digit', '1}', 'starts with "1": a delimiter does not start with a letter, a digit, _, $, ., : or a character outside ASCII.'],
    ['starts with _', '_}', 'starts with "_": a delimiter does not start with a letter, a digit, _, $, ., : or a character outside ASCII.'],
    ['starts with $, as ${ does', '${', 'starts with "$": a delimiter does not start with a letter, a digit, _, $, ., : or a character outside ASCII.'],
    ['starts with .', '.}', 'starts with ".": a delimiter does not start with a letter, a digit, _, $, ., : or a character outside ASCII.'],
    ['starts with :', ':1}', 'starts with ":": a delimiter does not start with a letter, a digit, _, $, ., : or a character outside ASCII.'],
    ['starts outside ASCII', '«', 'starts with "«": a delimiter does not start with a letter, a digit, _, $, ., : or a character outside ASCII.'],
  ];

  describe.each(['start', 'end'])('as %s', (key) => {
    it.each(refused)('throws when it %s', (_name, value, tail) => {
      const error = thrown({ [key]: value });
      expect(error?.message).toBe(`compileTemplate: the option ${key} ${tail}`);
    });
  });

  it('throws when start and end are equal, naming both', () => {
    expect(thrown({ start: '%%', end: '%%' })?.message).toBe(
      'compileTemplate: the options start and end are both "%%": they differ.'
    );
    expect(thrown({ end: '{{' })?.message).toBe(
      'compileTemplate: the options start and end are both "{{": they differ.'
    );
  });

  it.each([
    ['[=', ']'],
    ['<%', '%>'],
    ['#{', '}'],
    ['{', '}'],
    ['<!--', '-->'],
  ])('accepts start %p and end %p, each set', (start, end) => {
    expect(thrown({ start, end }, `${start} a ${end}`)).toBeUndefined();
  });

  it('accepts a letter, a digit, $, . or : after the first character', () => {
    expect(thrown({ start: '{x1', end: '}$.:' }, '{x1 a }$.:')).toBeUndefined();
    expect(thrown({ start: '<$', end: '>.' }, '<$ a >.')).toBeUndefined();
  });
});

describe('compileTemplate throws for a bound that is not a positive integer (§ 8 q5)', () => {
  it.each([
    ['0', 0],
    ['a negative number', -1],
    ['1.5', 1.5],
    ['NaN', NaN],
    ['Infinity', Infinity],
  ])('stopOnErrorCount: %s', (_name, value) => {
    const error = thrown({ stopOnErrorCount: value });
    expect(error).toBeInstanceOf(RangeError);
    expect(error?.message).toBe('compileTemplate: the option stopOnErrorCount is a positive integer.');
  });

  it('stopOnErrorCount: a string', () => {
    const error = thrown({ stopOnErrorCount: '5' });
    expect(error).toBeInstanceOf(TypeError);
    expect(error?.message).toBe('compileTemplate: the option stopOnErrorCount is a positive integer.');
  });

  it.each([
    ['0', 0],
    ['a negative number', -1],
    ['1.5', 1.5],
    ['101', 101],
  ])('maxNestedLevel: %s', (_name, value) => {
    const error = thrown({ maxNestedLevel: value });
    expect(error).toBeInstanceOf(RangeError);
    expect(error?.message).toBe('compileTemplate: the option maxNestedLevel is a positive integer of at most 100.');
  });

  it('maxNestedLevel: a string', () => {
    const error = thrown({ maxNestedLevel: '2' });
    expect(error).toBeInstanceOf(TypeError);
    expect(error?.message).toBe('compileTemplate: the option maxNestedLevel is a positive integer of at most 100.');
  });

  it.each([
    [{ stopOnErrorCount: 1 }],
    [{ stopOnErrorCount: 1_000_000 }],
    [{ maxNestedLevel: 1 }],
    [{ maxNestedLevel: 100 }],
  ])('accepts %p', (options) => {
    expect(thrown(options)).toBeUndefined();
  });
});

describe('compileTemplate throws nothing for the text', () => {
  it('returns problems for a text full of them', () => {
    expect(thrown(undefined, '{{ a + }} {{#IF}} {{/if}} {{ b')).toBeUndefined();
  });
});
