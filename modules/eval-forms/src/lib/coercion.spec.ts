import { toClassList, toStyleMap, toText, toVisible } from './coercion';

describe('toVisible', () => {

  // JavaScript truthiness, stated in the README (plan S 3.6). The cases below
  // are the ones a rule author actually hits, not a truth table for its own
  // sake: an empty control resolves `undefined` (S 3.4.3 - an empty field and
  // a missing field are indistinguishable), and a form-builder UI that stores
  // every value as a string produces `'false'`.

  it('should treat undefined as not visible', () => {
    // The load-bearing case, and the most ordinary input a form has: an empty
    // `FormControl` reaches here as `undefined` through both halves.
    expect(toVisible(undefined)).toEqual(false);
  });

  it('should treat the falsy values as not visible', () => {
    expect(toVisible(null)).toEqual(false);
    expect(toVisible(false)).toEqual(false);
    expect(toVisible(0)).toEqual(false);
    expect(toVisible('')).toEqual(false);
    expect(toVisible(NaN)).toEqual(false);
  });

  it('should treat a non-empty string as visible, including "false"', () => {
    // Truthiness, not parsing. A coercion that special-cased the string
    // `'false'` would pass every other case here.
    expect(toVisible('false')).toEqual(true);
    expect(toVisible('0')).toEqual(true);
  });

  it('should treat objects and arrays as visible', () => {
    expect(toVisible({})).toEqual(true);
    expect(toVisible([])).toEqual(true);
  });

  it('should return a boolean rather than the value', () => {
    // The template reads this into `@if`, and a rule that returned `'CA'`
    // would work there and then fail an `=== true` comparison in a consumer's
    // own code. The type is part of the contract.
    expect(toVisible('CA')).toBe(true);
    expect(toVisible(undefined)).toBe(false);
  });
});

describe('toText', () => {

  it.each<[string, unknown]>([
    ['an object with no prototype', Object.create(null)],
    ['an object from JSON whose toString is data', JSON.parse('{"toString":"x"}')],
    ['an array that holds one', JSON.parse('[1,{"toString":"x"}]')],
  ])('should throw a TypeError for %s, as String does (D16)', (_label, value) => {
    expect(() => toText(value)).toThrow(TypeError);
  });

  it('should map null and undefined to the empty string', () => {
    // Not `String(value)` for these two: `'undefined'` and `'null'` rendered
    // into a label is the failure this rule exists to prevent.
    expect(toText(undefined)).toEqual('');
    expect(toText(null)).toEqual('');
  });

  it('should stringify a value that is present', () => {
    expect(toText('CA')).toEqual('CA');
    expect(toText(30)).toEqual('30');
    expect(toText(true)).toEqual('true');
  });

  it('should stringify the falsy values that are not null or undefined', () => {
    // The discriminating pair: an implementation that mapped every falsy
    // value to `''` - which is the obvious way to write this rule wrongly -
    // passes the null/undefined case above and fails here.
    expect(toText(0)).toEqual('0');
    expect(toText(false)).toEqual('false');
    expect(toText('')).toEqual('');
  });

  it('should stringify by String(), not by JSON', () => {
    expect(toText([1, 2])).toEqual('1,2');
    expect(toText({})).toEqual('[object Object]');
  });
});

describe('toClassList', () => {

  // Phase 18's plan, S 3.6, P11 and P15. A name never holds HTML's ASCII
  // whitespace and is never empty, whichever shape it came from: a class
  // attribute splits on those five characters and no others.

  it.each([
    ['TAB', '\t'],
    ['LF', '\n'],
    ['FF', '\f'],
    ['CR', '\r'],
    ['space', ' '],
  ])('should split a string on %s', (_name, separator) => {
    expect(toClassList(`a${separator}b`)).toEqual(['a', 'b']);
  });

  it.each([
    ['VT', '\v'],
    ['NBSP', '\u00a0'],
    ['U+3000', '\u3000'],
  ])('should not split a string on %s', (_name, character) => {
    // `\s` takes all three; HTML's ASCII whitespace takes none (P11).
    expect(toClassList(`a${character}b`)).toEqual([`a${character}b`]);
  });

  it('should drop the empty names that leading, trailing and repeated whitespace leave', () => {
    expect(toClassList(' \t a \r\n b \f ')).toEqual(['a', 'b']);
    expect(toClassList('')).toEqual([]);
    expect(toClassList(' ')).toEqual([]);
  });

  it('should keep the first of each name from a string, in first-seen order', () => {
    expect(toClassList('b a b c a')).toEqual(['b', 'a', 'c']);
  });

  it('should split each element of an array of strings', () => {
    expect(toClassList(['a b', 'c', ''])).toEqual(['a', 'b', 'c']);
  });

  it('should keep the first of each name from an array, in first-seen order', () => {
    expect(toClassList(['b a', 'c b', 'a'])).toEqual(['b', 'a', 'c']);
  });

  it('should give [] for an array holding anything but strings', () => {
    expect(toClassList(['a', 1])).toEqual([]);
    expect(toClassList([1])).toEqual([]);
    expect(toClassList(['a', null])).toEqual([]);
  });

  it('should give the keys of an object whose values are truthy, in key order', () => {
    expect(toClassList({ b: true, a: 1, c: 'yes' })).toEqual(['b', 'a', 'c']);
  });

  it('should drop the keys whose values toVisible reads as false', () => {
    // As `visible` reads them: the string `'false'` and an empty array are
    // truthy, so those keys stay.
    expect(
      toClassList({
        a: false,
        b: 0,
        c: '',
        d: null,
        e: undefined,
        f: NaN,
        g: 'false',
        h: '0',
        i: [],
        j: {},
      })
    ).toEqual(['g', 'h', 'i', 'j']);
  });

  it('should split an object\'s key as it splits a string', () => {
    // P15: the key a template writes for two classes at once.
    expect(toClassList({ 'btn btn-primary': true })).toEqual(['btn', 'btn-primary']);
  });

  it('should drop an object\'s empty key, and keep the first of each name across its keys', () => {
    expect(toClassList({ '': true, ' ': true, b: true, 'a b': true })).toEqual(['b', 'a']);
  });

  it('should give [] for every other value, a function among them', () => {
    expect(toClassList(null)).toEqual([]);
    expect(toClassList(undefined)).toEqual([]);
    expect(toClassList(0)).toEqual([]);
    expect(toClassList(1)).toEqual([]);
    expect(toClassList(true)).toEqual([]);
    expect(toClassList(Object.assign(() => 0, { a: true }))).toEqual([]);
  });

  it('should return a new array', () => {
    const value = ['a', 'b'];
    expect(toClassList(value)).not.toBe(value);
  });

  it('should give [] for an object whose getter throws', () => {
    const value = {
      a: true,
      get b(): boolean {
        throw new Error('boom');
      },
    };
    expect(toClassList(value)).toEqual([]);
  });

  it('should give [] for an array whose element read throws', () => {
    const value = ['a'];
    Object.defineProperty(value, 1, {
      enumerable: true,
      get: () => {
        throw new Error('boom');
      },
    });
    expect(toClassList(value)).toEqual([]);
  });

  it('should give [] for a Proxy whose ownKeys throws', () => {
    const value = new Proxy(
      {},
      {
        ownKeys: () => {
          throw new Error('boom');
        },
      }
    );
    expect(toClassList(value)).toEqual([]);
  });
});

