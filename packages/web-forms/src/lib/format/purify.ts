import DOMPurify from 'dompurify';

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

export const url = (input: string): string | undefined => {
  // validate that the URL isn't a javascript prompt
  DOMPurify.removeAllHooks();
  DOMPurify.setConfig({ ALLOWED_TAGS: ['a'], ALLOWED_ATTR: ['href'] });
  if (!DOMPurify.isValidAttribute('a', 'href', input)) {
    return 'about:blank';
  }
  return input;
};

export const html = (unsafeHtml: string): string => {
  DOMPurify.removeAllHooks();
  DOMPurify.setConfig(DOM_PURIFY_SETTINGS);
  return DOMPurify.sanitize(unsafeHtml);
};
