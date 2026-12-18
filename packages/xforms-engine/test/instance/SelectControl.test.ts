import { assert, describe, expect, it } from 'vitest';
import { createInstance } from '../../src/entrypoints/createInstance.ts';

describe('SelectControl', () => {
  const getMainAppearance = async (type: string, appearances: string) => {
    const { root } = await createInstance(`
      <h:html xmlns="http://www.w3.org/2002/xforms" xmlns:h="http://www.w3.org/1999/xhtml">
        <h:head>
          <h:title>Select appearance</h:title>
          <model>
            <instance><data id="select-appearance"><shape /><meta><instanceID /></meta></data></instance>
          </model>
        </h:head>
        <h:body>
          <${type} ref="/data/shape" appearance="${appearances}">
            <label>Shape</label>
            <item><label>Circle</label><value>circle</value></item>
          </${type}>
        </h:body>
      </h:html>`);
    const select = root.currentState.children[0];
    assert(select?.nodeType === 'select');
    return select.mainAppearance;
  };

  it.each([
    ['select1', '', 'default'],
    ['select1', 'columns-2 no-buttons quick', 'default'],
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
    ['select', 'likert', 'default'],
    ['select', 'map', 'default'],
  ])(
    'when a %s has the appearances "%s", the main one is %s',
    async (type, appearances, expected) => {
      expect(await getMainAppearance(type, appearances)).toBe(expected);
    }
  );
});
