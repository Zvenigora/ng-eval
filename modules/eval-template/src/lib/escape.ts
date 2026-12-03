// What `output: 'html'` escapes in a value (docs/eval-template/plan.md § 3.5
// step 5, design Q10 and Q27, finding 17): the five characters, so that a
// value is text in an element and inert inside a quoted attribute. Template
// text, a `#raw` macro, `output: 'text'` and `onErrorPrint` are not escaped.
// It escapes data, not the author: a `javascript:` URL has none of the five.

const ENTITIES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const SPECIAL = /[&<>"']/g;

/** `text` with each of the five characters replaced by its entity. */
export const escapeHtml = (text: string): string => text.replace(SPECIAL, (character) => ENTITIES[character]);
