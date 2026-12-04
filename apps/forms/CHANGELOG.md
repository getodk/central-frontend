# @getodk/forms

## 2026.4.0

### Minor Changes

- 6039333: Support autosaving data in web forms so half-filled forms aren't lost when a browser tab closes. (getodk/web-forms#573)
- 28ca11f: Added support for map layers with Google Maps [web-forms#517](https://github.com/getodk/web-forms/issues/517)
- 4fc675f: Improved the design of dialogs for ODK Web Forms. (getodk/web-forms#905)

### Patch Changes

- ee04ee8: Fixed a bug where the user didn't get any information when submitting a single submission form in a second tab. (getodk/web-forms#952)
- c1a9285: Upgraded node to 26.13.1, pinned npm to 11.20.0. (getodk/central#2236)
- 50f967d: Fixed a bug where closing or closed forms could still be loaded
- cb3baf9: Fixed performance regression caused by prefetching form attachment names before loading.

## 2026.3.1

### Patch Changes

- 47af1d1: Added component emit for language selection so app and component can stay in the same language
- d012ad7: Fixed a bug where the full error details weren't shown when submission failed

## 2026.3.0

### Minor Changes

- b4c54d2: Added the ability to enforce single submissions to public access links.
- 49e5961: Improved form loading times by fetching the project verbs from a more efficient server endpoint.
- 7bf7823: Added feature to prefill form fields using URL parameters
- 654afd3: Implemented last-saved virtual secondary instance feature

### Patch Changes

- 8b1caf2: Fixed a bug where a web form could be rendered without the necessary form data
- df4659c: Fixed a bug where a single submission form could be resubmitted by keyboard navigation.
- 0dd2ba1: Added hooks to import and export translations with transifex
- e8f02a0: Remove the Close button from the success dialog.
- 92133fb: Reduced bundle size for faster loading
- c0ff040: Improved loading of form attachments to better handle dynamic updates to the filename.

## 2026.2.2

### Patch Changes

- fe3347e: Fixed an uncaught promise rejection reading from localStorage

## 2026.2.1

### Patch Changes

- 1f33497: Stops Sentry from attaching trace headers to attachment requests.
- 238035c: Reduces sentry warnings for requests that don't respond

## 2026.2.0

### Minor Changes

- e620e5a: Separated web-forms and enketo into a new app
- 060ec41: Improved error messages for invalid URLs

### Patch Changes

- 45052e9: Display errors encountered while loading the forms app
- 13d411a: Pass Sentry DSN at runtime via client-config.json
- 18f994e: Added Sentry error reporting
- a76aeb8: Redirect to login page when auth issues for non-public form
- cbbfd27: Fixed attachment upload URL for draft form submissions
