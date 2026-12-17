import type { JRResourceURL } from '@getodk/common/jr-resources/JRResourceURL.ts';
import { FORM_ATTACHMENT_CACHE } from '@getodk/web-forms/lib/constants/injection-keys.ts';
import { imageMapSvg as sanitizeSvg } from '@getodk/web-forms/lib/format/purify.ts';
import type { FormAttachmentCache } from '@getodk/web-forms/lib/services/FormAttachmentCache.ts';
import type { SelectNode } from '@getodk/xforms-engine';
import { computed, inject, onWatcherCleanup, reactive, ref, shallowRef, watch } from 'vue';

export interface SvgFile {
  // The sanitized image, or `null` while it is loading.
  readonly svg: SVGSVGElement | null;
  readonly isUnavailable: boolean;
}

export const useSvgFile = (question: SelectNode): SvgFile => {
  const attachmentCache = inject<FormAttachmentCache>(FORM_ATTACHMENT_CACHE);
  const svg = shallowRef<SVGSVGElement | null>(null);
  const isUnavailable = ref(false);

  const labelImage = computed(() => question.currentState.label?.imageSource);
  const imageHref = computed(() => labelImage.value?.href);

  const fetchSvg = async (image: JRResourceURL | undefined): Promise<SVGSVGElement | null> => {
    if (image == null || attachmentCache == null) {
      return null;
    }

    try {
      const blob = await attachmentCache.getBlob(image);
      return sanitizeSvg(await blob.text());
    } catch {
      return null;
    }
  };

  const loadSvg = async (signal: AbortSignal) => {
    svg.value = null;
    isUnavailable.value = false;

    const loadedSvg = await fetchSvg(labelImage.value);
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

  watch(imageHref, () => reloadSvg(), { immediate: true });

  return reactive({ svg, isUnavailable });
};
