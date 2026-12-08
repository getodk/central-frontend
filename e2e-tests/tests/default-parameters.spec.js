import { expect } from '@playwright/test';
import BackendClient from '../backend-client';
import { login, test } from '../util';

const appUrl = process.env.ODK_URL;
const projectId = process.env.PROJECT_ID;

let simpleForm;
let backendClient;

test.beforeAll(async ({ playwright }, testInfo) => {
  backendClient = new BackendClient(playwright, `${testInfo.project.name}_wf`, projectId);
  await backendClient.alwaysHideModal();
  simpleForm = await backendClient.createForm();
});

test.afterAll(async () => {
  await backendClient.dispose();
});

test.describe('Default Parameters', () => {

  test.only('binds value into form using full path', async ({ page }) => {
    await login(page);
    await page.goto(`${appUrl}/projects/${projectId}/forms/${simpleForm.xmlFormId}/submissions/new?d[/data/first_name]=will i am`);

    await page.addScriptTag({ content: 'console.log("csp test");' });
    await page.evaluate(() => eval('1 + 1'));
    await page.evaluate(() => {
      const el = document.createElement('div');
      el.setAttribute('style', 'color: red;');
      document.body.appendChild(el);
    });
    await page.evaluate(() => {
      const img = document.createElement('img');
      img.src = 'https://example.com/blocked-csp-test.png';
      document.body.appendChild(img);
    });
    await page.evaluate(() => {
      fetch('https://example.com/blocked-csp-fetch').catch(() => {});
    });

    await page.getByRole('button', { name: 'send' }).click();
    await expect(page.getByRole('heading', { name: 'Submitted' })).toBeVisible();
    const xml = await backendClient.getLastSubmission(simpleForm.xmlFormId);
    expect(xml).toContain('<first_name>will i am</first_name>');
  });

  test('binds value into form using relative path', async ({ page }) => {
    await login(page);
    await page.goto(`${appUrl}/projects/${projectId}/forms/${simpleForm.xmlFormId}/submissions/new?d[first_name]=mary`);
    await page.getByRole('button', { name: 'send' }).click();
    await expect(page.getByRole('heading', { name: 'Submitted' })).toBeVisible();
    const xml = await backendClient.getLastSubmission(simpleForm.xmlFormId);
    expect(xml).toContain('<first_name>mary</first_name>');
  });

  test('unescapes url parameters correctly', async ({ page }) => {
    await login(page);
    await page.goto(`${appUrl}/projects/${projectId}/forms/${simpleForm.xmlFormId}/submissions/new?d[first_name]=mary? []=`);
    await page.getByRole('button', { name: 'send' }).click();
    await expect(page.getByRole('heading', { name: 'Submitted' })).toBeVisible();
    const xml = await backendClient.getLastSubmission(simpleForm.xmlFormId);
    expect(xml).toContain('<first_name>mary? []=</first_name>');
  });

  test('binds value when accessing public link', async ({ page }) => {
    const { token } = await backendClient.createPublicLink(simpleForm.xmlFormId);
    await page.goto(`${appUrl}/f/${simpleForm.enketoId}?st=${token}&d[/data/first_name]=will i am`);
    await page.getByRole('button', { name: 'send' }).click();
    await expect(page.getByRole('heading', { name: 'Thank you for participating' })).toBeVisible();
    const xml = await backendClient.getLastSubmission(simpleForm.xmlFormId);
    expect(xml).toContain('<first_name>will i am</first_name>');
  });

});
