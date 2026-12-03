# Changelog — `@zvenigora/ng-eval-template`

All notable changes to `@zvenigora/ng-eval-template` are documented in this file. The other packages in this repository keep their own, listed in the [root changelog](../../CHANGELOG.md).

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this package adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Added
- **`compileTemplate`.** `compileTemplate(text, options?)` reads a template's text and returns
  either the compiled template or every problem it found, each with a `code`, an `offset` into the
  text and a `message`, up to `stopOnErrorCount` and one more saying the rest was not checked; the
  README lists the codes. It does not throw for a problem in the text; it throws for its argument and
  its options: a text that is not a string, options that are not a plain object (an array or a
  class instance throws), an option it does not
  define, `onError` among them, an option of the wrong type, a refused delimiter, and a bound that
  is not a positive integer in range. The package peers `acorn-walk ^8.3.0`. Phase 17 step 4.
