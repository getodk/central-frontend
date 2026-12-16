import { beforeEach, describe, it } from 'vitest';
import type { XFormsTestContext } from '../helpers.ts';
import { createXFormsTestContext } from '../helpers.ts';
import { Temporal } from 'temporal-polyfill';

describe('#today()', () => {
  let testContext: XFormsTestContext;

  beforeEach(() => {
    testContext = createXFormsTestContext();
  });

  // TODO: mock date, randomize. This test is otherwise testing an implementation
  // of the behavior under test!
  it("should return today's date", () => {
    // given
    const today = Temporal.Now.plainDateISO(TZ).toString();

    // expect
    testContext.assertStringValue('today()', today);
  });
});
