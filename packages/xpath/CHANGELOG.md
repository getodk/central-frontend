# @getodk/xpath

## 1.1.0

### Minor Changes

- 4ac9566: Improved error messages for invalid forms.

### Patch Changes

- c1a9285: Upgraded node to 26.13.1, pinned npm to 11.20.0. (getodk/central#2236)
- 15a93d1: Improved performance of filtering large amounts of secondary instance data
- 6232f4d: Fix substring-after() with multi-character search strings.
- Updated dependencies [c1a9285]
  - @getodk/common@1.1.1

## 1.0.3

### Patch Changes

- 12db236: Fixed an inconsistency with Collect. Now calling min() or max() with a set ignores empty values rather than returning NaN.
- 9202e2e: Fixed a bug where comparing nodes with the same number value in different formats returned no match.

## 1.0.2

### Patch Changes

- 689fa4e: Fixed a bug where using commas for decimal places returned an invalid number.
- 5c10f08: Improved messages about form definition errors to make them easier to fix
- 22757ca: Removed rounding from area() and distance() xpath functions.
- c01c3a9: Fixed a bug where the distance xpath function would error when passed empty input
- 49bfcb4: Made date formatting error handling consistent.
- Updated dependencies [654afd3]
  - @getodk/common@1.1.0

## 1.0.1

### Patch Changes

- 3a50d3c: Fixed a bug where setting invalid dates to string values throws an error.
- 092e357: Fixed a bug where the XPath sum() function returned NaN instead of 0 when no nodes matched the expression.

## 1.0.0

### Major Changes

- 3045945: First stable release

### Patch Changes

- eccae97: Fixed two memory leaks and improved `position()` performance on large same-name sibling sets.
- Updated dependencies [9918bea]
- Updated dependencies [b7abdc1]
- Updated dependencies [3045945]
  - @getodk/common@1.0.0

## 0.11.0

### Minor Changes

- 024287c: Moved monorepo tree-sitter-xpath into separate repo

### Patch Changes

- 0485972: Fix the number() on the dateTime string to return day count.
- 7ac5a19: Add support to datetime question type.
- 7a91129: Stringify NaN as an empty string according to the XForms specs.
- Updated dependencies [86a54ab]
- Updated dependencies [7ac5a19]
- Updated dependencies [a64d092]
- Updated dependencies [024287c]
  - @getodk/common@0.15.0

## 0.10.4

### Patch Changes

- 60073ee: Fixed decimal-date-time function to accept a node as a parameter
- Updated dependencies [2eccd28]
  - @getodk/common@0.14.0

## 0.10.3

### Patch Changes

- Updated dependencies [b454f1f]
- Updated dependencies [e9f4e28]
- Updated dependencies [749e9f1]
- Updated dependencies [56a1652]
- Updated dependencies [b83577f]
  - @getodk/common@0.13.0

## 0.10.2

### Patch Changes

- Updated dependencies [53e60da]
  - @getodk/common@0.12.2

## 0.10.1

### Patch Changes

- Updated dependencies [90e5a03]
  - @getodk/common@0.12.1

## 0.10.0

### Minor Changes

- 8f49cfa: Adds geofence xpath function

### Patch Changes

- 2276870: Removes temporal-polyfill from xpath bundle
- a3839c1: Fixes a range of memory leaks when resetting form instances
- Updated dependencies [4346971]
- Updated dependencies [dc089de]
  - @getodk/common@0.12.0

## 0.9.2

### Patch Changes

- f5b706e: Fixes the xpath traversal code to support dynamic attributes
- Updated dependencies
  - @getodk/common@0.11.1

## 0.9.1

### Patch Changes

- 0be7d7c: Upgrade dependencies
  - @getodk/common@0.11.0

## 0.9.0

### Minor Changes

- cf1c541: Support binding and serializing element attributes

### Patch Changes

- 7936df6: Minor increases in dependancies to resolve disclosed vulnerabilities
- Updated dependencies [cf1c541]
- Updated dependencies [e547142]
- Updated dependencies [7936df6]
  - @getodk/common@0.10.0

## 0.8.1

### Patch Changes

- daef669: Throw an error when jr:choice_name is called with a reference that does not exist
- Updated dependencies [36b977f]
- Updated dependencies [d210211]
  - @getodk/common@0.9.0

## 0.8.0

### Minor Changes

- 0d4c5e6: Implemented base64-decode xpath function for decoding strings in forms
- 9be65d9: Added pulldata function
- 05db2e6: Added support for jr:choice-name function

### Patch Changes

- Updated dependencies [0d4c5e6]
- Updated dependencies [05db2e6]
- Updated dependencies [a2d3912]
  - @getodk/common@0.8.0

## 0.7.0

### Minor Changes

- 6b3e6c0: Dropped support for Node.js version 18.
  - Added support for Node.js version 24.
  - Upgraded Vite to version 7, along with Vitest and other libraries that support Node.js versions greater than 20.

### Patch Changes

- 49a2159: Round nanoseconds to nearest nano before calling BigInt to avoid RangeError when given a decimal
- 8a56391: Upgrade dependencies to latest minor versions
- Updated dependencies [6b3e6c0]
- Updated dependencies [8a56391]
  - @getodk/common@0.7.0

## 0.6.0

### Minor Changes

- f0e2745: Adds support for downloading image attachments referenced in a form's IText

### Patch Changes

- Updated dependencies [f0e2745]
  - @getodk/common@0.6.1

## 0.5.0

### Minor Changes

- ab3be86: Support for date questions with no appearance and support for date notes

### Patch Changes

- f620cf4: Improves XPath processing performance.
- c44bc24: Adds error message descriptions
- Updated dependencies [ab3be86]
  - @getodk/common@0.6.0

## 0.4.1

### Patch Changes

- fd88153: Updates versions of dependencies
- e91e403: Updates versions of major dependencies
- Updated dependencies [e91e403]
  - @getodk/common@0.5.2

## 0.4.0

### Minor Changes

- 8892010: The `xf:distance` function signature is now variadic, consistent with the revised signature specified by ODK XForms.

### Patch Changes

- 0700362: Choice list order randomization seed handling: better correspondence with JavaRosa behaviour,
  including the addition of derivation of seeds from non-numeric inputs.
  Previously, entering a non-integer in a form field seed input would result in an exception being thrown.
- 48cb3c9: Improved consistency with Collect/JavaRosa:
  - `area` and `distance` handle a trailing semicolon in serialized semicolon-separated `geopoint` lists
  - `distance` produces an error for invalid input
  - `area` returns `0` for invalid input

- Updated dependencies [81a57c3]
- Updated dependencies [e6d01b0]
- Updated dependencies [99295eb]
  - @getodk/common@0.5.1

## 0.3.0

### Minor Changes

- e636a9c: XPath support for evaluation of arbitrary DOM implementations (XPathDOMAdapter)

### Patch Changes

- Updated dependencies [2fddcec]
- Updated dependencies [e636a9c]
- Updated dependencies [8edf375]
  - @getodk/common@0.5.0

## 0.2.1

### Patch Changes

- Updated dependencies [27c440d]
  - @getodk/common@0.4.0

## 0.2.0

### Minor Changes

- 746aa8a: Support for `indexed-repeat` XPath function

### Patch Changes

- Updated dependencies [7b63159]
- Updated dependencies [573b06b]
  - @getodk/common@0.3.0

## 0.1.2

### Patch Changes

- Updated dependencies [4a87291]
  - @getodk/common@0.2.0

## 0.1.1

### Patch Changes

- aa0e214: Update to latest stable Node versions: 18.20.3, 20.13.1, 22.2.0
- a26788b: Updated external dependencies
- Updated dependencies [aa0e214]
- Updated dependencies [a26788b]
  - @getodk/common@0.1.1
