import FormQuestion from '@getodk/web-forms/components/form-layout/FormQuestion.vue';
import { FORM_ATTACHMENT_CACHE } from '@getodk/web-forms/lib/constants/injection-keys.ts';
import { FormAttachmentCache } from '@getodk/web-forms/lib/services/FormAttachmentCache.ts';
import { createInstance } from '@getodk/xforms-engine';
import { mount } from '@vue/test-utils';
import { assert, describe, expect, it, vi } from 'vitest';
import { nextTick, reactive } from 'vue';
import { globalMountOptions } from '../../../helpers.ts';

describe('Select with the image-map appearance', () => {
  const SVG = `
    <svg xmlns="http://www.w3.org/2000/svg">
      <style>.outline { fill: none; }</style>
      <rect id="rect" fill="#ff0000" />
      <g id="circle">
        <circle />
        <circle id="outline" class="outline" />
        <text id="caption">Circle</text>
      </g>
      <rect id="not-a-choice" />
    </svg>
`;

  const CHOICES = `
    <item><label>Rectangle</label><value>rect</value></item>
    <item><label>Circle</label><value>circle</value></item>
`;

  const FORM = `
    <h:html xmlns="http://www.w3.org/2002/xforms" xmlns:h="http://www.w3.org/1999/xhtml" xmlns:jr="http://openrosa.org/javarosa">
      <h:head>
        <h:title>Image map</h:title>
        <model>
          <itext>
            <translation lang="default">
              <text id="shape"><value form="image">jr://images/shapes.svg</value></text>
            </translation>
          </itext>
          <instance>
            <data id="image-map"><one /><many /><minimal /><meta><instanceID /></meta></data>
          </instance>
        </model>
      </h:head>
      <h:body>
        <select1 ref="/data/one" appearance="image-map"><label ref="jr:itext('shape')" />${CHOICES}</select1>
        <select ref="/data/many" appearance="image-map"><label ref="jr:itext('shape')" />${CHOICES}</select>
        <select1 ref="/data/minimal" appearance="image-map minimal"><label ref="jr:itext('shape')" />${CHOICES}</select1>
      </h:body>
    </h:html>`;

  const SELECTED_COLOR = 'rgb(0, 0, 255)';

  const mountQuestion = async (reference: string, imageStatus = 200, svg = SVG) => {
    const instance = await createInstance(FORM, { instance: { stateFactory: reactive } });
    const question = instance.root.currentState.children.find((child) => {
      return child.currentState.reference === reference;
    });
    assert(question?.nodeType === 'select');

    const attachmentCache = new FormAttachmentCache(() => {
      return Promise.resolve(new Response(svg, { status: imageStatus }));
    });
    const component = mount(FormQuestion, {
      props: { question },
      global: {
        ...globalMountOptions,
        provide: { ...globalMountOptions.provide, [FORM_ATTACHMENT_CACHE]: attachmentCache },
      },
      attachTo: document.body,
    });
    await vi.waitFor(() => {
      expect(component.find('.image-map-loading').exists()).toBe(false);
    });

    return { component, question };
  };

  const mountImageMap = async (reference: '/data/many' | '/data/one', imageStatus = 200) => {
    const { component, question } = await mountQuestion(reference, imageStatus);
    return { component, question, image: component.find('.image-map-svg').element.shadowRoot! };
  };

  const click = (image: ShadowRoot, selector: string) => {
    const shape = image.querySelector(selector)!;
    shape.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
  };

  const getFill = (image: ShadowRoot, selector: string): string => {
    return getComputedStyle(image.querySelector(selector)!).fill;
  };

  it('replaces the choice list and the label image when the image is loaded', async () => {
    const { component, image } = await mountImageMap('/data/one');

    expect(image.querySelector('svg')).not.toBeNull();
    expect(component.find('input').exists()).toBe(false);
    expect(component.find('.media-block').exists()).toBe(false);
  });

  it('shows an error and the regular list when the image cannot be used', async () => {
    const { component } = await mountImageMap('/data/one', 404);

    expect(component.findAll('input').length).toBe(2);
    expect(component.findAll('.media-block.broken-file').length).toBe(1);
  });

  it('shows the regular list when no choice has a region in the image', async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><rect id="not-a-choice" /></svg>';
    const { component } = await mountQuestion('/data/one', 200, svg);

    expect(component.findAll('input').length).toBe(2);
    expect(component.find('.media-block.broken-file').exists()).toBe(true);
    expect(component.find('.image-map-missing-regions').exists()).toBe(false);
  });

  it('shows the label image and no image map when the appearance is also minimal', async () => {
    const { component } = await mountQuestion('/data/minimal');

    expect(component.find('.image-map').exists()).toBe(false);
    expect(component.find('.media-block').exists()).toBe(true);
  });

  it('selects one region at a time when the question is a select one', async () => {
    const { question, image } = await mountImageMap('/data/one');

    click(image, '#rect');
    click(image, '#circle circle');
    click(image, '#not-a-choice');

    expect(question.currentState.value).toEqual(['circle']);
  });

  it('toggles regions when the question is a select multiple', async () => {
    const { question, image } = await mountImageMap('/data/many');

    click(image, '#rect');
    click(image, '#circle');
    click(image, '#rect');

    expect(question.currentState.value).toEqual(['circle']);
  });

  it('selects the region once when Enter is held down', async () => {
    const { question, image } = await mountImageMap('/data/many');
    const keys = { key: 'Enter', bubbles: true, composed: true };
    const region = image.querySelector('#rect')!;

    region.dispatchEvent(new KeyboardEvent('keydown', keys));
    region.dispatchEvent(new KeyboardEvent('keydown', { ...keys, repeat: true }));

    expect(question.currentState.value).toEqual(['rect']);
  });

  it('fills the selected region, except its text and outlines, when a region is selected', async () => {
    document.documentElement.style.setProperty('--odk-primary-background-color', SELECTED_COLOR);
    const { image } = await mountImageMap('/data/one');

    click(image, '#rect');
    await nextTick();

    expect(getFill(image, '#rect')).toBe(SELECTED_COLOR);
    expect(getFill(image, '#not-a-choice')).not.toBe(SELECTED_COLOR);

    click(image, '#circle');
    await nextTick();

    expect(getFill(image, '#rect')).toBe('rgb(255, 0, 0)');
    expect(getFill(image, '#circle circle')).toBe(SELECTED_COLOR);
    expect(getFill(image, '#outline')).toBe('none');
    expect(getFill(image, '#caption')).not.toBe(SELECTED_COLOR);
  });
});
