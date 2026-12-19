import ErrorBanner from '@getodk/web-forms/components/common/ErrorBanner.vue';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { globalMountOptions } from '../../helpers';

describe('ErrorBanner', () => {
  const mountComponent = (closable: boolean) => {
    return mount(ErrorBanner, {
      props: { closable },
      slots: { default: '<strong>Cannot access location</strong>' },
      global: globalMountOptions,
      attachTo: document.body,
    });
  };

  it('shows its content as an alert without a close button by default', () => {
    const component = mountComponent(false);
    expect(component.get('[role="alert"]').text()).toBe('Cannot access location');
    expect(component.find('button').exists()).toBe(false);
  });

  it('emits close when the close button of a closable banner is pressed', async () => {
    const component = mountComponent(true);
    expect(component.get('[role="alert"]').text()).toBe('Cannot access location');
    await component.get('button').trigger('click');
    expect(component.emitted('close')).toHaveLength(1);
  });
});
