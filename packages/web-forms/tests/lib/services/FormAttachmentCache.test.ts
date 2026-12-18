import { JRResourceURL } from '@getodk/common/jr-resources/JRResourceURL.ts';
import {
  AttachmentNotFoundError,
  FormAttachmentCache,
} from '@getodk/web-forms/lib/services/FormAttachmentCache.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('FormAttachmentCache', () => {
  const IMAGE = JRResourceURL.from('jr://images/shape.svg');
  const OTHER_IMAGE = JRResourceURL.from('jr://images/other.svg');

  const respond = (status = 200) => Promise.resolve(new Response('content', { status }));

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('downloads a file once when it is requested several times at the same time', async () => {
    const fetchAttachment = vi.fn(() => respond());
    const cache = new FormAttachmentCache(fetchAttachment);

    const [first, second] = await Promise.all([cache.getBlob(IMAGE), cache.getBlob(IMAGE)]);
    await cache.getBlob(OTHER_IMAGE);

    expect(second).toBe(first);
    expect(await first.text()).toBe('content');
    expect(fetchAttachment).toHaveBeenCalledTimes(2);
  });

  it('downloads the file again when the previous download failed', async () => {
    const fetchAttachment = vi.fn(() => respond()).mockImplementationOnce(() => respond(404));
    const cache = new FormAttachmentCache(fetchAttachment);

    await expect(cache.getBlob(IMAGE)).rejects.toThrow(AttachmentNotFoundError);

    expect(await (await cache.getBlob(IMAGE)).text()).toBe('content');
  });

  it('downloads the file again when the fetch function threw an error', async () => {
    const fetchAttachment = vi
      .fn(() => respond())
      .mockImplementationOnce(() => {
        throw new Error('offline');
      });
    const cache = new FormAttachmentCache(fetchAttachment);

    await expect(cache.getBlob(IMAGE)).rejects.toThrow('offline');

    expect(await (await cache.getBlob(IMAGE)).text()).toBe('content');
  });

  it('reuses the object URL of a file and revokes it when it is cleared', async () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    const cache = new FormAttachmentCache(() => respond());
    const blob = await cache.getBlob(IMAGE);

    const objectURL = cache.getObjectURL(blob);
    expect(cache.getObjectURL(blob)).toBe(objectURL);

    cache.clear();
    expect(revoke).toHaveBeenCalledExactlyOnceWith(objectURL);
  });
});
