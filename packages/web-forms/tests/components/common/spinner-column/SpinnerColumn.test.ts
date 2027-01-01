import SpinnerColumn from '@getodk/web-forms/components/common/spinner-column/SpinnerColumn.vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Ref } from 'vue';
import { h, nextTick, ref } from 'vue';
import { globalMountOptions } from '../../../helpers';

describe('SpinnerColumn', () => {
  const HOLD_DELAY = 500;
  const HOLD_INTERVAL = 100;
  const MAIN_MOUSE_BUTTON = 0;
  const SECONDARY_MOUSE_BUTTON = 2;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr'];
  const JAN = 0;
  const FEB = 1;
  const MAR = 2;
  const APR = 3;
  const UP_BUTTON = '.spinner-column-step-up';
  const DOWN_BUTTON = '.spinner-column-step-down';
  const VALUE = '.spinner-column-value';

  interface ParentOptions {
    readonly month: number | null;
    readonly disabled: boolean;
    readonly takesUpdates: boolean;
  }

  interface Parent extends ParentOptions {
    readonly shownMonth: Ref<number | null>;
    readonly updates: number[];
  }

  const defaultOptions: ParentOptions = { month: MAR, disabled: false, takesUpdates: true };

  const getMonthAfterStep = (month: number | null, direction: number) => {
    if (month == null) {
      return JAN;
    }
    return Math.min(Math.max(month + direction, JAN), APR);
  };

  const getMonthText = (month: number | null) => (month == null ? '' : MONTHS[month]!);

  const receiveUpdate = (parent: Parent, month: number) => {
    parent.updates.push(month);
    if (parent.takesUpdates) {
      parent.shownMonth.value = month;
    }
  };

  const renderColumn = (parent: Parent) => {
    const month = parent.shownMonth.value;
    return h(SpinnerColumn<number>, {
      id: 'month',
      'aria-labelledby': 'month_label',
      'aria-valuenow': month ?? undefined,
      modelValue: month,
      getValueAfterStep: (direction: number) => getMonthAfterStep(month, direction),
      valueText: getMonthText(month),
      disabled: parent.disabled,
      upTitle: 'Next month',
      downTitle: 'Previous month',
      'onUpdate:modelValue': (nextMonth: number) => receiveUpdate(parent, nextMonth),
    });
  };

  const mountColumn = (options: Partial<ParentOptions> = {}) => {
    const parentOptions = { ...defaultOptions, ...options };
    const parent: Parent = { ...parentOptions, shownMonth: ref(parentOptions.month), updates: [] };
    const component = mount(() => renderColumn(parent), {
      global: globalMountOptions,
    }) as VueWrapper;

    return { component, updates: parent.updates };
  };

  const press = async (component: VueWrapper, selector: string, button = MAIN_MOUSE_BUTTON) => {
    const event = new PointerEvent('pointerdown', { button, pointerId: 1, bubbles: true });
    component.find(selector).element.dispatchEvent(event);
    await nextTick();
  };

  const pressUp = (component: VueWrapper) => press(component, UP_BUTTON);

  const pressDown = (component: VueWrapper) => press(component, DOWN_BUTTON);

  const pressKey = (component: VueWrapper, key: string) => component.trigger('keydown', { key });

  const isButtonDisabled = (component: VueWrapper, selector: string) => {
    return component.find(selector).attributes('disabled') != null;
  };

  const advanceHold = async (milliseconds: number) => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  };

  const expectHoldStopped = async (updates: number[], expectedUpdates: number[]) => {
    await advanceHold(HOLD_DELAY);

    expect(updates).toEqual(expectedUpdates);
    expect(vi.getTimerCount()).toBe(0);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Element.prototype, 'setPointerCapture').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('shows non-numeric text and the titles of both buttons', () => {
    const { component } = mountColumn();

    expect(component.find(VALUE).text()).toBe('Mar');
    expect(component.find(VALUE).classes()).not.toContain('spinner-column-empty');
    expect(component.find(UP_BUTTON).attributes('title')).toBe('Next month');
    expect(component.find(DOWN_BUTTON).attributes('title')).toBe('Previous month');
  });

  it('puts the id and aria attributes of the parent on the focusable spinbutton', () => {
    const { component } = mountColumn();

    expect(component.attributes()).toMatchObject({
      id: 'month',
      role: 'spinbutton',
      tabindex: '0',
      'aria-labelledby': 'month_label',
      'aria-valuenow': '2',
    });
  });

  it('updates the value one step up and one step down from the arrow keys', async () => {
    const { component, updates } = mountColumn({ month: FEB });

    await pressKey(component, 'ArrowUp');
    await pressKey(component, 'ArrowUp');
    await pressKey(component, 'ArrowDown');

    expect(updates).toEqual([MAR, APR, MAR]);
    expect(component.find(VALUE).text()).toBe('Mar');
  });

  it('does not update the value past the end', async () => {
    const { component, updates } = mountColumn({ month: APR });

    await pressKey(component, 'ArrowUp');

    expect(isButtonDisabled(component, UP_BUTTON)).toBe(true);
    expect(isButtonDisabled(component, DOWN_BUTTON)).toBe(false);
    expect(updates).toEqual([]);
  });

  it('does not update the value and leaves the tab order when disabled', async () => {
    const { component, updates } = mountColumn({ disabled: true });

    await pressKey(component, 'ArrowUp');
    await pressUp(component);

    expect(component.classes()).toContain('spinner-column-disabled');
    expect(component.attributes('tabindex')).toBe('-1');
    expect(isButtonDisabled(component, UP_BUTTON)).toBe(true);
    expect(isButtonDisabled(component, DOWN_BUTTON)).toBe(true);
    expect(updates).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('steps once when a chevron is pressed, then repeats while it is held', async () => {
    const { component, updates } = mountColumn({ month: null });

    await pressUp(component);
    expect(updates).toEqual([JAN]);

    await advanceHold(HOLD_DELAY - 1);
    expect(updates).toEqual([JAN]);

    await advanceHold(1);
    expect(updates).toEqual([JAN, FEB]);

    await advanceHold(HOLD_INTERVAL - 1);
    expect(updates).toEqual([JAN, FEB]);

    await advanceHold(1);
    expect(updates).toEqual([JAN, FEB, MAR]);
    expect(component.find(VALUE).text()).toBe('Mar');
  });

  it('stops the hold when the parent did not take the value', async () => {
    const { component, updates } = mountColumn({ month: FEB, takesUpdates: false });

    await pressUp(component);

    await expectHoldStopped(updates, [MAR]);
  });

  it('stops the hold on blur', async () => {
    const { component, updates } = mountColumn({ month: JAN });

    await pressUp(component);
    await component.trigger('blur');

    await expectHoldStopped(updates, [FEB]);
  });

  it('stops the hold when the chevron loses the pointer capture', async () => {
    const { component, updates } = mountColumn({ month: JAN });

    await pressUp(component);
    await component.find(UP_BUTTON).trigger('lostpointercapture');

    await expectHoldStopped(updates, [FEB]);
  });

  it('stops the hold on unmount', async () => {
    const { component, updates } = mountColumn({ month: JAN });

    await pressUp(component);
    component.unmount();

    await expectHoldStopped(updates, [FEB]);
  });

  it('ends the previous hold when a chevron is pressed again', async () => {
    const { component, updates } = mountColumn({ month: FEB });

    await pressUp(component);
    await pressDown(component);
    await advanceHold(HOLD_DELAY);

    expect(updates).toEqual([MAR, FEB, JAN]);
    expect(vi.getTimerCount()).toBe(1);
  });

  it('starts no hold from another mouse button', async () => {
    const { component, updates } = mountColumn();

    await press(component, UP_BUTTON, SECONDARY_MOUSE_BUTTON);

    expect(updates).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('focuses the column when a chevron is pressed', async () => {
    const { component } = mountColumn();
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');

    await pressUp(component);

    expect(focus.mock.contexts).toEqual([component.element]);
  });
});
