import { TestBed } from '@angular/core/testing';
import { EvalService } from './eval.service';
import { clearPropertyLookupCache } from '../../internal/visitors/property-lookup-cache';

/**
 * Regression cover for GHSA-pj3p-xpg7-h7gw, reported against the sibling
 * project `@zvenigora/jse-eval` (<= 1.10.0, fixed in 1.10.1).
 *
 * There, the blocklist was the regex `/^__proto__|prototype|constructor$/`.
 * Two defects: no `i` flag, so `x.CONSTRUCTOR` was not matched; and the
 * alternation groups as `(^__proto__)|(prototype)|(constructor$)`, so it both
 * over-blocks names that merely contain a fragment and under-blocks names that
 * merely end with one. The case-insensitive fallback lookup then resolved the
 * unmatched `CONSTRUCTOR` back to the real `constructor`, reaching
 * `Function` and arbitrary execution.
 *
 * ng-eval does not share the defect. `isDangerousProperty` is an exact-match
 * Set rather than a regex, so the grouping flaw cannot arise; and under
 * `caseInsensitive` the member visitor re-checks the key the lookup actually
 * *matched* - `member-expression.ts`'s `isDangerousProperty(foundKey)` - not
 * only the key as it was written. That second check is the load-bearing one:
 * neuter it and `x.CONSTRUCTOR` yields `Object` again. These specs pin it.
 *
 * The cache is cleared per test so that each case starts cold. Up to 0.11.0
 * `getCachedCaseInsensitiveProperty` keyed on object *shape*, so a lookup from
 * a neighbouring spec could answer this one's - and a colliding entry turned
 * these refusals into a silent `undefined` (`docs/backlog-retired.md` A31),
 * which the last block pins.
 */
