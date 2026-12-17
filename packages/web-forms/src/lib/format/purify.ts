import DOMPurify, { type Config } from 'dompurify';

const DOM_PURIFY_SETTINGS = {
  ALLOWED_TAGS: [
    'b',
    'br',
    'div',
    'em',
    'i',
    'li',
    'ol',
    'p',
    'span',
    'strong',
    'table',
    'td',
    'tr',
    'u',
    'ul',
  ],
  ALLOWED_ATTR: ['style'],
};

const IMAGE_MAP_SVG_SETTINGS: Config & { RETURN_DOM_FRAGMENT: true } = {
  USE_PROFILES: { svg: true, svgFilters: true },
  ADD_TAGS: ['use'],
  FORBID_TAGS: ['a', 'animate', 'animateMotion', 'animateTransform', 'set'],
  // The image-map marks regions with its own `data-odk-*` attributes, so the SVG must not come with any
  ALLOW_DATA_ATTR: false,
  // A region's ID is its choice value. By default, IDs like "head" or "body" are removed.
  SANITIZE_DOM: false,
  RETURN_DOM_FRAGMENT: true,
};

const EXTERNAL_ADDRESS = /(?:https?:|(?<=["'(]))\/\/(?!www\.w3\.org\/)/gi;

export const url = (input: string): string | undefined => {
  // validate that the URL isn't a javascript prompt
  DOMPurify.removeAllHooks();
  DOMPurify.setConfig({ ALLOWED_TAGS: ['a'], ALLOWED_ATTR: ['href'] });
  if (DOMPurify.isValidAttribute('a', 'href', input)) {
    return input;
  }
};

export const html = (unsafeHtml: string): string => {
  DOMPurify.removeAllHooks();
  DOMPurify.setConfig(DOM_PURIFY_SETTINGS);
  return DOMPurify.sanitize(unsafeHtml);
};

export const imageMapSvg = (unsafeSvg: string): SVGSVGElement | null => {
  DOMPurify.removeAllHooks();
  DOMPurify.clearConfig();
  const internalSvg = unsafeSvg.replace(EXTERNAL_ADDRESS, 'data:,');
  return DOMPurify.sanitize(internalSvg, IMAGE_MAP_SVG_SETTINGS).querySelector('svg');
};
