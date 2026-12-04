# @getodk/common

## 1.1.1

### Patch Changes

- c1a9285: Upgraded node to 26.13.1, pinned npm to 11.20.0. (getodk/central#2236)

## 1.1.0

### Minor Changes

- 654afd3: Implemented last-saved virtual secondary instance feature

## 1.0.0

### Major Changes

- 3045945: First stable release

### Minor Changes

- 9918bea: Added support for submission encryption

### Patch Changes

- b7abdc1: Fixed handling of ranges with negative step values

## 0.15.0

### Minor Changes

- 86a54ab: Editing submissions no longer blocks until attachments have been downloaded
- 024287c: Moved monorepo tree-sitter-xpath into separate repo

### Patch Changes

- 7ac5a19: Add support to datetime question type.
- a64d092: Add support for "month-year" and "year" date question type appearances.

## 0.14.0

### Minor Changes

- 2eccd28: Added support for the file, audio, and video upload types, and implemented drag and drop for uploads

## 0.13.0

### Minor Changes

- b454f1f: Added support for max-pixels parameter to scale down image files before upload

### Patch Changes

- e9f4e28: Fixed markdown to support computed link urls
- 749e9f1: Relocate shared test utilities to @getodk/common/test-utils
- 56a1652: Move assertion utilities to @getodk/scenario
- b83577f: Fix markdown to preserve line breaks

## 0.12.2

### Patch Changes

- 53e60da: Handle last-saved virtual secondary instance gracefully pending full implementation later

## 0.12.1

### Patch Changes

- 90e5a03: Adds time question type

## 0.12.0

### Minor Changes

- dc089de: Adds support for labels with audio and video

### Patch Changes

- 4346971: Adds support for Geoshape and Geotrace.

## 0.11.1

### Patch Changes

- Fixes xform for scenario tests

## 0.11.0

### Minor Changes

- bac8412: Add support for all jr:preload options

### Patch Changes

- 0be7d7c: Upgrade dependencies

## 0.10.0

### Minor Changes

- cf1c541: Support binding and serializing element attributes

### Patch Changes

- e547142: Enhanced sanitization of markdown input
- 7936df6: Minor increases in dependancies to resolve disclosed vulnerabilities

## 0.9.0

### Minor Changes

- d210211: Added support for markdown formatting in labels, hints, and constraints

### Patch Changes

- 36b977f: Support select one from map

## 0.8.0

### Minor Changes

- 0d4c5e6: Implemented base64-decode xpath function for decoding strings in forms
- 05db2e6: Added support for jr:choice-name function
- a2d3912: Support references to form fields in translated form text

## 0.7.0

### Minor Changes

- 6b3e6c0: Dropped support for Node.js version 18.
  - Added support for Node.js version 24.
  - Upgraded Vite to version 7, along with Vitest and other libraries that support Node.js versions greater than 20.

### Patch Changes

- 8a56391: Upgrade dependencies to latest minor versions

## 0.6.1

### Patch Changes

- f0e2745: Adds support for downloading image attachments referenced in a form's IText

## 0.6.0

### Minor Changes

- ab3be86: Support for date questions with no appearance and support for date notes.

## 0.5.2

### Patch Changes

- e91e403: Updates versions of major dependencies

## 0.5.1

### Patch Changes

- 81a57c3: Support for rank question types (`<odk:rank>`)
- e6d01b0: Partial support for `<range>` (basic horizontal and vertical sliders)
  - **FIX** setting `<select1>` values with spaces
  - **BREAKING CHANGE** (`@getodk/xforms-engine`): `SelectNode`'s write methods have been replaced with more ergonomic alternatives
- 99295eb: Support for geopoint questions with no appearance
  - Support for geopoint notes

## 0.5.0

### Minor Changes

- 2fddcec: Support for external secondary instances (XML, CSV, GeoJSON)

### Patch Changes

- e636a9c: XPath support for evaluation of arbitrary DOM implementations (XPathDOMAdapter)
- 8edf375: Initial engine support for preparing submissions

## 0.4.0

### Minor Changes

- 27c440d: Basic presentation of form load failures

## 0.3.0

### Minor Changes

- 7b63159: Add support for count-controlled (`jr:count`) and fixed (`jr:noAddRemove`) repeat ranges.
- 573b06b: Engine support for `constraint`, `required` validation

## 0.2.0

### Minor Changes

- e7bef0c: Support for `appearances`:
  - Added `PartiallyKnownString` type.
  - Several custom assertion helpers.

## 0.1.1

### Patch Changes

- aa0e214: Update to latest stable Node versions: 18.20.3, 20.13.1, 22.2.0
- a26788b: Updated external dependencies
