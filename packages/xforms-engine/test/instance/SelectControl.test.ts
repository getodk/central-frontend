import { assert, describe, expect, it } from 'vitest';
import { createInstance } from '../../src/entrypoints/createInstance.ts';

describe('SelectControl', () => {
  const getWidget = async (type: string, appearance: string) => {
    const { root } = await createInstance(`
      <h:html xmlns="http://www.w3.org/2002/xforms" xmlns:h="http://www.w3.org/1999/xhtml">
        <h:head>
          <h:title>Select widget</h:title>
          <model>
            <instance><data id="select-widget"><shape /><meta><instanceID /></meta></data></instance>
          </model>
        </h:head>
        <h:body>
          <${type} ref="/data/shape" appearance="${appearance}">
            <label>Shape</label>
            <item><label>Circle</label><value>circle</value></item>
          </${type}>
        </h:body>
      </h:html>`);
    const select = root.currentState.children[0];
    assert(select?.nodeType === 'select');
    return select.widget;
  };

  it.each([
    ['select1', '', 'list'],
    ['select1', 'columns-2 no-buttons quick', 'list'],
    ['select1', 'search', 'dropdown'],
    ['select1', 'image-map', 'image-map'],
    ['select', 'image-map', 'image-map'],
    ['select1', 'image-map columns-2 quick', 'image-map'],
    ['select1', 'image-map label', 'field-list'],
    ['select', 'image-map list-nolabel', 'field-list'],
    ['select1', 'image-map list map', 'map'],
    ['select1', 'image-map map likert', 'likert'],
    ['select1', 'image-map likert minimal', 'dropdown'],
    ['select', 'image-map autocomplete', 'dropdown'],
    ['select', 'likert', 'list'],
    ['select', 'map', 'list'],
  ])('when a %s has the appearance "%s", the widget is %s', async (type, appearance, widget) => {
    expect(await getWidget(type, appearance)).toBe(widget);
  });
});
