import { test } from '@playwright/test';
import { BrowserContext } from 'playwright-core';
import { stubMapTiles } from '../../map-tiles.ts';
import { FillFormPage } from '../../page-objects/pages/FillFormPage.ts';

test.describe('Reference geometry (Visual)', () => {
  let formPage: FillFormPage;
  let context: BrowserContext;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext();
    await stubMapTiles(context);
    const page = await context.newPage();
    formPage = await FillFormPage.loadForm(page, 'reference-geometry.xml');
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('shows the reference features under the answer', async () => {
    const mapComponent = formPage.map.getMapComponentLocator('Geoshape with reference geometry');
    await formPage.waitForNetworkIdle();
    await formPage.map.expectMapVisible(mapComponent);
    await formPage.map.scrollMapIntoView(mapComponent);

    await formPage.map.expectMapScreenshot(mapComponent, 'reference-geometry-under-answer.png');
  });
});
