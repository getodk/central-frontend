import { beforeEach, describe, expect, it } from 'vitest';
import type { XFormsTestContext } from '../helpers.ts';
import { createXFormsTestContext } from '../helpers.ts';
import { Temporal } from 'temporal-polyfill';

describe('#now()', () => {
  let testContext: XFormsTestContext;

  beforeEach(() => {
    testContext = createXFormsTestContext();
  });

  // ODK spec says:
  // > Deviates from XForms 1.0 in that it returns the current date and time
  // > including timezone offset (i.e. not normalized to UTC) as described
  // > under the dateTime datatype.
  it('should return a timestamp for this instant', () => {
    // given
    const today = Temporal.Now.plainDateISO(TZ).toString();

    // when
    const result = testContext.evaluate('now()', null, XPathResult.STRING_TYPE).stringValue;

    expect(result.split('T')[0]).toEqual(today);

    // assert timezone is included
    expect(result).toMatch(/[+-]\d{2}:00$/);
  });
});
