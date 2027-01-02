import * as fs from 'fs';
import * as path from 'path';
import { Component, Injectable, Injector, OnDestroy, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { provideColonIdentifiers } from '@zvenigora/ng-eval-core';
// Through the published specifier, which is legal from *this* folder only for
// the core: `@nx/enforce-module-boundaries` exempts a self-import that crosses
// entry points and rejects one that does not. So the core symbols below
// appear here exactly as a consumer writes them, and the `/reactive` ones
// cannot - see the note on `../public-api` below.
import {
  FieldTemplateOptions,
  applyErrorPolicy,
  toClassList,
  toStyleMap,
  toText,
  toVisible,
} from '@zvenigora/ng-eval-forms';
// Not on the core's allowed import list, and legal here for the reason
// `field-schema.spec.ts` records: plan S 5's list governs `src/lib/` and
// `reactive/src/lib/`, explicitly not specs. Load-bearing rather than
// convenient - the README names this type, so a bare `toThrow()` would assert
// less than the sentence it gates.
import { SignalContextWriteError } from '@zvenigora/ng-eval-signals';
import {
  FieldSchema,
  FormBinding,
  bindFieldProperties,
} from '../public-api';

/**
 * The ` ```ts ` fences in `modules/eval-forms/README.md`'s shared and
 * `/reactive` sections: from `## How it fits together`, the first of the
 * sections both adapters share, up to, not including,
 * `## Signal Forms — /signals`.
 */
const README_REACTIVE_TS_BLOCKS = 17;

/** The ` ```ts ` fences in `docs/forms/worked-example.md`. */
const WORKED_EXAMPLE_TS_BLOCKS = 11;

/**
 * Executes the snippets in `modules/eval-forms/README.md` and
 * `docs/forms/worked-example.md`.
 *
 * **Why this exists.** Phase 1's step 5 found two documented snippets that did
 * not run as printed and Phase 3 found three more; all five had shipped because
 * nothing executed them. Executing the examples by hand, the review practice
 * `docs/backlog-retired.md` F3 left in place and F4 records, is the practice
 * that missed them, five times, so this step promotes it to a gate for this
 * package.
 *
 * **What it is not.** It reads the markdown only to count the blocks in its
 * two scopes, in the last case below (`docs/backlog.md` F13). Nothing connects
 * these cases to the blocks they name except a human keeping them in step, so
 * this is strictly **narrower** than the documented-symbol drift gate
 * (`docs/backlog-retired.md` F3), which reads the README's imports and would
 * catch a symbol renamed out from under a README. The two are not substitutes
 * and neither supersedes
 * the other: that one gates *what the README says*, this one gates *whether
 * what it says runs*.
 *
 * **Coverage, `README_REACTIVE_TS_BLOCKS`**: the README's ` ```ts ` blocks
 * in its shared and `/reactive` sections, from `## How it fits together` up
 * to, not including, `## Signal Forms — /signals`. The shared sections come
 * first; two of them hold blocks, `## Coercion` and `## When a rule fails`,
 * and those blocks live here rather than under `src/lib/` because a spec
 * there could not import `bindFieldProperties` to sit beside them.
 * `## The template option` and `## Rows of an array` hold none.
 *
 * Executed here, in document order:
 *
 * 1. `## Coercion`, the `toVisible` block.
 * 2. `## Coercion`, the `toText` block.
 * 3. `### Class names`, the `toClassList` block - Phase 18 step 7.
 * 4. `### Style maps`, the `toStyleMap` block - Phase 18 step 7.
 * 5. `## When a rule fails`, the `applyErrorPolicy` block - two cases
 *    (`docs/backlog.md` D10).
 * 6. `## Quick start`, both blocks - **one case**; the second reads the
 *    binding the first builds.
 * 7. `## Template, class and style`, its two blocks, a case each - Phase 18
 *    step 7.
 * 8. `## The rows of a FormArray` - Phase 21 step 6. Its `html` block is
 *    rendered too, in a case of its own.
 * 9. `### Colon-joined names`, under the root providers it declares - Phase 9
 *    step 7.
 * 10. `### {emitEvent: false} freezes a value`.
 * 11. `### The key set is not reactive`.
 *
 * Executed by `signals/src/lib/readme-examples.spec.ts` instead, and this
 * sentence exists because the file's location would otherwise imply it is
 * here (Phase 6 step 7, plan revision 19 item 2):
 *
 * - `### Expressions are validated too` - `visible: "constructor"` refused at
 *   bind time - paired in one case with the `/signals` registration that
 *   throws on the same authored string. The claim is that the two entry
 *   points agree, so the pair is the assertion: split across two files,
 *   either half could drift without the pair failing. (Up to 0.2.x the
 *   section was `### Expressions are not validated`, and the pair asserted
 *   that they disagreed.)
 *
 * Not covered:
 *
 * - `## The field schema`'s `interface FieldSchema` declaration, which does
 *   not execute; a transcription that padded it into something that did would
 *   be asserting against code the README does not contain.
 * - `## Lifetime`'s block, a fragment: `schema` and `form` are free and `// …`
 *   elides the program. What it says - `destroy()` releases the binding, and
 *   is idempotent - is executed by the Quick start case and by the worked
 *   example's S 8, not by a transcription of this block.
 *
 * **Coverage, `WORKED_EXAMPLE_TS_BLOCKS`**: every ` ```ts ` block in
 * `docs/forms/worked-example.md`, all executed. S 1's form runs as
 * constructed inside S 3's service, which is where the document says it is
 * built; S 2's schema is transcribed verbatim; S 3 is the service; and the
 * eight blocks of SS 4-8 run as one program in one case.
 *
 * **Out of scope for both counts**: the README's intro block, above its first
 * `##`; `## Versions`' `json` block; the `sh` blocks; and the `html` template
 * blocks in both files, which are counted by neither constant because they are
 * not ` ```ts `. What is gated is the count. Which case covers which block, the
 * lists above, is still kept in step by hand.
 *
 * **What this file supplies that the documents do not print**, listed in full
 * because F3's rejection of transcribed snippets turns on exactly this -
 * "anyone turning those fragments into a runnable test declares the
 * missing bindings without noticing":
 *
 * 1. `injector`. Every documented block that binds uses a free `injector`; the
 *    documents say in prose that it is the one the surrounding service
 *    injected, and this file takes it from `TestBed`.
 * 2. The `form` / `binding` handles in the worked example's SS 4-8, which the
 *    document introduces as members of its service and then refers to bare.
 *    Taken from the service here, which is what the document's own S 4 note
 *    says they are.
 * 3. The import specifier, below.
 * 4. `SignalContextWriteError`'s binding, in the `applyErrorPolicy` case. The
 *    README's block names the class's package in a **comment** rather than
 *    printing an import for it, because an import line from another package's
 *    specifier is scanned by no gate - `docs/backlog.md` F11 - so this file
 *    supplies the import from `@zvenigora/ng-eval-signals` instead. The block
 *    is therefore not runnable exactly as printed, which is the one place in
 *    this file that is true and is why it is listed here.
 * 5. `TestBed`'s providers for `appConfig`. The `### Colon-joined names` block
 *    declares the application's root providers; the case hands the same
 *    object to `TestBed.configureTestingModule`, whose injector is the root
 *    `ParserService` resolves from, as the application's would be - the
 *    substitution `eval-core`'s `readme-examples.spec.ts` makes for its own
 *    block.
 *
 * Nothing else was invented, and where a block *was* a fragment the fix went
 * into the document rather than into this file - the README's two reactivity
 * blocks each declare their own form and binding for that reason. That is the
 * constraint the deviation from the plan's "by hand" exit criterion rests on,
 * and it is a constraint on the documents, not on this spec.
 *
 * **The import deviation.** The documents show
 * `import { … } from '@zvenigora/ng-eval-forms/reactive'`, which is what a
 * consumer writes and what `field-context.spec.ts` proves resolves. From
 * `reactive/src/lib/` that same line is a boundary error, so the imports above
 * read `../public-api` - the same substitution, for the same reason, that
 * `field-schema.spec.ts` records.
 */
describe('documented examples', () => {

  let injector: Injector;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    injector = TestBed.inject(Injector);
  });

  // A real `FormGroup` throughout (plan S 6.1). The index-signature type is
  // the worked example's own, and it is not a test-only convenience: a
  // server-supplied schema implies a control set assembled at runtime, and
  // `addControl` on a group typed from an object literal will not accept a key
  // the literal did not have.
  type DynamicGroup = FormGroup<{ [key: string]: AbstractControl }>;

  describe('README - Quick start', () => {

    @Injectable()
    class OrderFormService implements OnDestroy {
      private readonly injector = inject(Injector);

      readonly form = new FormGroup({
        country: new FormControl('CA'),
        state: new FormControl(''),
      });

      readonly binding = bindFieldProperties(
        [{ name: 'state', visible: "country === 'US'" }],
        this.form,
        { injector: this.injector }
      );

      ngOnDestroy() {
        this.binding.destroy();
      }
    }

    // The outer `beforeEach` has already instantiated the test module by
    // injecting from it, and `configureTestingModule` refuses to run after
    // that. Reset and reconfigure, rather than hoisting the provider into the
    // outer block, so this snippet keeps its own module the way a consumer's
    // application keeps its own.
    beforeEach(() => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [OrderFormService] });
    });

    it('should answer the two values the README prints', () => {
      // Injecting the service is what executes the snippet's shape as well as
      // its values: the binding is built in a *field initializer*, which is an
      // injection context and not a reactive one, so a README recommending
      // "construct it in a service" is checked here rather than only asserted.
      const service = TestBed.inject(OrderFormService);
      const { form, binding } = service;

      expect(binding.fields['state'].visible?.()).toBe(false);

      form.controls.country.setValue('US');

      expect(binding.fields['state'].visible?.()).toBe(true);

      service.ngOnDestroy();
    });

  });

  describe('README - Colon-joined names', () => {

    // The block declares the application's root providers; they are this
    // case's `TestBed` providers, whose injector is the root `ParserService`
    // resolves from (item 5 of the list above). Reset first, as the Quick
    // start does: the outer `beforeEach` has already instantiated the module.
    beforeEach(() => {
      const appConfig = { providers: [provideColonIdentifiers()] };
      TestBed.resetTestingModule();
      TestBed.configureTestingModule(appConfig);
      injector = TestBed.inject(Injector);
    });

    it('should follow a colon-named control under provideColonIdentifiers()', () => {
      const form = new FormGroup({
        'Q1:1': new FormControl(0),
        comments: new FormControl(''),
      });

      const binding = bindFieldProperties(
        [{ name: 'comments', visible: 'Q1:1 == 1' }],
        form,
        { injector }
      );

      // Both reads are load-bearing: `false` alone is what a rule reading a
      // blank would also answer, and only the change says the control was read.
      expect(binding.fields['comments'].visible?.()).toBe(false);
      form.controls['Q1:1'].setValue(1);
      expect(binding.fields['comments'].visible?.()).toBe(true);

      binding.destroy();
    });
  });

  describe('README - A field\'s state', () => {

    it('should answer the two values the README prints', () => {
      const form = new FormGroup({ email: new FormControl('', Validators.required) });

      const binding = bindFieldProperties(
        [{ name: 'email', text: "email$touched && email$invalid ? 'Enter an email address' : ''" }],
        form,
        { injector }
      );

      expect(binding.fields['email'].text?.()).toBe('');

      form.controls.email.markAsTouched();

      expect(binding.fields['email'].text?.()).toBe('Enter an email address');

      binding.destroy();
    });
  });

  describe('README - Coercion', () => {

    it('should answer the toVisible lines', () => {
      expect(toVisible(undefined)).toBe(false);
      expect(toVisible(0)).toBe(false);
      expect(toVisible('false')).toBe(true);
    });

    it('should answer the toText lines', () => {
      expect(toText(null)).toBe('');
      expect(toText(undefined)).toBe('');
      expect(toText(0)).toBe('0');
      expect(toText(false)).toBe('false');
    });

    it('should read false for an empty control, as the README claims', () => {
      // `visible: "promoCode"` on an empty `promoCode` is `false` - the
      // README's sentence about an empty control reading as absent, which is
      // prose there rather than a block, and is the one claim in that section
      // a reader is most likely to rely on.
      const form = new FormGroup({ promoCode: new FormControl('') });

      const binding = bindFieldProperties(
        [{ name: 'promoCode', visible: 'promoCode' }],
        form,
        { injector }
      );

      expect(binding.fields['promoCode'].visible?.()).toBe(false);

      // The discriminating half. `false` on its own is what a mirror that
      // resolved *nothing* would also answer - an empty source, a broken
      // accessor, a key that never opened - so the empty arm alone does not
      // say "empty reads as absent", it says "this is falsy for some reason".
      form.controls.promoCode.setValue('SAVE10');

      expect(binding.fields['promoCode'].visible?.()).toBe(true);

      binding.destroy();
    });

    it('should answer the toClassList lines', () => {
      expect(toClassList('btn  btn-primary')).toEqual(['btn', 'btn-primary']);
      expect(toClassList(['btn', 'btn wide'])).toEqual(['btn', 'wide']);
      expect(toClassList({ btn: true, hidden: 0, 'a b': 1 })).toEqual(['btn', 'a', 'b']);
      expect(toClassList('a\u00a0b')).toEqual(['a\u00a0b']);
      expect(toClassList(['btn', 1])).toEqual([]);
      // The README's ['a', , 'b'], built without a sparse literal, which
      // ESLint's no-sparse-arrays refuses in a spec: index 1 is a hole.
      const holey = new Array<string>(3);
      holey[0] = 'a';
      holey[2] = 'b';
      expect(1 in holey).toBe(false);
      expect(toClassList(holey)).toEqual([]);
      expect(toClassList(null)).toEqual([]);
    });

    it('should read an array through its own Symbol.iterator, as the README says', () => {
      // The README's sentence that an array is read by iterating it: the hole
      // in the block above is one half, and an array whose own iterator
      // yields another name is the other. An index loop would give
      // ['a', 'b'] here.
      const names = ['a', 'b'];
      Object.defineProperty(names, Symbol.iterator, {
        value: function* () {
          yield 'c';
        },
      });

      expect(toClassList(names)).toEqual(['c']);
    });

    it('should answer the toStyleMap lines', () => {
      const allowed = ['color', 'font-weight'];

      expect(toStyleMap({ color: 'red', 'font-weight': 700 }, allowed)).toEqual({
        color: 'red',
        'font-weight': '700',
      });
      expect(toStyleMap({ color: 'red', position: 'fixed' }, allowed)).toEqual({ color: 'red' });
      expect(toStyleMap({ Color: 'red', fontWeight: 700 }, allowed)).toEqual({});
      expect(toStyleMap({ color: true }, allowed)).toEqual({});
      expect(toStyleMap('color: red', allowed)).toEqual({});
      expect(toStyleMap({ color: 'red' })).toEqual({});
    });
  });

  describe('README - Reactivity', () => {

    it('should go stale under emitEvent false and recover on invalidate', () => {
      const form = new FormGroup({ country: new FormControl('CA') });

      const binding = bindFieldProperties(
        [{ name: 'country', text: 'country' }],
        form,
        { injector }
      );

      // The first read is load-bearing and the README's block omitted it in
      // its first draft: a `computed()` that has never been read has nothing
      // cached, so a *first* read after the suppressed write returns the new
      // value and the snippet's "stale" comment was false as printed. Found by
      // running it, which is this file's whole purpose.
      expect(binding.fields['country'].text?.()).toBe('CA');

      form.controls.country.setValue('US', { emitEvent: false });

      expect(binding.fields['country'].text?.()).toBe('CA');

      binding.fields['country'].text?.invalidate();

      expect(binding.fields['country'].text?.()).toBe('US');

      binding.destroy();
    });

    it('should need invalidate to see a removed key', () => {
      const form: DynamicGroup = new FormGroup<{ [key: string]: AbstractControl }>({
        age: new FormControl(30),
      });

      const binding = bindFieldProperties(
        [{ name: 'age', text: 'age' }],
        form,
        { injector }
      );

      expect(binding.fields['age'].text?.()).toBe('30');

      form.removeControl('age');

      expect(binding.fields['age'].text?.()).toBe('30');

      binding.fields['age'].text?.invalidate();

      expect(binding.fields['age'].text?.()).toBe('');

      binding.destroy();
    });
  });

  describe('README - When a rule fails', () => {

    // The `applyErrorPolicy` block (docs/backlog.md D10). It lives in this file
    // rather than under `signals/` for the reason the two `Coercion` cases do:
    // `applyErrorPolicy` is the shared core's surface, and this spec already
    // reaches it through the published specifier.
    it('should answer the applyErrorPolicy lines', () => {
      const boom = () => { throw new Error('bad rule'); };

      expect(applyErrorPolicy(boom)).toBeUndefined();
      expect(applyErrorPolicy(boom, 'undefined')).toBeUndefined();
      expect(applyErrorPolicy(boom, () => '—')).toBe('—');
      expect(() => applyErrorPolicy(boom, 'throw')).toThrow('bad rule');
      expect(applyErrorPolicy(() => 'fine')).toBe('fine');
    });

    it('should rethrow a write violation from applyErrorPolicy whatever the policy says', () => {
      // The block's last two lines, and the half a reader would not predict:
      // every other failure is policed, this one is not. `'undefined'` is the
      // policy that would otherwise swallow it.
      const write = () => {
        throw new SignalContextWriteError('country', 'country = "CA"');
      };

      expect(() => applyErrorPolicy(write, 'undefined')).toThrow(
        SignalContextWriteError
      );
    });

    it('should throw from the bind itself for an expression that does not parse', () => {
      const form = new FormGroup({ country: new FormControl('CA') });

      // Matched rather than bare: a bare `toThrow()` would also pass on a
      // schema-validation rejection, which is a different documented rule and
      // a different section of the README.
      expect(() =>
        bindFieldProperties(
          [{ name: 'country', visible: 'country ===' }],
          form,
          { injector }
        )
      ).toThrow(/Unexpected|Unterminated|SyntaxError/);
    });

    it('should throw from the bind for an expression that does not parse under a function policy too (docs/backlog-retired.md F29)', () => {
      // The README's "whatever the policy": a function policy is the other one
      // that swallows an error, and `'throw'` would pass however the bind
      // parsed. The compile runs in `createEvalSignal`, outside the policy.
      const form = new FormGroup({ country: new FormControl('CA') });

      expect(() =>
        bindFieldProperties(
          [{ name: 'country', visible: 'country ===' }],
          form,
          { injector, onError: () => 'handled' }
        )
      ).toThrow('Unexpected token (1:11)');
    });

    it('should throw a write violation in the default mode', () => {
      const form = new FormGroup({ country: new FormControl('CA') });

      const binding = bindFieldProperties(
        [{ name: 'country', text: 'country = 5' }],
        form,
        { injector }
      );

      // The README names the type, so the type is what is asserted: a bare
      // `toThrow()` here would be satisfied by the ordinary error policy
      // failing to swallow anything at all.
      expect(() => binding.fields['country'].text?.())
        .toThrow(SignalContextWriteError);

      binding.destroy();
    });
  });

  describe('README - The field schema', () => {

    it('should reject a field name off Object.prototype', () => {
      const form = new FormGroup({ country: new FormControl('CA') });

      expect(() =>
        bindFieldProperties(
          [{ name: 'constructor', visible: 'country' }],
          form,
          { injector }
        )
      ).toThrow(/Object\.prototype/);
    });

    it('should accept a field that names no control, resolving it to undefined', () => {
      const form = new FormGroup({ country: new FormControl('CA') });

      // The rule *names* the missing field, which is what the README's claim is
      // about. Asserting only that `fields['state']` exists would pass against
      // any schema entry at all - the record is written unconditionally.
      const binding = bindFieldProperties(
        [{ name: 'state', visible: 'state', text: 'state' }],
        form,
        { injector }
      );

      expect(binding.fields['state'].visible?.()).toBe(false);
      expect(binding.fields['state'].text?.()).toBe('');

      binding.destroy();
    });
  });

  describe('README - The template option', () => {

    // Prose in a section both adapters share, with no block of its own: the
    // two sentences a reader acts on, through /reactive's bind.
    it("should refuse onError in the template option, naming renderTemplate's options", () => {
      const form = new FormGroup({ name: new FormControl('Ann') });

      expect(() =>
        bindFieldProperties([{ name: 'name', template: '{{ name }}' }], form, {
          injector,
          template: { onError: 'throw' } as unknown as FieldTemplateOptions,
        })
      ).toThrow(/compileTemplate: unknown option "onError"\..*renderTemplate's options/);
    });

    it("should escape a value a macro prints as HTML, unless output is 'text' or the macro is #raw", () => {
      const form = new FormGroup({ name: new FormControl('<b>Ann</b>') });

      const html = bindFieldProperties([{ name: 'name', template: '{{ name }}' }], form, {
        injector,
      });
      const text = bindFieldProperties([{ name: 'name', template: '{{ name }}' }], form, {
        injector,
        template: { output: 'text' },
      });

      const raw = bindFieldProperties([{ name: 'name', template: '{{#raw name }}' }], form, {
        injector,
      });

      expect(html.fields['name'].template?.()).toBe('&lt;b&gt;Ann&lt;/b&gt;');
      expect(text.fields['name'].template?.()).toBe('<b>Ann</b>');
      expect(raw.fields['name'].template?.()).toBe('<b>Ann</b>');

      html.destroy();
      text.destroy();
      raw.destroy();
    });
  });

  describe('README - Template, class and style', () => {

    it('should render the inbox template and coerce its class and style, before and after urgent changes', () => {
      const form = new FormGroup({
        name: new FormControl('Ann'),
        unread: new FormControl(3),
        urgent: new FormControl(true),
      });

      const binding = bindFieldProperties(
        [
          {
            name: 'inbox',
            template: '{{ name }} has {{ unread }} new{{#if urgent }}, one urgent{{/if}}.',
            class: "({ badge: unread > 0, 'badge-urgent': urgent })",
            style: "({ color: urgent ? 'red' : 'gray', 'font-weight': 700, position: 'fixed' })",
          },
        ],
        form,
        { injector, styleProperties: ['color', 'font-weight'] }
      );

      const inbox = binding.fields['inbox'];

      expect(inbox.template?.()).toBe('Ann has 3 new, one urgent.');
      expect(inbox.class?.()).toEqual(['badge', 'badge-urgent']);
      expect(inbox.style?.()).toEqual({ color: 'red', 'font-weight': '700' });

      form.controls.urgent.setValue(false);

      expect(inbox.template?.()).toBe('Ann has 3 new.');
      expect(inbox.class?.()).toEqual(['badge']);
      expect(inbox.style?.()).toEqual({ color: 'gray', 'font-weight': '700' });

      binding.destroy();
    });

    it("should print onErrorPrint for a failed macro and not the function's return, and refuse a template that does not compile", () => {
      const form = new FormGroup({ name: new FormControl('Ann') });

      const seen: string[] = [];

      const binding = bindFieldProperties(
        [{ name: 'greeting', template: 'Hi {{ name }}{{ missing() }}!' }],
        form,
        {
          injector,
          onError: (error) => {
            seen.push(String(error));
            return 'unused';
          },
          template: { onErrorPrint: '[?]' },
        }
      );

      expect(binding.fields['greeting'].template?.()).toBe('Hi Ann[?]!');
      expect(seen.length).toBe(1);

      expect(() =>
        bindFieldProperties([{ name: 'greeting', template: 'Hi {{ name ' }], form, { injector })
      ).toThrow(
        "Field 'greeting': the template does not compile:\n" +
          'unclosed-tag at offset 6: No }} closes this tag.'
      );

      binding.destroy();
    });

    it('should read a class or style rule that starts with { as a block, as the README says', () => {
      // The README's sentence that an object literal is written in
      // parentheses: unparenthesised, the rule is a block. Most such rules
      // throw at bind - a label, refused by guardIdentifiers, or no parse at
      // all - and one that does not gives the block's value.
      const form = new FormGroup({ unread: new FormControl(3), name: new FormControl('Ann') });

      expect(() =>
        bindFieldProperties([{ name: 'inbox', class: '{ badge: true }' }], form, { injector })
      ).toThrow(/labeled 'badge'/);
      expect(() =>
        bindFieldProperties(
          [{ name: 'inbox', style: "{ color: 'red', width: 10 }" }],
          form,
          { injector, styleProperties: ['color'] }
        )
      ).toThrow(SyntaxError);

      const block = bindFieldProperties([{ name: 'inbox', class: '{ name }' }], form, { injector });
      const object = bindFieldProperties([{ name: 'inbox', class: '({ name })' }], form, {
        injector,
      });

      expect(block.fields['inbox'].class?.()).toEqual(['Ann']);
      expect(object.fields['inbox'].class?.()).toEqual(['name']);

      block.destroy();
      object.destroy();
    });

    it('should hold an empty dependencies set on every property, as the README says', () => {
      const form = new FormGroup({ name: new FormControl('Ann') });

      const binding = bindFieldProperties(
        [
          {
            name: 'name',
            visible: 'name',
            text: 'name',
            template: '{{ name }}',
            class: 'name',
            style: '({ color: name })',
          },
        ],
        form,
        { injector, styleProperties: ['color'] }
      );

      const field = binding.fields['name'];

      for (const property of [field.visible, field.text, field.template, field.class, field.style]) {
        expect(property?.()).toBeDefined();
        expect([...(property?.dependencies ?? ['absent'])]).toEqual([]);
      }

      binding.destroy();
    });
  });

  describe('README - The rows of a FormArray', () => {

    const line = (price: number, quantity: number) =>
      new FormGroup({ price: new FormControl(price), quantity: new FormControl(quantity) });

    const schema: FieldSchema[] = [
      {
        name: 'lines',
        rows: [
          { name: 'total', text: "price * quantity + ' ' + currency" },
          { name: 'label', text: "'Line ' + ($index + 1) + ' of ' + lines.length" },
        ],
      },
    ];

    it('should answer the values the README prints, before and after a write and an insert', () => {
      const lines = new FormArray([line(2, 3), line(5, 1)]);
      const form = new FormGroup({ currency: new FormControl('EUR'), lines });

      const binding = bindFieldProperties(schema, form, { injector });

      const read = (name: string) =>
        binding.fields['lines'].rows?.().map((row) => row.fields[name].text?.());

      expect(read('total')).toEqual(['6 EUR', '5 EUR']);
      expect(read('label')).toEqual(['Line 1 of 2', 'Line 2 of 2']);

      lines.at(1).controls.quantity.setValue(4);
      lines.insert(0, line(1, 1));

      expect(read('total')).toEqual(['1 EUR', '6 EUR', '20 EUR']);
      expect(read('label')).toEqual(['Line 1 of 3', 'Line 2 of 3', 'Line 3 of 3']);
    });

    it('should render the README\'s template, a row keeping its elements with its binding', () => {
      const lines = new FormArray([line(2, 3), line(5, 1)]);
      const form = new FormGroup({ currency: new FormControl('EUR'), lines });

      // `orderForm` is the README's service, held here by the component.
      @Component({
        selector: 'zvenigora-order-lines',
        imports: [ReactiveFormsModule],
        template: `
          <form [formGroup]="orderForm.form">
            @for (row of orderForm.binding.fields['lines'].rows?.(); track row) {
              <p [formGroup]="row.group">
                <input type="number" formControlName="quantity" /> {{ row.fields['total'].text?.() }}
              </p>
            }
          </form>
        `,
      })
      class OrderLinesComponent {
        orderForm = { form, binding: bindFieldProperties(schema, form, { injector }) };
      }

      const fixture = TestBed.createComponent(OrderLinesComponent);
      const host: HTMLElement = fixture.nativeElement;
      const rows = (): HTMLElement[] => Array.from(host.querySelectorAll('p'));
      const totals = () => rows().map((row) => row.textContent?.trim());
      fixture.detectChanges();
      expect(totals()).toEqual(['6 EUR', '5 EUR']);

      const [first, second] = rows();
      lines.insert(0, line(1, 1));
      fixture.detectChanges();
      expect(totals()).toEqual(['1 EUR', '6 EUR', '5 EUR']);
      expect(rows()[1] === first && rows()[2] === second).toBe(true);

      const moved = lines.at(1);
      lines.removeAt(1);
      lines.insert(0, moved);
      fixture.detectChanges();
      expect(totals()).toEqual(['6 EUR', '1 EUR', '5 EUR']);
      expect([rows()[0] === first, rows()[2] === second]).toEqual([false, true]);

      const input = second.querySelector('input') as HTMLInputElement;
      input.value = '4';
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(totals()).toEqual(['6 EUR', '1 EUR', '20 EUR']);
      expect(lines.at(2).value).toEqual({ price: 5, quantity: 4 });
    });
  });

  describe('worked example', () => {

    // S 2 of the document, verbatim.
    const SCHEMA: FieldSchema[] = [
      { name: 'state', visible: "country === 'US'" },
      { name: 'promoCode', visible: 'orderTotal >= 100' },
      {
        name: 'shippingNote',
        text: "orderTotal >= 100 ? 'Free shipping' : 'Shipping calculated at checkout'",
      },
    ];

    // S 1 and S 3, and the service is why S 1's form is not declared separately
    // here: the document builds the form *in* the service, so a spec that built
    // a bare `FormGroup` would leave the one shape the document actually
    // recommends - constructed in a field initializer, destroyed from
    // `ngOnDestroy` - unexecuted.
    @Injectable()
    class CheckoutFormService implements OnDestroy {
      private readonly injector = inject(Injector);

      readonly form = new FormGroup<{ [key: string]: AbstractControl }>({
        country: new FormControl('CA'),
        orderTotal: new FormControl(80),
        promoCode: new FormControl(''),
      });

      readonly binding = bindFieldProperties(SCHEMA, this.form, {
        injector: this.injector,
      });

      ngOnDestroy() {
        this.binding.destroy();
      }
    }

    let checkout: CheckoutFormService;
    let form: DynamicGroup;
    let binding: FormBinding;

    beforeEach(() => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [CheckoutFormService] });

      checkout = TestBed.inject(CheckoutFormService);
      injector = TestBed.inject(Injector);
      form = checkout.form;
      binding = checkout.binding;
    });

    afterEach(() => checkout.ngOnDestroy());

    // **One case, because the document is one program.** SS 4-8 run in order
    // against a single service, each block starting where the previous one left
    // the form - which is exactly what the document says it does.
    //
    // Splitting them into a case apiece behind a resetting `beforeEach` was the
    // first draft, and it hid a defect rather than finding one: S 6 printed
    // `false` for a rule S 4 had already driven to `true`, and every split case
    // ran against a pristine `country: 'CA'` where `false` is right. A
    // transcription that restructures the program is not executing the document,
    // and the restructuring is what made the wrong value look correct. Found in
    // review, after the split version was green.
    it('should run SS 4-8 as one program', () => {

      // S 4, straight after binding.
      expect(binding.fields['state'].visible?.()).toBe(false);
      expect(binding.fields['promoCode'].visible?.()).toBe(false);
      expect(binding.fields['shippingNote'].text?.())
        .toBe('Shipping calculated at checkout');

      // S 4, after the two edits.
      form.controls['country'].setValue('US');
      form.controls['orderTotal'].setValue(120);

      expect(binding.fields['state'].visible?.()).toBe(true);
      expect(binding.fields['promoCode'].visible?.()).toBe(true);
      expect(binding.fields['shippingNote'].text?.()).toBe('Free shipping');

      // S 6, first block. `country` is still 'US' from S 4, so the value the
      // document prints is `true` - the point being that it did not *move*
      // when the `state` control arrived, not that it is false.
      form.addControl('state', new FormControl('TX'));

      expect(binding.fields['state'].visible?.()).toBe(true);

      // S 6, second block - a rule that does name the key.
      const stateLabel = bindFieldProperties(
        [{ name: 'stateLabel', text: 'state' }],
        form,
        { injector }
      );

      expect(stateLabel.fields['stateLabel'].text?.()).toBe('TX');

      form.removeControl('state');

      expect(stateLabel.fields['stateLabel'].text?.()).toBe('TX');

      stateLabel.fields['stateLabel'].text?.invalidate();

      expect(stateLabel.fields['stateLabel'].text?.()).toBe('');

      stateLabel.destroy();

      // S 7, first block - the default swallows a rule that throws.
      const broken = bindFieldProperties(
        [{ name: 'taxNote', text: 'customer.address.line1()' }],
        form,
        { injector }
      );

      expect(broken.fields['taxNote'].text?.()).toBe('');

      broken.destroy();

      // S 7, second block - a function policy substitutes a value.
      const reported = bindFieldProperties(
        [{ name: 'taxNote', text: 'customer.address.line1()' }],
        form,
        { injector, onError: () => '(rule error)' }
      );

      expect(reported.fields['taxNote'].text?.()).toBe('(rule error)');

      reported.destroy();

      // S 7, third block - a rule that does not parse throws from the bind.
      expect(() =>
        bindFieldProperties(
          [{ name: 'taxNote', text: 'orderTotal ===' }],
          form,
          { injector }
        )
      ).toThrow(/Unexpected|Unterminated|SyntaxError/);

      // S 8.
      binding.destroy();
      binding.destroy();
    });

    it('should really throw from the rule S 7 calls broken', () => {
      // The probe for S 7's first block, kept as its own case: without it that
      // block passes against an expression that never failed, and the
      // document's whole point there is that a *broken* rule renders empty.
      const strict = bindFieldProperties(
        [{ name: 'taxNote', text: 'customer.address.line1()' }],
        form,
        { injector, onError: 'throw' }
      );

      expect(() => strict.fields['taxNote'].text?.())
        .toThrow('Cannot call undefined or null function');

      strict.destroy();
    });

    it('should recompute only for the control a rule named (S 4)', () => {
      // S 4's closing sentence - `orderTotal` moving "leaves `state.visible`
      // untouched" - is a claim about *recomputes*, and no value the document
      // prints can show one: `state.visible` reads the same either way, so
      // watching the value cannot discriminate a per-key mirror from a
      // per-group one.
      //
      // The counter goes where it can sit *inside* the recompute: `onError` is
      // invoked once per evaluation that throws, so a rule that reads its key
      // and then throws turns "did this recompute" into a number. The positive
      // arm is what proves the counter is live - without it, "unchanged" would
      // be equally true of a counter that never moved at all.
      let recomputes = 0;

      const counted = bindFieldProperties(
        [{ name: 'probe', text: 'country + missing.fn()' }],
        form,
        {
          injector,
          onError: () => {
            recomputes++;
            return 'threw';
          },
        }
      );

      expect(counted.fields['probe'].text?.()).toBe('threw');
      expect(recomputes).toBe(1);

      // A control the rule named.
      form.controls['country'].setValue('US');

      expect(counted.fields['probe'].text?.()).toBe('threw');
      expect(recomputes).toBe(2);

      // A control it never named.
      form.controls['orderTotal'].setValue(120);

      expect(counted.fields['probe'].text?.()).toBe('threw');
      expect(recomputes).toBe(2);

      counted.destroy();
    });
  });
});

