import {
  normalizeMessages,
  STORAGE_KEY,
  useLocale,
} from '@getodk/web-forms/lib/locale/useLocale.ts';
import type { FormLanguage, RootNode } from '@getodk/xforms-engine';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, ref, type Ref } from 'vue';
import { globalMountOptions } from '../../helpers.ts';
import { usePrimeVue } from 'primevue/config';
import type { PrimeVueConfiguration } from '@primevue/core';

describe('useLocale', () => {
  const setLanguage = vi.fn();
  let primevue: PrimeVueConfiguration;

  const makeLanguage = (language: string, localeCode: string, isDefault = false): FormLanguage => ({
    isDefault,
    language,
    locale: new Intl.Locale(localeCode),
  });

  const makeFormRef = (languages: FormLanguage[]): Ref<RootNode | null> =>
    ref({ languages, setLanguage }) as unknown as Ref<RootNode | null>;

  const mountLocale = (formRef: Ref<RootNode | null>) => {
    let locale: ReturnType<typeof useLocale> | undefined;

    const TestComponent = defineComponent({
      setup() {
        primevue = usePrimeVue().config;
        locale = useLocale(formRef);
        return {};
      },
      template: '<div />',
    });

    const wrapper = mount(TestComponent, { global: globalMountOptions });

    return { wrapper, getLocale: () => locale! };
  };

  beforeEach(() => {
    localStorage.removeItem(STORAGE_KEY);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetAllMocks();
  });

  describe('language priority order (saved > designer default > browser > first)', () => {
    it('prefers saved locale over browser language', () => {
      localStorage.setItem(STORAGE_KEY, 'fr');
      vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en']);

      const french = makeLanguage('French', 'fr');
      const formRef = makeFormRef([makeLanguage('English', 'en'), french]);
      mountLocale(formRef);
      expect(setLanguage).toHaveBeenCalledTimes(1);
      expect(setLanguage).toHaveBeenCalledWith(french);
      expect(localStorage.getItem(STORAGE_KEY)).toBe('fr');
    });

    it('prefers designer default over browser language when no saved locale', () => {
      vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en']);

      const english = makeLanguage('English', 'en');
      const french = makeLanguage('French', 'fr', true);
      const formRef = makeFormRef([english, french]);
      mountLocale(formRef);
      expect(setLanguage).toHaveBeenCalledTimes(1);
      expect(setLanguage).toHaveBeenCalledWith(french);
      expect(localStorage.getItem(STORAGE_KEY)).toBe('fr');
    });

    it('uses browser language when no saved locale and no designer default', () => {
      vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['jp']);

      const japanese = makeLanguage('Japanese', 'jp');
      const formRef = makeFormRef([makeLanguage('English', 'en'), japanese]);
      mountLocale(formRef);
      expect(setLanguage).toHaveBeenCalledTimes(1);
      expect(setLanguage).toHaveBeenCalledWith(japanese);
      expect(localStorage.getItem(STORAGE_KEY)).toBe('jp');
    });

    it('uses browser language ignoring regional variants when no saved locale and no form languages', async () => {
      vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['es-PA']);

      const formRef = makeFormRef([]);
      const { getLocale } = mountLocale(formRef);

      await vi.waitFor(() => {
        expect(getLocale().t('odk_web_forms.submit.label')).toBe('Enviar');
      });

      expect(localStorage.getItem(STORAGE_KEY)).toEqual(null);
    });

    it('uses browser base language before using a later exact match', async () => {
      vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['es-PA', 'en']);

      const formRef = makeFormRef([]);
      const { getLocale } = mountLocale(formRef);

      await vi.waitFor(() => {
        expect(getLocale().t('odk_web_forms.submit.label')).toBe('Enviar');
      });

      expect(localStorage.getItem(STORAGE_KEY)).toEqual(null);
    });

    it('uses browser language ignoring regional variants when no saved locale with form languages', async () => {
      vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['es-PA']);

      const english = makeLanguage('English', 'en');
      const spanish = makeLanguage('Spanish', 'es');
      const formRef = makeFormRef([english, spanish]);
      const { getLocale } = mountLocale(formRef);

      expect(setLanguage).toHaveBeenCalledTimes(1);
      expect(setLanguage).toHaveBeenCalledWith(spanish);
      expect(localStorage.getItem(STORAGE_KEY)).toBe('es');
      await vi.waitFor(() => {
        expect(getLocale().t('odk_web_forms.submit.label')).toBe('Enviar');
      });
    });

    it('primevue language can be more specific than translation language', async () => {
      vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-xx', 'en-AU', 'en']);

      const formRef = makeFormRef([]);
      const { getLocale } = mountLocale(formRef);

      await vi.waitFor(() => {
        expect(getLocale().t('odk_web_forms.submit.label')).toBe('Send');
      });

      expect(localStorage.getItem(STORAGE_KEY)).toEqual(null);

      expect(primevue.locale?.dateFormat).toEqual('dd/mm/yy'); // en-xx not found,  en-AU wins over en
    });

    it('uses the closest regional date format for the form language', () => {
      vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-NZ', 'en-AU', 'es', 'en']);

      const english = makeLanguage('English', 'en');
      const formRef = makeFormRef([english, makeLanguage('Spanish', 'es')]);
      mountLocale(formRef);

      expect(setLanguage).toHaveBeenCalledTimes(1);
      expect(setLanguage).toHaveBeenCalledWith(english);
      expect(localStorage.getItem(STORAGE_KEY)).toBe('en');
      expect(primevue.locale?.dateFormat).toBe('dd/mm/yy');
    });

    it('falls back to first available language when no saved locale, no designer default, and no browser match', () => {
      vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['de']);

      const english = makeLanguage('English', 'en');
      const formRef = makeFormRef([english, makeLanguage('French', 'fr')]);
      mountLocale(formRef);
      expect(setLanguage).toHaveBeenCalledTimes(1);
      expect(setLanguage).toHaveBeenCalledWith(english);
      expect(localStorage.getItem(STORAGE_KEY)).toBe('en');
    });
  });

  describe('findFormLanguage base language matching', () => {
    it('matches form language by base language when exact locale is not available', () => {
      vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['fr-CA']);

      const french = makeLanguage('French', 'fr');
      const formRef = makeFormRef([makeLanguage('English', 'en'), french]);
      mountLocale(formRef);
      expect(setLanguage).toHaveBeenCalledTimes(1);
      expect(setLanguage).toHaveBeenCalledWith(french);
      expect(localStorage.getItem(STORAGE_KEY)).toBe('fr');
    });

    it('prefers exact locale match over base language match', () => {
      vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['fr-CA']);

      const canadian = makeLanguage('French (Canada)', 'fr-CA');
      const formRef = makeFormRef([makeLanguage('French', 'fr'), canadian]);
      mountLocale(formRef);
      expect(setLanguage).toHaveBeenCalledTimes(1);
      expect(setLanguage).toHaveBeenCalledWith(canadian);
      expect(localStorage.getItem(STORAGE_KEY)).toBe('fr-CA');
    });
  });

  describe('resolveLocale translation fallback', () => {
    it('loads base locale translations when exact locale has no translation file', async () => {
      const fictional = makeLanguage('English (Fictional Region)', 'en-ZZ');
      const formRef = makeFormRef([fictional]);
      const { getLocale } = mountLocale(formRef);

      await flushPromises();

      expect(getLocale().t('odk_web_forms.submit.label')).toBe('Send');

      expect(setLanguage).toHaveBeenCalledTimes(1);
      expect(setLanguage).toHaveBeenCalledWith(fictional);
      expect(localStorage.getItem(STORAGE_KEY)).toBe('en-ZZ');
    });

    it('falls back to English when no translation file exists for locale', async () => {
      const formRef = makeFormRef([makeLanguage('Fictional Language', 'zz')]);
      const { getLocale } = mountLocale(formRef);

      await flushPromises();

      expect(getLocale().t('odk_web_forms.submit.label')).toBe('Send');
    });
  });

  it.each([
    ['en', 'Head, Body, Arm'],
    ['es', 'Head, Body y Arm'],
  ])('formats a list for the language when it is %s', async (localeCode, expected) => {
    const { getLocale } = mountLocale(makeFormRef([makeLanguage('Language', localeCode)]));

    await vi.waitFor(() => {
      expect(getLocale().formatList(['Head', 'Body', 'Arm'])).toBe(expected);
    });
  });

  describe('normalizeMessages - empty string handling', () => {
    it('does not include empty translated strings', () => {
      const result = normalizeMessages({ 'odk_web_forms.submit.label': { string: '' } });

      expect(result['odk_web_forms.submit.label']).toBeUndefined();
    });

    it('includes non-empty translated strings', () => {
      const result = normalizeMessages({
        'odk_web_forms.geolocation.error': { string: 'Localisation indisponible.' },
      });

      expect(result['odk_web_forms.geolocation.error']).toBe('Localisation indisponible.');
    });

    it('empty strings do not override English fallback when merged', () => {
      const enMessages = { 'odk_web_forms.submit.label': 'Send' };
      const frNormalized = normalizeMessages({ 'odk_web_forms.submit.label': { string: '' } });
      const merged = { ...enMessages, ...frNormalized };

      expect(merged['odk_web_forms.submit.label']).toBe('Send');
    });

    it('non-empty strings override English fallback when merged', () => {
      const enMessages = { 'odk_web_forms.submit.label': 'Send' };
      const frNormalized = normalizeMessages({
        'odk_web_forms.submit.label': { string: 'Envoyer' },
      });
      const merged = { ...enMessages, ...frNormalized };

      expect(merged['odk_web_forms.submit.label']).toBe('Envoyer');
    });

    it('normalizes plain string values', () => {
      const result = normalizeMessages({ key: 'plain string' });

      expect(result['key']).toBe('plain string');
    });
  });
});
