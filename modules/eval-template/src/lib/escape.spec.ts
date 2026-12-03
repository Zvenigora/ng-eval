import { escapeHtml } from './escape';

// The five characters `output: 'html'` escapes in a value (docs/eval-template/plan.md
// § 3.5 step 5, finding 17), each alone, and the entities T4f's rows print.

describe('escapeHtml', () => {
  it.each([
    ['&', '&amp;'],
    ['<', '&lt;'],
    ['>', '&gt;'],
    ['"', '&quot;'],
    ["'", '&#39;'],
  ])('escapes %s alone as %s', (character, entity) => {
    expect(escapeHtml(character)).toBe(entity);
    expect(escapeHtml(`a${character}b${character}`)).toBe(`a${entity}b${entity}`);
  });

  it('escapes each of the five where it stands, and nothing else', () => {
    expect(escapeHtml(`<img src=x onerror="a('b')"> & co`)).toBe(
      '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt; &amp; co'
    );
    expect(escapeHtml('{{ secret }} = `x` / \\ ;')).toBe('{{ secret }} = `x` / \\ ;');
    expect(escapeHtml('')).toBe('');
  });

  it('escapes an entity already written, so a value prints as it is', () => {
    expect(escapeHtml('&amp;')).toBe('&amp;amp;');
  });
});
