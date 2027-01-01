/**
 * Coerces an expression's result to the boolean a `visible` rule needs.
 *
 * **JavaScript truthiness, and nothing cleverer** (plan S 3.6). A rule author
 * writing `visible: "country === 'US'"` gets a boolean already; the coercion
 * exists for the ones who write `visible: "country"`.
 *
 * `undefined` is therefore the load-bearing input rather than an edge case.
 * An *empty* field and a *missing* field are indistinguishable here - S 3.4.3:
 * a field key bound to `undefined` is treated as absent, and an empty
 * `FormControl` is the common case - so both arrive as `undefined`, and both
 * mean "not visible".
 *
 * The string `'false'` is **visible**, because it is a non-empty string. That
 * is truthiness rather than parsing, and it is the answer a form-builder UI
 * storing every value as a string will hit. Documented in the README rather
 * than special-cased: a coercion that parsed `'false'` would then owe an
 * answer for `'no'`, `'0'` and `'off'`, none of which JavaScript has one for.
 *
 * Both adapters call this, which is why it is in the core: `/reactive` and
 * `/signals` differ in how they schedule the recompute and not in what the
 * result means (S 3.4.5).
 *
 * @param value - Whatever the expression evaluated to.
 * @returns `true` when the value is truthy.
 */
export const toVisible = (value: unknown): boolean => !!value;

/**
 * Coerces an expression's result to the string a `text` rule needs.
 *
 * `String(value)`, with `null` and `undefined` mapping to `''` (plan S 3.6).
 * Those two are the carve-out and the only one: rendering the literal text
 * `undefined` into a label is the failure this rule exists to prevent, and it
 * is what a bare `String(value)` would do for the most ordinary input a form
 * has - the empty control of S 3.4.3.
 *
 * Every *other* falsy value stringifies normally: `0` is `'0'` and `false` is
 * `'false'`. Mapping all falsy values to `''` would be the obvious way to
 * write this rule wrongly, and it would blank a field whose value is
 * legitimately zero.
 *
 * **It throws what `String` throws**: a `TypeError` for an object that has no way
 * to a primitive, `Object.create(null)` or `{ "toString": "x" }` from JSON.
 * `toClassList` and `toStyleMap` never throw, and this one does not hide it: both
 * adapters convert a rule's value inside its `onError`, so it is a failure of
 * the rule (`docs/backlog-retired.md` D16).
 *
 * @param value - Whatever the expression evaluated to.
 * @returns The value as a string, or `''` when it is `null` or `undefined`.
 */
export const toText = (value: unknown): string =>
  value === null || value === undefined ? '' : String(value);

/** HTML's ASCII whitespace: TAB, LF, FF, CR and space. */
const CLASS_NAME_SEPARATOR = /[\t\n\f\r ]+/;

const splitClassNames = (text: string): readonly string[] =>
  text.split(CLASS_NAME_SEPARATOR).filter((name) => name !== '');

const readClassNames = (value: unknown): readonly string[] => {
  if (typeof value === 'string') {
    return splitClassNames(value);
  }
  const texts: string[] = [];
  if (Array.isArray(value)) {
    for (const element of value as readonly unknown[]) {
      if (typeof element !== 'string') {
        return [];
      }
      texts.push(element);
    }
  } else if (typeof value === 'object' && value !== null) {
    const record = value as Readonly<Record<string, unknown>>;
    for (const key of Object.keys(record)) {
      if (toVisible(record[key])) {
        texts.push(key);
      }
    }
  } else {
    return [];
  }
  return texts.flatMap(splitClassNames);
};

/**
 * Coerces an expression's result to the class names a `class` rule needs.
 *
 * A string is split on HTML's ASCII whitespace, which is TAB, LF, FF, CR and
 * space, and empty names are dropped; any other character, a vertical tab or a
 * no-break space among them, is part of a name. An array of strings has each
 * element split the same way, and an array holding anything else gives `[]`.
 * An object that is neither an array nor a function gives its own enumerable
 * string keys whose value `toVisible` reads as true, each split the same way.
 * Every other value, `null`, `undefined` and a function among them, gives `[]`.
 *
 * Each name appears once, in the order it first appears. It never throws: a
 * value whose read throws, a getter's or a `Proxy`'s, gives `[]`.
 *
 * @param value - Whatever the expression evaluated to.
 * @returns A new array of class names.
 */
export const toClassList = (value: unknown): readonly string[] => {
  try {
    return [...new Set(readClassNames(value))];
  } catch {
    return [];
  }
};

/**
 * Coerces an expression's result to the style map a `style` rule needs.
 *
 * An object that is neither an array nor a function gives its own enumerable
 * string keys that `allowed` holds, matched exactly, so `Color` does not match
 * `color` and `backgroundColor` does not match `background-color`. A string
 * value is kept as it is, a number becomes `String(value)` with no unit added,
 * and any other value drops its key. Every other value, a function among them,
 * gives `{}`, and so does an `allowed` that is absent, empty or not an array.
 *
 * It never throws: a read that throws, a getter's on a key `allowed` holds or a
 * `Proxy`'s, gives `{}`.
 *
 * @param value - Whatever the expression evaluated to.
 * @param allowed - The style property names the map may hold.
 * @returns A new plain object.
 */
export const toStyleMap = (
  value: unknown,
  allowed?: readonly string[]
): Readonly<Record<string, string>> => {
  try {
    if (
      !Array.isArray(allowed) ||
      typeof value !== 'object' ||
      value === null ||
      Array.isArray(value)
    ) {
      return {};
    }
    const record = value as Readonly<Record<string, unknown>>;
    const entries: [string, string][] = [];
    for (const key of Object.keys(record)) {
      if (!allowed.includes(key)) {
        continue;
      }
      const property = record[key];
      if (typeof property === 'string') {
        entries.push([key, property]);
      } else if (typeof property === 'number') {
        entries.push([key, String(property)]);
      }
    }
    return Object.fromEntries(entries);
  } catch {
    return {};
  }
};
