import { FieldStateError, readStateKey, stateErrorPolicy } from './field-state';

/**
 * How a key is read as a state's name (`docs/forms/phase-7-plan.md` R1, R7),
 * the same list as `/reactive`'s, and the policy that lets a refusal through.
 * What a name then reads, through a form, is `rules.state.spec.ts`'s.
 */
describe('readStateKey', () => {

  it.each(['touched', 'dirty', 'valid', 'invalid', 'pending'])(
    'should read %s after the field\'s name',
    (state) => {
      expect(readStateKey(`email$${state}`, false)).toEqual({ field: 'email', state });
    }
  );

  it('should split at the last $', () => {
    expect(readStateKey('a$b$touched', false)).toEqual({ field: 'a$b', state: 'touched' });
    expect(readStateKey('email$touched$dirty', false)).toEqual({ field: 'email$touched', state: 'dirty' });
  });

  it.each([
    'touched',
    '$touched',
    'email$',
    'email$tuched',
    'email$Touched',
    'email$pristine',
    'email$untouched',
    'email$status',
    'email$touched$',
    'email$constructor',
  ])('should not read %s as a state\'s name', (key) => {
    expect(readStateKey(key, false)).toBeUndefined();
  });

  it('should match the state without case under caseInsensitive, and keep the field as spelled', () => {
    expect(readStateKey('EMAIL$Touched', true)).toEqual({ field: 'EMAIL', state: 'touched' });
  });
});

describe('stateErrorPolicy', () => {

  const refusal = new FieldStateError('refused');
  const failure = new TypeError('failed');

  it('should make a function of an absent policy that gives undefined, and lets a refusal through', () => {
    const policy = stateErrorPolicy() as (error: unknown) => unknown;

    expect(policy(failure)).toBeUndefined();
    expect(() => policy(refusal)).toThrow(refusal);
  });

  it('should hand a function any other error and return its answer, and not hand it a refusal', () => {
    const seen: unknown[] = [];
    const policy = stateErrorPolicy((error) => { seen.push(error); return 'answer'; }) as
      (error: unknown) => unknown;

    expect(policy(failure)).toBe('answer');
    expect(() => policy(refusal)).toThrow(refusal);
    expect(seen).toEqual([failure]);
  });

  it('should leave \'throw\' as it is', () => {
    expect(stateErrorPolicy('throw')).toBe('throw');
  });
});
