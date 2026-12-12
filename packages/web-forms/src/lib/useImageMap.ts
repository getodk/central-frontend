import type {
  JRResourceURL,
  JRResourceURLString,
} from '@getodk/common/jr-resources/JRResourceURL.ts';
import {
  FORM_IMAGE_MAP_CACHE,
  FORM_OPTIONS,
} from '@getodk/web-forms/lib/constants/injection-keys.ts';
import { imageMapSvg as sanitizeSvg } from '@getodk/web-forms/lib/format/purify.ts';
import type { FormOptions } from '@getodk/web-forms/lib/init/load-form-state.ts';
import type { SelectNode } from '@getodk/xforms-engine';
import { computed, inject, onWatcherCleanup, reactive, ref, shallowRef, watch } from 'vue';

// The sanitized images of a form, by file, while or after they are loaded
type ImageMapCache = Map<JRResourceURLString, Promise<SVGSVGElement | null>>;

interface ImageMap {
  // The sanitized image, or `null` while it is loading.
  readonly svg: SVGSVGElement | null;
  // The image can't be used, so the question shows an error and a regular select.
  readonly isUnavailable: boolean;
}

// When several questions use the same SVG file, it is downloaded once, and each question gets its own copy.
export const useImageMap = (question: SelectNode): ImageMap => {
  const formOptions = inject<FormOptions>(FORM_OPTIONS);
  const cache = inject<ImageMapCache>(FORM_IMAGE_MAP_CACHE, new Map());
  const svg = shallowRef<SVGSVGElement | null>(null);
  const isUnavailable = ref(false);

  const labelImage = computed(() => question.currentState.label?.imageSource);
  const imageHref = computed(() => labelImage.value?.href);

  const fetchSvg = async (image: JRResourceURL): Promise<SVGSVGElement | null> => {
    if (formOptions?.fetchFormAttachment == null) {
      return null;
    }

    try {
      const response = await formOptions.fetchFormAttachment(image);
      if (!response.ok || response.status !== 200) {
        return null;
      }

      return sanitizeSvg(await response.text());
    } catch {
      return null;
    }
  };

  const fetchSvgOnce = (image: JRResourceURL): Promise<SVGSVGElement | null> => {
    const cached = cache.get(image.href);
    if (cached != null) {
      return cached;
    }

    const loading = fetchSvg(image);
    cache.set(image.href, loading);
    return loading;
  };

  const copySvg = async (image: JRResourceURL | undefined): Promise<SVGSVGElement | null> => {
    if (image == null) {
      return null;
    }

    const original = await fetchSvgOnce(image);
    if (original == null) {
      // Not kept, so it's retried the next time the question is shown.
      cache.delete(image.href);
      return null;
    }

    return original.cloneNode(true) as SVGSVGElement;
  };

  const loadSvg = async (signal: AbortSignal) => {
    svg.value = null;
    isUnavailable.value = false;

    const loadedSvg = await copySvg(labelImage.value);
    if (signal.aborted) {
      return;
    }

    svg.value = loadedSvg;
    isUnavailable.value = loadedSvg == null;
  };

  const reloadSvg = () => {
    const controller = new AbortController();
    onWatcherCleanup(() => {
      controller.abort();
    });

    void loadSvg(controller.signal);
  };

  watch(imageHref, reloadSvg, { immediate: true });

  return reactive({ svg, isUnavailable });
};
