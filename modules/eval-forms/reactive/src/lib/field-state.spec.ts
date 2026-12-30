import { readStateKey } from './field-state';

/**
 * How a key is read as a state's name (`docs/forms/phase-7-plan.md` R1). What
 * the name then reads, through a binding, is `field-schema.state.spec.ts`'s.
 */
describe('readStateKey', () => {

  it.each(['touched', 'dirty', 'valid', 'invalid', 'pending'])(
    'should read %s after the field\'s name',
    (state) => {
      expect(readStateKey(`email$${state}`)).toEqual({ field: 'email', state });
    }
  );

  it('should split at the last $', () => {
    expect(readStateKey('a$b$touched')).toEqual({ field: 'a$b', state: 'touched' });
    expect(readStateKey('email$touched$dirty')).toEqual({ field: 'email$touched', state: 'dirty' });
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
    expect(readStateKey(key)).toBeUndefined();
  });
});
