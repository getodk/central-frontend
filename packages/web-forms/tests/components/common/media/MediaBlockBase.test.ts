import { JRResourceURL } from '@getodk/common/jr-resources/JRResourceURL.ts';
import MediaBlockBase from '@getodk/web-forms/components/common/media/MediaBlockBase.vue';
import { FORM_ATTACHMENT_CACHE } from '@getodk/web-forms/lib/constants/injection-keys.ts';
import { FormAttachmentCache } from '@getodk/web-forms/lib/services/FormAttachmentCache.ts';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { globalMountOptions } from '../../../helpers.ts';

describe('MediaBlockBase', () => {
  const IMAGE = JRResourceURL.from('jr://images/first.png');
  const OTHER_IMAGE = JRResourceURL.from('jr://images/second.png');

  const mountMedia = (cache: FormAttachmentCache, resourceUrl = IMAGE) => {
    return mount(MediaBlockBase, {
      props: { resourceUrl, alt: 'Image', brokenFileImage: 'broken-image.svg' },
      slots: { default: '<template #default="{ mediaUrl }"><i>{{ mediaUrl }}</i></template>' },
      global: {
        ...globalMountOptions,
        provide: { ...globalMountOptions.provide, [FORM_ATTACHMENT_CACHE]: cache },
      },
    });
  };

  const createDownload = () => {
    const download: { finish?: (response: Response) => void } = {};
    const response = new Promise<Response>((resolve) => {
      download.finish = resolve;
    });
    return { response, finish: (content: string) => download.finish?.(new Response(content)) };
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('downloads a file once when two questions show it', async () => {
    const fetchAttachment = vi.fn(() => Promise.resolve(new Response('content')));
    const cache = new FormAttachmentCache(fetchAttachment);

    const first = mountMedia(cache);
    const second = mountMedia(cache);
    await vi.waitFor(() => expect(second.find('i').exists()).toBe(true));

    expect(first.get('i').text()).toMatch(/^blob:/);
    expect(second.get('i').text()).toBe(first.get('i').text());
    expect(fetchAttachment).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['is missing', () => Promise.resolve(new Response('', { status: 404 })), 'not_found'],
    ['cannot be downloaded', () => Promise.reject(new Error('offline')), 'unknown'],
  ])('shows an error when the file %s', async (_, fetchAttachment, error) => {
    const component = mountMedia(new FormAttachmentCache(fetchAttachment));
    await flushPromises();

    expect(component.get('.media-error-message').text()).toBe(`media_block.${error}.error`);
  });

  it('shows the latest file when the previous one finishes downloading later', async () => {
    const first = createDownload();
    const cache = new FormAttachmentCache((resource) => {
      return resource.href === IMAGE.href
        ? first.response
        : Promise.resolve(new Response('second'));
    });
    const component = mountMedia(cache);

    await component.setProps({ resourceUrl: OTHER_IMAGE });
    await vi.waitFor(() => expect(component.find('i').exists()).toBe(true));
    const mediaUrl = component.get('i').text();
    first.finish('first');
    await flushPromises();

    expect(component.get('i').text()).toBe(mediaUrl);
  });

  it('does not create an object URL when it is removed before the download finishes', async () => {
    const createObjectURL = vi.spyOn(URL, 'createObjectURL');
    const download = createDownload();
    const cache = new FormAttachmentCache(() => download.response);
    const component = mountMedia(cache);

    component.unmount();
    download.finish('content');
    await cache.getBlob(IMAGE);
    await flushPromises();

    expect(createObjectURL).not.toHaveBeenCalled();
  });
});
