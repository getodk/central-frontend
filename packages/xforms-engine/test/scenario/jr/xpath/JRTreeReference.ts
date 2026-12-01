import type { CustomInspectable } from '../../assertion/vitest/shared-extension-types.ts';
import type { JSONValue } from '../../../types/JSONValue.ts';

/**
 * @todo Hopefully we can keep this interface extremely minimal. It currently
 * exists only to allow tests calling into it to type check.
 */
export class JRTreeReference implements CustomInspectable {
  constructor(readonly xpathReference: string) {}

  inspectValue(): JSONValue {
    return this.xpathReference;
  }
}
