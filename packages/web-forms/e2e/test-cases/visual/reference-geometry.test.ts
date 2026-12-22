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

  test('shows the custom styles of the reference features', async () => {
    const mapComponent = formPage.map.getMapComponentLocator(
      'Geoshape with styled reference geometry'
    );
    await formPage.waitForNetworkIdle();
    await formPage.map.expectMapVisible(mapComponent);
    await formPage.map.scrollMapIntoView(mapComponent);

    await formPage.map.expectMapScreenshot(mapComponent, 'reference-geometry-custom-styles.png');
  });

  test('shows the custom styles of the features in a select from map, selected and saved', async () => {
    const mapComponent = formPage.map.getMapComponentLocator(
      'Select from map with styled features'
    );
    await formPage.waitForNetworkIdle();
    await formPage.map.expectMapVisible(mapComponent);
    await formPage.map.scrollMapIntoView(mapComponent);

    await formPage.map.expectMapScreenshot(mapComponent, 'select-map-custom-styles.png');

    await formPage.map.selectFeature(348, 413);
    await formPage.map.expectMapScreenshot(mapComponent, 'select-map-custom-styles-selected.png');

    await formPage.map.saveSelection(mapComponent);
    await formPage.map.expectMapScreenshot(mapComponent, 'select-map-custom-styles-saved.png');
  });
});