interface FencedBlock {
  readonly language: string;
  /** 1-based line of the opening fence. */
  readonly line: number;
  /** The headings the block sits under, indexed by level - 1. */
  readonly headings: readonly string[];
}

/**
 * Every fenced block in a markdown text, with the headings it sits under.
 *
 * A fence opens on three or more backticks or tildes at **any** indentation,
 * so one inside a list item counts, and closes on the next bare run of the
 * same character at least as long. Lines inside a block are neither fences
 * nor headings. The same reader as `signals/src/lib/readme-examples.spec.ts`,
 * copied because a spec here may not import across entry points by a
 * relative path.
 */
const fencedBlocks = (markdown: string): readonly FencedBlock[] => {
  const blocks: FencedBlock[] = [];
  const headings: string[] = [];
  let closing: RegExp | undefined;

  markdown.split(/\r?\n/).forEach((line, index) => {
    if (closing) {
      if (closing.test(line)) {
        closing = undefined;
      }
      return;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      headings.length = heading[1].length - 1;
      headings[heading[1].length - 1] = heading[2].trim();
      return;
    }
    const fence = /^\s*(`{3,}|~{3,})\s*([^\s`]*)/.exec(line);
    if (fence) {
      closing = new RegExp(`^\\s*${fence[1][0]}{${fence[1].length},}\\s*$`);
      blocks.push({ language: fence[2], line: index + 1, headings: [...headings] });
    }
  });

  return blocks;
};

