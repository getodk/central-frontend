import type {
  JRResourceURL,
  JRResourceURLString,
} from '@getodk/common/jr-resources/JRResourceURL.ts';
import type { FetchFormAttachment } from '@getodk/xforms-engine';

export type ObjectURL = `blob:${string}`;

export class AttachmentNotFoundError extends Error {}

// Downloads each form attachment once, even when several questions ask for it at the same time.
export class FormAttachmentCache {
  private readonly blobs = new Map<JRResourceURLString, Promise<Blob>>();
  private readonly objectURLs = new Map<Blob, ObjectURL>();

  constructor(private readonly fetchFormAttachment: FetchFormAttachment) {}

  getBlob(resource: JRResourceURL): Promise<Blob> {
    const cached = this.blobs.get(resource.href);
    if (cached != null) {
      return cached;
    }

    const download = this.download(resource);
    this.blobs.set(resource.href, download);
    // A failed download is not kept, so it's retried the next time the attachment is needed.
    download.catch(() => this.blobs.delete(resource.href));
    return download;
  }

  getObjectURL(blob: Blob): ObjectURL {
    const existing = this.objectURLs.get(blob);
    if (existing != null) {
      return existing;
    }

    const objectURL = URL.createObjectURL(blob) as ObjectURL;
    this.objectURLs.set(blob, objectURL);
    return objectURL;
  }

  clear() {
    this.objectURLs.forEach((objectURL) => URL.revokeObjectURL(objectURL));
    this.objectURLs.clear();
    this.blobs.clear();
  }

  private async download(resource: JRResourceURL): Promise<Blob> {
    const response = await this.fetchFormAttachment(resource);
    if (!response.ok || response.status !== 200) {
      throw new AttachmentNotFoundError(resource.href);
    }

    return response.blob();
  }
}
