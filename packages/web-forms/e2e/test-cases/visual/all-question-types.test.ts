import { Locator, test } from '@playwright/test';
import { BrowserContext } from 'playwright-core';
import { FillFormPage } from '../../page-objects/pages/FillFormPage.ts';
import { stubGoogleMaps, stubMapTiles, stubPlaceSearchFailure } from '../../map-tiles.ts';
import { expectScreenshot } from '../../screenshot.js';

test.describe('All Question Types (Visual)', () => {
  let formPage: FillFormPage;
  let context: BrowserContext;

  /**
   * Opens the form once and runs all test cases to optimize suite execution speed.
   */
  test.beforeAll(async ({ browser }) => {
    const permissions = ['geolocation'];
    if (browser.browserType().name() === 'chromium') {
      permissions.push('clipboard-write');
    }

    context = await browser.newContext({
      geolocation: { latitude: -28.996, longitude: 134.762 }, // South Australia,
      permissions: permissions,
    });
    await stubMapTiles(context);
    const page = await context.newPage();

    formPage = await FillFormPage.loadForm(page, 'all-question-types-v2024091201-3.xml');
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test.describe('text with url appearance', () => {
    test('shows launch button', async () => {
      const url = formPage.page.locator('.question-container', {
        hasText: 'URL',
      });
      await expectScreenshot({
        page: formPage.page,
        locator: url,
        screenshotName: 'url-appearance.png',
        width: 834,
        height: 167,
      });
    });
  });

  test.describe('Select one with image-map appearance', () => {
    test.beforeAll(async () => {
      await formPage.waitForNetworkIdle();
      await formPage.text.expectHint(
        'select_one with type image-map appearance and image body.svg'
      );
    });

    test('highlights the region and shows its label when a region is clicked', async () => {
      const select = formPage.page.locator('.question-container', {
        hasText: 'Image select one',
      });
      await formPage.waitForQuestionsLoaded();
      await select.locator('#head').click();
      await expectScreenshot({
        page: formPage.page,
        locator: select,
        screenshotName: 'image-map-selected-region.png',
        width: 834,
        height: 570,
      });
    });
  });

  test.describe('Select one from map', () => {
    let mapComponent: Locator;

    test.beforeAll(async () => {
      await formPage.waitForNetworkIdle();
      await formPage.text.expectHint(
        'select_one type with map appearance. Choices are loaded from a GeoJSON attachment'
      );
      mapComponent = formPage.map.getMapComponentLocator('Map');
    });

    test.beforeEach(async () => {
      await formPage.waitForNetworkIdle();
      await formPage.map.expectMapVisible(mapComponent);
      await formPage.map.scrollMapIntoView(mapComponent);
    });

    test('renders map, selects feature, and saves selection', async () => {
      await formPage.map.expectMapScreenshot(mapComponent, 'select-map-initial-state.png');

      await formPage.map.selectFeature(700, 222);
      await formPage.map.expectMapScreenshot(mapComponent, 'select-map-point-selected.png');

      await formPage.map.saveSelection(mapComponent);
      await formPage.map.expectMapScreenshot(mapComponent, 'select-map-point-saved.png');
      await formPage.map.closeProperties(mapComponent);
    });

    test('toggles full screen and verifies more surface map is visible', async () => {
      await formPage.map.toggleFullScreen(mapComponent);
      await formPage.map.expectFullScreenActive(mapComponent);
      await formPage.map.expectMapScreenshot(mapComponent, 'select-map-full-screen.png', true);
      await formPage.map.exitFullScreen(mapComponent);
    });

    test('zooms in and out, pans the map and zooms to fit all features', async () => {
      await formPage.map.zoomOut(mapComponent, 2);
      await formPage.map.expectMapScreenshot(mapComponent, 'select-map-zoom-out.png');
      await formPage.map.zoomIn(mapComponent, 3);
      await formPage.map.expectMapScreenshot(mapComponent, 'select-map-zoom-in.png');
      await formPage.map.panMap(mapComponent, 300, -200);
      await formPage.map.expectMapScreenshot(mapComponent, 'select-map-panning.png');
      await formPage.map.zoomToFitAll(mapComponent);
      await formPage.map.expectMapScreenshot(
        mapComponent,
        'select-map-zoom-to-fit-all-features.png'
      );
    });

    test('opens details of saved feature and remove saved feature', async () => {
      await formPage.map.viewDetailsOfSavedFeature(mapComponent);
      await formPage.map.expectMapScreenshot(mapComponent, 'select-map-view-details.png');
      await formPage.map.removeSavedFeature(mapComponent);
      await formPage.map.expectMapScreenshot(mapComponent, 'select-map-removed-saved-feature.png');
      await formPage.map.closeProperties(mapComponent);
    });

    test('zooms to current location', async () => {
      await formPage.waitForNetworkIdle();
      await formPage.map.scrollMapIntoView(mapComponent);
      await formPage.map.centerCurrentLocation(mapComponent);
      await formPage.map.expectMapScreenshot(mapComponent, 'select-map-zoom-current-location.png');
    });
  });

  test.describe('Geopoint with "placement-map" appearance', () => {
    let mapComponent: Locator;

    test.beforeAll(async () => {
      await formPage.waitForNetworkIdle();
      await formPage.text.expectHint('geopoint type with placement-map appearance');
      mapComponent = formPage.map.getMapComponentLocator(
        'Point that can be manually-entered on map'
      );
    });

    test.beforeEach(async () => {
      await formPage.waitForNetworkIdle();
      await formPage.map.expectMapVisible(mapComponent);
      await formPage.map.scrollMapIntoView(mapComponent);
    });

    test('renders overlay and taps on button to start the action', async () => {
      await formPage.map.expectMapScreenshot(mapComponent, 'placement-map-initial-state.png');
      await formPage.map.centerCurrentLocation(mapComponent);
      await formPage.waitForNetworkIdle();
      await formPage.map.scrollMapIntoView(mapComponent);
      await formPage.map.expectMapScreenshot(mapComponent, 'placement-map-current-location.png');
    });

    test('adds a new point elsewhere, removes saved point', async () => {
      await formPage.map.tapToAddPoint(mapComponent, 100, 100);
      await formPage.map.expectMapScreenshot(mapComponent, 'placement-map-new-point-saved.png');

      await formPage.map.removeSavedPoint(mapComponent);
      await formPage.map.expectMapScreenshot(mapComponent, 'placement-map-point-removed.png');
    });
  });

  test.describe('Geopoint with "maps" appearance', () => {
    let mapComponent: Locator;

    test.beforeAll(async () => {
      await formPage.waitForNetworkIdle();
      await formPage.text.expectHint('geopoint type with maps appearance');
      mapComponent = formPage.map.getMapComponentLocator('Point with user confirmation on map');
    });

    test.beforeEach(async () => {
      await formPage.waitForNetworkIdle();
      await formPage.map.expectMapVisible(mapComponent);
      await formPage.map.scrollMapIntoView(mapComponent);
    });

    test('renders overlay and taps on button to start the action', async () => {
      await formPage.map.expectMapScreenshot(mapComponent, 'geopoint-maps-initial-state.png');
      await formPage.map.getLocationFromOverlay(mapComponent);
      await formPage.waitForNetworkIdle();
      await formPage.map.scrollMapIntoView(mapComponent);
      await formPage.map.expectMapScreenshot(mapComponent, 'geopoint-maps-current-location.png');
    });

    test('removes saved point', async () => {
      await formPage.map.removeSavedPoint(mapComponent);
      await formPage.map.expectMapScreenshot(mapComponent, 'geopoint-maps-initial-state.png');
    });
  });

  test.describe('Geoshape', () => {
    let mapComponent: Locator;

    test.beforeAll(async () => {
      await formPage.waitForNetworkIdle();
      await formPage.text.expectHint('geoshape type with no appearance');
      mapComponent = formPage.map.getMapComponentLocator(
        'Polygon that can be either manually-entered or automatically recorded on a map'
      );
    });

    test.beforeEach(async () => {
      await formPage.waitForNetworkIdle();
      await formPage.map.expectMapVisible(mapComponent);
      await formPage.map.scrollMapIntoView(mapComponent);
    });

    test('autocloses shape when adding vertices', async () => {
      await formPage.map.expectMapScreenshot(mapComponent, 'geoshape-initial-state.png');
      await formPage.waitForNetworkIdle();
      await formPage.map.scrollMapIntoView(mapComponent);
      await formPage.map.tapToAddPoint(mapComponent, 100, 100);
      await formPage.map.tapToAddPoint(mapComponent, 150, -50);
      await formPage.map.expectMapScreenshot(mapComponent, 'geoshape-uncompleted-polygon.png');
      await formPage.map.tapToAddPoint(mapComponent, 50, -150);
      await formPage.map.expectMapScreenshot(mapComponent, 'geoshape-autoclose-polygon.png');
    });
  });

  test.describe('Geotrace', () => {
    let mapComponent: Locator;

    test.beforeAll(async () => {
      await formPage.waitForNetworkIdle();
      await formPage.text.expectHint('geotrace type with no appearance');
      mapComponent = formPage.map.getMapComponentLocator(
        'Line that can be either manually-entered or automatically recorded on a map'
      );
    });

    test.beforeEach(async () => {
      await formPage.waitForNetworkIdle();
      await formPage.map.expectMapVisible(mapComponent);
      await formPage.map.scrollMapIntoView(mapComponent);
    });

    test('should not autoclose the trace when adding vertices', async () => {
      await formPage.map.expectMapScreenshot(mapComponent, 'geotrace-initial-state.png');
      await formPage.waitForNetworkIdle();
      await formPage.map.scrollMapIntoView(mapComponent);
      await formPage.map.tapToAddPoint(mapComponent, 100, 100);
      await formPage.map.tapToAddPoint(mapComponent, 150, -50);
      await formPage.map.expectMapScreenshot(mapComponent, 'geotrace-two-points.png');
      await formPage.map.tapToAddPoint(mapComponent, 50, -75);
      await formPage.map.expectMapScreenshot(mapComponent, 'geoshape-three-points.png');
    });
  });
});

test.describe('All Question Types - Geolocation permission denied', () => {
  let formPage: FillFormPage;
  let context: BrowserContext;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({
      permissions: [],
    });
    await stubMapTiles(context);
    const page = await context.newPage();
    formPage = await FillFormPage.loadForm(page, 'all-question-types-v2024091201-3.xml');
    await formPage.waitForNetworkIdle();
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('select from map displays error when zooming to current location', async () => {
    const mapComponent = formPage.map.getMapComponentLocator('Map');
    await formPage.map.scrollMapIntoView(mapComponent);
    await formPage.map.requestCurrentLocation(mapComponent);
    await formPage.map.expectErrorMessage(
      mapComponent,
      'Cannot access location',
      'Grant location permission in the browser settings and make sure location is turned on.'
    );
  });
});

test.describe('All Question Types - Map layers and search', () => {
  // Tests share map state, so a retry reruns them all.
  test.describe.configure({ mode: 'serial' });

  let formPage: FillFormPage;
  let context: BrowserContext;
  let mapComponent: Locator;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext();
    await stubGoogleMaps(context);
    const page = await context.newPage();
    formPage = await FillFormPage.loadForm(page, 'all-question-types-v2024091201-3.xml', {
      mapProvider: 'google',
    });
    await formPage.waitForNetworkIdle();
    await formPage.text.expectHint(
      'select_one type with map appearance. Choices are loaded from a GeoJSON attachment'
    );
    mapComponent = formPage.map.getMapComponentLocator('Map');
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test.beforeEach(async () => {
    await formPage.waitForNetworkIdle();
    await formPage.map.expectMapVisible(mapComponent);
    await formPage.map.scrollMapIntoView(mapComponent);
  });

  test('switches between map layers', async () => {
    await formPage.map.openBaseLayerPicker(mapComponent);
    await formPage.map.expectMapScreenshot(mapComponent, 'map-layer-picker.png');

    await formPage.map.selectBaseLayer(mapComponent, 'Satellite');
    await formPage.map.expectMapScreenshot(mapComponent, 'map-satellite-layer.png');

    await formPage.map.selectBaseLayer(mapComponent, 'Default');
    await formPage.map.closeBaseLayerPicker(mapComponent);
  });

  test('searches a place and shows it on the map', async () => {
    await formPage.map.searchPlace(mapComponent, 'Coober Pedy');
    await formPage.map.expectMapScreenshot(mapComponent, 'map-search-results.png');

    await formPage.map.selectPlace(mapComponent, 'Coober Pedy SA 5723, Australia');
    await formPage.map.expectMapScreenshot(mapComponent, 'map-place-shown.png');
  });

  test('shows an error when the search fails', async () => {
    await stubPlaceSearchFailure(formPage.page);
    await formPage.map.searchPlace(mapComponent, 'Coober Pedy Airport');
    await formPage.map.expectMapScreenshot(mapComponent, 'map-search-error.png');
  });
});