describe('README block count (docs/backlog.md F13)', () => {

  const read = (relative: string): string[] =>
    fs.readFileSync(path.join(__dirname, relative), 'utf8').split(/\r?\n/);

  it('should hold README_REACTIVE_TS_BLOCKS ts blocks in the shared and /reactive sections, up to /signals', () => {
    const lines = read('../../../README.md');
    const from = lines.indexOf('## How it fits together');
    const to = lines.indexOf('## Signal Forms — `/signals`');

    // The bounds are headings, so a renamed one must fail here rather than
    // silently widen or empty the range.
    expect(from).toBeGreaterThanOrEqual(0);
    expect(to).toBeGreaterThan(from);

    // Lines, not a bare number, so a failure names the blocks it counted.
    const ts = fencedBlocks(lines.slice(from, to).join('\n'))
      .filter((block) => block.language === 'ts')
      .map((block) => `README.md:${from + block.line}`);

    expect(ts).toHaveLength(README_REACTIVE_TS_BLOCKS);
  });

  it('should hold WORKED_EXAMPLE_TS_BLOCKS ts blocks in the worked example', () => {
    const lines = read('../../../../../docs/forms/worked-example.md');

    const ts = fencedBlocks(lines.join('\n'))
      .filter((block) => block.language === 'ts')
      .map((block) => `worked-example.md:${block.line}`);

    expect(ts).toHaveLength(WORKED_EXAMPLE_TS_BLOCKS);
  });
});