describe('EvalService - case-variant property guard (GHSA-pj3p-xpg7-h7gw)', () => {
  let service: EvalService;

  const BLOCKED = /Access to dangerous property .* is blocked for security reasons/;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(EvalService);
    clearPropertyLookupCache();
  });

  afterEach(() => {
    clearPropertyLookupCache();
  });

  describe('the advisory chain, caseInsensitive: true', () => {
    it('should block the reported proof-of-concept expression', () => {
      const expr = 'x.CONSTRUCTOR.CONSTRUCTOR("return process")()'
        + '.mainModule.require("child_process").execSync("id").toString()';

      expect(() => {
        service.simpleEval(expr, { x: {} }, { caseInsensitive: true });
      }).toThrow(BLOCKED);
    });

    it('should block the first hop, so no constructor reference ever escapes', () => {
      // The chain is only exploitable because hop 1 hands back `Object`. This
      // asserts on the returned value and not merely on "it throws", so a
      // future change that lets the read succeed silently is still caught.
      let value: unknown = 'not evaluated';

      expect(() => {
        value = service.simpleEval('x.CONSTRUCTOR', { x: {} }, { caseInsensitive: true });
      }).toThrow(BLOCKED);

      expect(value).toBe('not evaluated');
      expect(value).not.toBe(Object);
    });

    it('should block every case spelling of the first hop', () => {
      const spellings = ['CONSTRUCTOR', 'CoNsTrUcToR', 'Constructor', 'consTRUCTor'];

      spellings.forEach(spelling => {
        clearPropertyLookupCache();
        expect(() => {
          service.simpleEval(`x.${spelling}`, { x: {} }, { caseInsensitive: true });
        }).toThrow(BLOCKED);
      });
    });

    it('should block case variants reached through a computed member', () => {
      expect(() => {
        service.simpleEval('x["CONSTRUCTOR"]', { x: {} }, { caseInsensitive: true });
      }).toThrow(BLOCKED);

      // The key is produced at runtime, so no static check on the source text
      // could catch this one.
      expect(() => {
        service.simpleEval('x[k.toUpperCase()]', { x: {}, k: 'constructor' }, { caseInsensitive: true });
      }).toThrow(BLOCKED);
    });

    it('should block case variants of every blocklisted name reachable on Object.prototype', () => {
      // `prototype` is absent: it is not an own name of Object.prototype, so
      // no case-insensitive lookup resolves to it. It is covered separately
      // below, on a function receiver.
      const names = [
        '__proto__',
        'constructor',
        '__defineGetter__',
        '__defineSetter__',
        '__lookupGetter__',
        '__lookupSetter__',
        'hasOwnProperty',
        'isPrototypeOf',
        'propertyIsEnumerable',
        'toString',
        'valueOf',
        'toLocaleString'
      ];

      names.forEach(name => {
        clearPropertyLookupCache();
        expect(() => {
          service.simpleEval(`x.${name.toUpperCase()}`, { x: {} }, { caseInsensitive: true });
        }).toThrow(BLOCKED);
      });
    });

    it('should block `prototype` on a function receiver, and not resolve a case variant to it', () => {
      const fn = function named() { /* empty for testing */ };

      expect(() => {
        service.simpleEval('fn.prototype', { fn }, { caseInsensitive: true });
      }).toThrow(BLOCKED);

      // Functions are not `typeof 'object'`, so the case-insensitive lookup
      // does not run for them at all and the variant simply misses.
      const value = service.simpleEval('fn.PROTOTYPE', { fn }, { caseInsensitive: true });
      expect(value).toBeUndefined();
    });
  });

  describe('the advisory chain, caseInsensitive: false', () => {
    it('should not resolve a case variant, since no case correction runs', () => {
      const value = service.simpleEval('x.CONSTRUCTOR', { x: {} }, { caseInsensitive: false });

      expect(value).toBeUndefined();
      expect(value).not.toBe(Object);
    });

    it('should still block the exact spelling', () => {
      expect(() => {
        service.simpleEval('x.constructor', { x: {} }, { caseInsensitive: false });
      }).toThrow(BLOCKED);
    });
  });

  describe('the advisory\'s secondary finding: alternation grouping', () => {
    it('should not over-block names that merely contain a blocklisted fragment', () => {
      // jse-eval's ungrouped `|prototype|` matched anywhere in the name, so
      // these were refused. An exact-match Set cannot make that mistake -
      // the fixture holds real values so a silent `undefined` cannot pass.
      const context = {
        x: {
          myconstructor: 'a',
          prototypeFoo: 'b',
          fooPrototype: 'c',
          constructorFoo: 'd',
          proto__: 'e'
        }
      };

      [false, true].forEach(caseInsensitive => {
        clearPropertyLookupCache();
        expect(service.simpleEval('x.myconstructor', context, { caseInsensitive })).toBe('a');
        expect(service.simpleEval('x.prototypeFoo', context, { caseInsensitive })).toBe('b');
        expect(service.simpleEval('x.fooPrototype', context, { caseInsensitive })).toBe('c');
        expect(service.simpleEval('x.constructorFoo', context, { caseInsensitive })).toBe('d');
        expect(service.simpleEval('x.proto__', context, { caseInsensitive })).toBe('e');
      });
    });

    it('should block on the resolved key rather than on the lowercased source key', () => {
      // A caller's own data legitimately named CONSTRUCTOR resolves to itself,
      // because the guard tests the key the lookup matched. A guard that
      // instead lowercased the source spelling and tested that would refuse
      // this read - the over-blocking half of the advisory's grouping defect.
      const context = { y: Object.assign(Object.create(null), { CONSTRUCTOR: 'own-value' }) };

      expect(service.simpleEval('y.CONSTRUCTOR', context, { caseInsensitive: true })).toBe('own-value');
    });
  });

  // `docs/backlog-retired.md` A33. The first read leaves a cached miss among
  // the object's own names; an own blocked name then takes a deleted key's
  // place, so the own-key count is unchanged. On a plain object the variant of
  // `constructor` resolves to the prototype's before the swap and to the
  // object's own after it, and both are refused on the key the lookup matched.
  // A blocked name that is not an own name of the immediate prototype -
  // `prototype` on a plain object, `constructor` on a null-prototype one - is
  // found only by the own-name scan, so up to 0.15.0 a stale miss read it as
  // `undefined` and wrote a sibling key.
  describe('after an own key is swapped in at the same count, caseInsensitive: true', () => {
    const blocked = (name: string): string => `Access to dangerous property "${name}" is blocked for security reasons`;

    const swapIn = (y: Record<string, unknown>, name: string): void => {
      delete y['a'];
      Object.defineProperty(y, name, { value: 7, enumerable: true, writable: true, configurable: true });
    };

    it('should refuse a read of the variant before and after the swap', () => {
      const y: Record<string, unknown> = { a: 1, b: 2 };

      expect(() => service.simpleEval('y.CONSTRUCTOR', { y }, { caseInsensitive: true })).toThrow(blocked('constructor'));
      swapIn(y, 'constructor');
      expect(() => service.simpleEval('y.CONSTRUCTOR', { y }, { caseInsensitive: true })).toThrow(blocked('constructor'));
    });

    it('should refuse a write through the variant after the swap', () => {
      const y: Record<string, unknown> = { a: 1, b: 2 };

      expect(() => service.simpleEval('y.CONSTRUCTOR', { y }, { caseInsensitive: true })).toThrow(blocked('constructor'));
      swapIn(y, 'constructor');
      expect(() => service.simpleEval('y.CONSTRUCTOR = 1', { y }, { caseInsensitive: true })).toThrow(blocked('constructor'));
      expect(y['constructor']).toBe(7);
    });

    // Read and write each get their own object: a write first would leave the
    // read a cached hit, and on the unfixed code its sibling key changes the
    // count, so the read would re-scan and be refused either way.
    it('should refuse a read of an own `prototype` swapped in, which the prototype does not hold, after a cached miss', () => {
      const y: Record<string, unknown> = { a: 1, b: 2 };

      expect(service.simpleEval('y.PROTOTYPE', { y }, { caseInsensitive: true })).toBeUndefined();
      swapIn(y, 'prototype');
      expect(() => service.simpleEval('y.PROTOTYPE', { y }, { caseInsensitive: true })).toThrow(blocked('prototype'));
      expect(Object.keys(y)).toEqual(['b', 'prototype']);
      expect(y['prototype']).toBe(7);
    });

    it('should refuse a write to an own `prototype` swapped in, which the prototype does not hold, after a cached miss', () => {
      const y: Record<string, unknown> = { a: 1, b: 2 };

      expect(service.simpleEval('y.PROTOTYPE', { y }, { caseInsensitive: true })).toBeUndefined();
      swapIn(y, 'prototype');
      expect(() => service.simpleEval('y.PROTOTYPE = 1', { y }, { caseInsensitive: true })).toThrow(blocked('prototype'));
      expect(Object.keys(y)).toEqual(['b', 'prototype']);
      expect(y['prototype']).toBe(7);
    });

    it('should refuse a read of an own `constructor` swapped into a null-prototype object, after a cached miss', () => {
      const y: Record<string, unknown> = Object.assign(Object.create(null), { a: 1, b: 2 });

      expect(service.simpleEval('y.CONSTRUCTOR', { y }, { caseInsensitive: true })).toBeUndefined();
      swapIn(y, 'constructor');
      expect(() => service.simpleEval('y.CONSTRUCTOR', { y }, { caseInsensitive: true })).toThrow(blocked('constructor'));
      expect(Object.keys(y)).toEqual(['b', 'constructor']);
      expect(y['constructor']).toBe(7);
    });

    it('should refuse a write to an own `constructor` swapped into a null-prototype object, after a cached miss', () => {
      const y: Record<string, unknown> = Object.assign(Object.create(null), { a: 1, b: 2 });

      expect(service.simpleEval('y.CONSTRUCTOR', { y }, { caseInsensitive: true })).toBeUndefined();
      swapIn(y, 'constructor');
      expect(() => service.simpleEval('y.CONSTRUCTOR = 1', { y }, { caseInsensitive: true })).toThrow(blocked('constructor'));
      expect(Object.keys(y)).toEqual(['b', 'constructor']);
      expect(y['constructor']).toBe(7);
    });
  });

  // `docs/backlog-retired.md` A54. The first read finds the only own name that
  // matches, a case variant of a blocked one, which is data. A blocked own name
  // is then added, and the variant deleted and added back, so the blocked name
  // comes first in the object's own order and the variant is still an own name.
  // Up to 0.16.3 the found key was remembered, and the later lookup answered
  // it with no scan, where a fresh object of that order is refused.
  describe('after a blocked own name comes to stand before the name found, caseInsensitive: true', () => {
    const blocked = (name: string): string => `Access to dangerous property "${name}" is blocked for security reasons`;
    const ci = { caseInsensitive: true };

    const reorder = (y: Record<string, unknown>, variant: string, name: string): void => {
      Object.defineProperty(y, name, { value: 7, enumerable: true, writable: true, configurable: true });
      delete y[variant];
      y[variant] = 1;
    };

    const plain = (): Record<string, unknown> => ({});
    const bare = (): Record<string, unknown> => Object.create(null);

    it.each([
      ['y.PROTOTYPE', 'Prototype', 'prototype', 'a plain object', plain],
      ['y.PROTOTYPE = 2', 'Prototype', 'prototype', 'a plain object', plain],
      ['y.PROTOTYPE += 2', 'Prototype', 'prototype', 'a plain object', plain],
      ['y.PROTOTYPE++', 'Prototype', 'prototype', 'a plain object', plain],
      ['y["PROTOTYPE"] = 2', 'Prototype', 'prototype', 'a plain object', plain],
      ['y.CONSTRUCTOR', 'Constructor', 'constructor', 'a plain object', plain],
      ['y.CONSTRUCTOR', 'Constructor', 'constructor', 'a null-prototype object', bare],
      ['y.CONSTRUCTOR = 2', 'Constructor', 'constructor', 'a null-prototype object', bare],
      ['y.CONSTRUCTOR += 2', 'Constructor', 'constructor', 'a null-prototype object', bare],
    ] as const)('should refuse `%s` once `%s` stands behind an own `%s`, over %s', (expression, variant, name, _shape, build) => {
      const y = build();
      y[variant] = 1;

      expect(service.simpleEval(`y.${name.toUpperCase()}`, { y }, ci)).toBe(1);
      reorder(y, variant, name);
      expect(() => service.simpleEval(expression, { y }, ci)).toThrow(blocked(name));
      expect(Object.keys(y)).toEqual([name, variant]);
      expect(y[name]).toBe(7);
      expect(y[variant]).toBe(1);
    });

    // The own-name scan compares with `localeCompare` at base sensitivity,
    // which ignores these characters.
    it.each([
      ['an accent', 'pr\u00f6totype'],
      ['a control character', 'proto\u0000type'],
    ])('should refuse a computed key that matches the blocked name but for %s', (_what, key) => {
      const y: Record<string, unknown> = { [key]: 1 };

      expect(service.simpleEval('y[k]', { y, k: key }, ci)).toBe(1);
      reorder(y, key, 'prototype');
      expect(() => service.simpleEval('y[k]', { y, k: key }, ci)).toThrow(blocked('prototype'));
      expect(y['prototype']).toBe(7);
    });
  });

  // `docs/backlog-retired.md` A31. Each row first reads the variant as data,
  // from an object holding that exact spelling - the case above - and then from
  // a second object with the same key count and the same first five names. Up
  // to 0.11.0 the second read was answered from the first object's entry: the
  // other object's spelling, not a blocked name, so the re-check passed it and
  // the read returned `undefined` instead of being refused.
  describe('after a colliding cache entry, caseInsensitive: true', () => {
    // Fifteen: `CONSTRUCTOR` is both an upper-cased name and a spelling.
    const variants = [...new Set([
      ...[
        '__proto__',
        'constructor',
        '__defineGetter__',
        '__defineSetter__',
        '__lookupGetter__',
        '__lookupSetter__',
        'hasOwnProperty',
        'isPrototypeOf',
        'propertyIsEnumerable',
        'toString',
        'valueOf',
        'toLocaleString'
      ].map(name => name.toUpperCase()),
      'CONSTRUCTOR',
      'CoNsTrUcToR',
      'Constructor',
      'consTRUCTor'
    ])];

    it('should cover fifteen spellings', () => {
      expect(variants.length).toBe(15);
    });

    it.each(variants)('should still refuse x.%s', (variant) => {
      const shared = { a: 1, b: 1, c: 1, d: 1, e: 1 };

      expect(service.simpleEval(`p.${variant}`,
        { p: { ...shared, [variant]: 'own-value' } }, { caseInsensitive: true })).toBe('own-value');

      expect(() => {
        service.simpleEval(`x.${variant}`, { x: { ...shared, f: 1 } }, { caseInsensitive: true });
      }).toThrow(BLOCKED);
    });
  });
});
