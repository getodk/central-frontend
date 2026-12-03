import type {
  AnchorMarkdownNode,
  HtmlMarkdownNode,
  ParentMarkdownNode,
  StyledMarkdownNode,
} from '@getodk/xforms-engine';
import type { StyleValue } from 'vue';
import { html, url } from './purify';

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

export const getStylePropertyMap = (node: ParentMarkdownNode): StyleValue | undefined => {
  const properties = (node as StyledMarkdownNode).properties;
  if (properties) {
    return properties.style as StyleValue;
  }
};

export const getUrl = (node: ParentMarkdownNode): string | undefined => {
  if (node.elementName === 'a') {
    return url((node as AnchorMarkdownNode).url);
  }
};

export const purify = (node: HtmlMarkdownNode): string => {
  return html(node.unsafeHtml);
};
