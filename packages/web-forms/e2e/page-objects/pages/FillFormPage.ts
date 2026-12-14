import { expect, Page } from '@playwright/test';
import { GeopointControl } from '../controls/GeopointControl.js';
import { InputControl } from '../controls/InputControl.js';
import { MapControl } from '../controls/MapControl.js';
import { NoteControl } from '../controls/NoteControl.js';
import { PaginationControl } from '../controls/PaginationControl.js';
import { RangeControl } from '../controls/RangeControl.js';
import { RepeatControl } from '../controls/RepeatControl.js';
import { SelectControl } from '../controls/SelectControl.js';
import { TextControl } from '../controls/TextControl.js';

const BASE_URL = 'http://localhost:5173';

interface ClientOptions {
  mapProvider?: 'google';
}

const buildFormUrl = (formId: string, clientOptions: ClientOptions) => {
  const url = new URL(`${BASE_URL}/form/${formId}`);
  if (clientOptions.mapProvider) {
    url.searchParams.set('mapProvider', clientOptions.mapProvider);
  }
  return url.toString();
};

export class FillFormPage {
  public readonly page: Page;
  public readonly geopoint: GeopointControl;
  public readonly input: InputControl;
  public readonly map: MapControl;
  public readonly pagination: PaginationControl;
  public readonly range: RangeControl;
  public readonly repeat: RepeatControl;
  public readonly text: TextControl;
  public readonly select: SelectControl;
  public readonly note: NoteControl;

  static async loadForm(page: Page, formId: string, clientOptions: ClientOptions = {}) {
    await page.goto(buildFormUrl(formId, clientOptions));
    const formPage = new FillFormPage(page);
    const formWrapper = page.locator('.form-wrapper');
    await expect(formWrapper).toBeVisible();
    return formPage;
  }

  constructor(page: Page) {
    this.page = page;

    this.geopoint = new GeopointControl(page);
    this.input = new InputControl(page);
    this.map = new MapControl(page);
    this.pagination = new PaginationControl(page);
    this.range = new RangeControl(page);
    this.repeat = new RepeatControl(page);
    this.text = new TextControl(page);
    this.select = new SelectControl(page);
    this.note = new NoteControl(page);
  }

  async copyToClipboard(valueToCopy: string) {
    await this.page.evaluate((value) => {
      return navigator.clipboard.writeText(value);
    }, valueToCopy);
  }

  async waitForNetworkIdle() {
    return this.page.waitForLoadState('networkidle');
  }

  // Some questions load late and push the ones below them down.
  async waitForQuestionsLoaded() {
    await expect(this.page.locator('.async-loader-spinner')).toHaveCount(0);
  }

  async reload() {
    await this.page.reload();
  }
}
