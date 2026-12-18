import shadowStyles from '@getodk/web-forms/components/common/image-map/image-map-shadow.css?raw';
import { makeResponsive } from '@getodk/web-forms/components/common/image-map/responsive-svg.ts';
import {
  useSvgFile,
  type SvgFile,
} from '@getodk/web-forms/components/common/image-map/useSvgFile.ts';
import type { SelectItem, SelectNode } from '@getodk/xforms-engine';
import { computed, reactive, watchEffect, type ShallowRef } from 'vue';

const REGION_ATTRIBUTE = 'data-odk-region';
const SELECTED_ATTRIBUTE = 'data-odk-selected';
const OUTLINE_ATTRIBUTE = 'data-odk-outline';
const REGION_LABEL_ATTRIBUTE = 'data-odk-region-label';
const REGION_LABEL_SELECTOR = `:scope > [${REGION_LABEL_ATTRIBUTE}]`;
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const DEFINITION_ELEMENTS = 'defs, symbol, clipPath, mask, pattern, marker';

type Region = SVGGraphicsElement;

interface ImageMap extends SvgFile {
  readonly labelsWithoutRegion: readonly string[];
  readonly selectedLabels: readonly string[];
  readonly getRegionValue: (event: Event) => string | undefined;
}

// Keeps the styles and IDs of the SVG separate from the page and other questions.
const createShadowRoot = (element: HTMLElement): ShadowRoot => {
  const root = element.attachShadow({ mode: 'open' });
  const styles = new CSSStyleSheet();
  styles.replaceSync(shadowStyles);
  root.adoptedStyleSheets = [styles];
  return root;
};

const getLabelElement = (region: Region): Element => {
  const existingTitle = region.querySelector(REGION_LABEL_SELECTOR);
  if (existingTitle != null) {
    return existingTitle;
  }

  const title = document.createElementNS(SVG_NAMESPACE, 'title');
  title.setAttribute(REGION_LABEL_ATTRIBUTE, '');
  region.prepend(title);
  return title;
};

// Has to run before the region is first selected, because selecting changes the fill.
const markOutlineShapes = (region: Region) => {
  Array.from(region.querySelectorAll('*'))
    .filter((shape) => getComputedStyle(shape).fill === 'none')
    .forEach((shape) => shape.setAttribute(OUTLINE_ATTRIBUTE, ''));
};

const drawSvg = (root: ShadowRoot, svg: SVGSVGElement | null) => {
  if (svg == null) {
    root.replaceChildren();
    return;
  }

  root.replaceChildren(svg);
  makeResponsive(svg);
};

const getShadowRoot = (host: HTMLElement | null): ShadowRoot | null => {
  if (host == null) {
    return null;
  }

  return host.shadowRoot ?? createShadowRoot(host);
};

const findRegion = (svg: SVGSVGElement | null, option: SelectItem): Array<[string, Region]> => {
  const element = svg?.getElementById(option.value);
  const isRegion =
    element instanceof SVGGraphicsElement && element.closest(DEFINITION_ELEMENTS) == null;
  return isRegion ? [[option.value, element]] : [];
};

const updateRegion = (
  region: Region,
  option: SelectItem,
  isSelected: boolean,
  isReadonly: boolean
) => {
  if (!region.hasAttribute(REGION_ATTRIBUTE)) {
    markOutlineShapes(region);
  }

  region.setAttribute(REGION_ATTRIBUTE, '');
  region.toggleAttribute(SELECTED_ATTRIBUTE, isSelected);
  region.tabIndex = isReadonly ? -1 : 0;
  getLabelElement(region).textContent = option.label.asString;
};

export const useImageMap = (
  question: SelectNode,
  host: Readonly<ShallowRef<HTMLElement | null>>
): ImageMap => {
  const svgFile = useSvgFile(question);

  const regionsByValue = computed<ReadonlyMap<string, Region>>(() => {
    const options = question.currentState.valueOptions;
    const regions = options.flatMap((option) => findRegion(svgFile.svg, option));
    return new Map(regions);
  });

  const hasNoMatchingRegion = computed(() => {
    const hasOptions = question.currentState.valueOptions.length > 0;
    return svgFile.svg != null && hasOptions && regionsByValue.value.size === 0;
  });

  const isUnavailable = computed(() => svgFile.isUnavailable || hasNoMatchingRegion.value);
  const svg = computed(() => (isUnavailable.value ? null : svgFile.svg));

  const labelsWithoutRegion = computed(() => {
    return question.currentState.valueOptions
      .filter((option) => !regionsByValue.value.has(option.value))
      .map((option) => option.label.asString);
  });

  const selectedLabels = computed(() => {
    const selectedValues = question.currentState.value;
    return question.currentState.valueOptions
      .filter((option) => selectedValues.includes(option.value))
      .map((option) => option.label.asString);
  });

  const isRegion = (target: EventTarget): boolean => {
    return target instanceof Element && regionsByValue.value.get(target.id) === target;
  };

  const getRegionValue = (event: Event): string | undefined => {
    const region = event.composedPath().find((target) => isRegion(target));
    if (region instanceof Element) {
      return region.id;
    }

    return undefined;
  };

  const resetRemovedRegions = (root: ShadowRoot) => {
    Array.from(root.querySelectorAll(`[${REGION_ATTRIBUTE}]`))
      .filter((element) => !isRegion(element))
      .forEach((region) => {
        region.querySelector(REGION_LABEL_SELECTOR)?.remove();
        region.removeAttribute(REGION_ATTRIBUTE);
        region.removeAttribute(SELECTED_ATTRIBUTE);
        region.removeAttribute('tabindex');
      });
  };

  const updateRegions = () => {
    const selectedValues = new Set(question.currentState.value);
    const isReadonly = question.currentState.readonly;
    question.currentState.valueOptions.forEach((option) => {
      const region = regionsByValue.value.get(option.value);
      if (region != null) {
        updateRegion(region, option, selectedValues.has(option.value), isReadonly);
      }
    });
  };

  const drawImageMap = () => {
    const root = getShadowRoot(host.value);
    if (root == null) {
      return;
    }

    // Draw the image first, because its styles can't be read until it is in the page.
    if (root.firstElementChild !== svg.value) {
      drawSvg(root, svg.value);
    }

    resetRemovedRegions(root);
    updateRegions();
  };

  watchEffect(() => drawImageMap());

  return reactive({ svg, isUnavailable, labelsWithoutRegion, selectedLabels, getRegionValue });
};
