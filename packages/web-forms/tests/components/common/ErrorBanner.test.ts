import ErrorBanner from '@getodk/web-forms/components/common/ErrorBanner.vue';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { globalMountOptions } from '../../helpers';

describe('ErrorBanner', () => {
  const mountComponent = (closable: boolean) => {
    return mount(ErrorBanner, {
      props: { closable },
      slots: { title: 'Cannot access location', description: 'Grant location permission.' },
      global: globalMountOptions,
      attachTo: document.body,
    });
  };

  it('shows its content as an alert without a close button by default', () => {
    const component = mountComponent(false);
    const alert = component.get('[role="alert"]');
    expect(alert.get('.error-banner-title').text()).toBe('Cannot access location');
    expect(alert.get('.error-banner-description').text()).toBe('Grant location permission.');
    expect(component.find('button').exists()).toBe(false);
  });

  it('emits close when the close button of a closable banner is pressed', async () => {
    const component = mountComponent(true);
    const alert = component.get('[role="alert"]');
    expect(alert.get('.error-banner-title').text()).toBe('Cannot access location');
    expect(alert.get('.error-banner-description').text()).toBe('Grant location permission.');
    await component.get('button').trigger('click');
    expect(component.emitted('close')).toHaveLength(1);
  });
});