describe('toStyleMap', () => {

  // Phase 18's plan, S 3.6, Q50 to Q52 and P10. The allow-list is the only
  // restriction a style map passes through: a key is matched as written.

  it('should keep a string value of an allowed key as it is', () => {
    expect(toStyleMap({ color: 'red' }, ['color'])).toEqual({ color: 'red' });
  });

  it('should drop a key the allow-list does not hold', () => {
    expect(toStyleMap({ color: 'red', width: '1px' }, ['color'])).toEqual({ color: 'red' });
  });

  it('should match a key exactly, so Color does not match color', () => {
    expect(toStyleMap({ Color: 'red' }, ['color'])).toEqual({});
  });

  it('should match a key exactly, so backgroundColor does not match background-color', () => {
    expect(toStyleMap({ backgroundColor: 'red' }, ['background-color'])).toEqual({});
  });

  it('should turn a number into String(value), with no unit', () => {
    expect(
      toStyleMap({ width: 12, opacity: 0.5, 'z-index': 0 }, ['width', 'opacity', 'z-index'])
    ).toEqual({ width: '12', opacity: '0.5', 'z-index': '0' });
  });

  it('should drop a key whose value is a boolean, an object, null or undefined', () => {
    expect(
      toStyleMap({ a: true, b: {}, c: null, d: undefined, e: ['x'], f: 'ok' }, [
        'a',
        'b',
        'c',
        'd',
        'e',
        'f',
      ])
    ).toEqual({ f: 'ok' });
  });

  it('should give {} with no allow-list', () => {
    expect(toStyleMap({ color: 'red' })).toEqual({});
    expect(toStyleMap({ color: 'red' }, undefined)).toEqual({});
  });

  it('should give {} with an empty allow-list', () => {
    expect(toStyleMap({ color: 'red' }, [])).toEqual({});
  });

  it('should give {} with an allow-list that is not an array', () => {
    // A string's `includes` matches a substring: `col` is in `'color'`.
    expect(toStyleMap({ col: 'x' }, 'color' as unknown as readonly string[])).toEqual({});
  });

  it('should give {} for anything but a non-array object, a function among them', () => {
    expect(toStyleMap('color: red', ['color'])).toEqual({});
    expect(toStyleMap(['red'], ['0'])).toEqual({});
    expect(toStyleMap(null, ['color'])).toEqual({});
    expect(toStyleMap(undefined, ['color'])).toEqual({});
    expect(toStyleMap(5, ['color'])).toEqual({});
    expect(toStyleMap(Object.assign(() => 0, { color: 'red' }), ['color'])).toEqual({});
  });

  it('should return a new plain object', () => {
    const value = { color: 'red' };
    const map = toStyleMap(value, ['color']);
    expect(map).not.toBe(value);
    expect(Object.getPrototypeOf(map)).toBe(Object.prototype);
  });

  it('should give {} for an object whose getter on an allowed key throws', () => {
    const value = {
      color: 'red',
      get width(): string {
        throw new Error('boom');
      },
    };
    expect(toStyleMap(value, ['color', 'width'])).toEqual({});
  });

  it('should give {} for a Proxy whose ownKeys throws', () => {
    const value = new Proxy(
      {},
      {
        ownKeys: () => {
          throw new Error('boom');
        },
      }
    );
    expect(toStyleMap(value, ['color'])).toEqual({});
  });
});
