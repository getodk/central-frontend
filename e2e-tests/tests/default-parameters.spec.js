import { expect } from '@playwright/test';
import { login, test } from '../util';

const appUrl = process.env.ODK_URL;
const projectId = process.env.PROJECT_ID;

let simpleForm;

test.beforeAll(async ({ backendClient }) => {
  simpleForm = await backendClient.createForm();
});

test.describe('Default Parameters', () => {

  test('binds value into form using full path', async ({ backendClient, page }) => {
    await login(page);
    await page.goto(`${appUrl}/projects/${projectId}/forms/${simpleForm.xmlFormId}/submissions/new?d[/data/first_name]=will i am`);
    await page.getByRole('button', { name: 'send' }).click();
    await expect(page.getByRole('heading', { name: 'Submitted' })).toBeVisible();
    const xml = await backendClient.getLastSubmission(simpleForm.xmlFormId);
    expect(xml).toContain('<first_name>will i am</first_name>');
  });

  test('binds value into form using relative path', async ({ backendClient, page }) => {
    await login(page);
    await page.goto(`${appUrl}/projects/${projectId}/forms/${simpleForm.xmlFormId}/submissions/new?d[first_name]=mary`);
    await page.getByRole('button', { name: 'send' }).click();
    await expect(page.getByRole('heading', { name: 'Submitted' })).toBeVisible();
    const xml = await backendClient.getLastSubmission(simpleForm.xmlFormId);
    expect(xml).toContain('<first_name>mary</first_name>');
  });

  test('unescapes url parameters correctly', async ({ backendClient, page }) => {
    await login(page);
    await page.goto(`${appUrl}/projects/${projectId}/forms/${simpleForm.xmlFormId}/submissions/new?d[first_name]=mary? []=`);
    await page.getByRole('button', { name: 'send' }).click();
    await expect(page.getByRole('heading', { name: 'Submitted' })).toBeVisible();
    const xml = await backendClient.getLastSubmission(simpleForm.xmlFormId);
    expect(xml).toContain('<first_name>mary? []=</first_name>');
  });

  test('binds value when accessing public link', async ({ backendClient, page }) => {
    const { token } = await backendClient.createPublicLink(simpleForm.xmlFormId);
    await page.goto(`${appUrl}/f/${simpleForm.enketoId}?st=${token}&d[/data/first_name]=will i am`);
    await page.getByRole('button', { name: 'send' }).click();
    await expect(page.getByRole('heading', { name: 'Thank you for participating' })).toBeVisible();
    const xml = await backendClient.getLastSubmission(simpleForm.xmlFormId);
    expect(xml).toContain('<first_name>will i am</first_name>');
  });

});
