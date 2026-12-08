import { expect } from '@playwright/test';
import { randomUUID } from 'crypto';
import { faker } from '@faker-js/faker';
import fs from 'fs';
import path from 'path';

const appUrl = process.env.ODK_URL;
const user = process.env.ODK_USER;
const password = process.env.ODK_PASSWORD;
const credentials = Buffer.from(`${user}:${password}`, 'utf-8').toString('base64');
const __dirname = import.meta.dirname;
export const FORM_TEMPLATES = {
  'simple': path.join(__dirname, './data/form.template.xml'),
  'attachment': path.join(__dirname, './data/form-with-attachment.template.xml'),
  'lastsaved': path.join(__dirname, './data/form-with-last-saved.template.xml'),
};

export default class BackendClient {
  #request;
  #playwright;
  #prefix;
  #projectId;

  constructor(playwright, prefix, projectId) {
    this.#playwright = playwright;
    this.#prefix = prefix;
    this.#projectId = projectId || process.env.PROJECT_ID;
  }

  async #getRequest() {
    if (!this.#request) {
      this.#request = await this.#playwright.request.newContext({
        baseURL: appUrl,
        extraHTTPHeaders: {
          Authorization: `Basic ${credentials}`
        },
      });
    }
    return this.#request;
  }

  createForm = async (templateFile) => {
    const template = templateFile || FORM_TEMPLATES.simple;
    const formTemplate = fs.readFileSync(template, 'utf8');
    const request = await this.#getRequest();

    const response = await request.post(`/v1/projects/${this.#projectId}/forms?publish=true`, {
      headers: {
        'content-type': 'application/xml',
      },
      data: formTemplate
        .replaceAll('{{ formId }}', `${this.#prefix}_${faker.word.noun()}_${Math.floor(Math.random() * Number.MAX_SAFE_INTEGER)}`)
    });
    expect(response).toBeOK();
    return response.json();
  };

  createAttachmentForm = async () => {
    return this.createForm(FORM_TEMPLATES.attachment);
  };

  createSubmission = async (xmlFormId) => {
    const submissionTemplate = fs.readFileSync(path.join(__dirname, './data/submission.template.xml'), 'utf8');
    const request = await this.#getRequest();
    const response = await request.post(`/v1/projects/${this.#projectId}/forms/${xmlFormId}/submissions`, {
      headers: {
        'content-type': 'application/xml',
      },
      data: submissionTemplate
        .replace('{{ uuid }}', randomUUID())
        .replace('{{ firstName }}', faker.person.firstName())
        .replace('{{ formId }}', xmlFormId)
    });
    expect(response).toBeOK();
    return response.json();
  };

  editSubmission = async (xmlFormId, instanceId) => {
    const request = await this.#getRequest();
    const response = await request.get(`/v1/projects/${this.#projectId}/forms/${xmlFormId}/submissions/${instanceId}/edit`);
    expect(response).toBeOK();
  };

  createDraftVersion = async (xmlFormId, version = 'v2') => {
    const formTemplate = fs.readFileSync(path.join(__dirname, './data/form.template.xml'), 'utf8');
    const request = await this.#getRequest();
    const response = await request.post(`/v1/projects/${this.#projectId}/forms/${xmlFormId}/draft`, {
      headers: {
        'content-type': 'application/xml',
      },
      data: formTemplate
        .replaceAll('{{ formId }}', xmlFormId)
        .replace('<data', `<data version="${version}"`)
        .replace('</h:title>', ` - ${version}</h:title>`)
    });
    expect(response).toBeOK();

    const getResponse = await request.get(`/v1/projects/${this.#projectId}/forms/${xmlFormId}/draft`);
    expect(getResponse).toBeOK();
    return getResponse.json();
  };

  createPublicLink = async (xmlFormId, once = false) => {
    const request = await this.#getRequest();
    const response = await request.post(`/v1/projects/${this.#projectId}/forms/${xmlFormId}/public-links`, {
      data: {
        displayName: faker.word.noun(),
        once
      }
    });
    expect(response).toBeOK();
    return response.json();
  };

  setWebForms = async (xmlFormId, enable) => {
    const request = await this.#getRequest();
    const response = await request.patch(`/v1/projects/${this.#projectId}/forms/${xmlFormId}`, {
      data: {
        webformsEnabled: enable
      }
    });
    expect(response).toBeOK();
  };

  deleteForm = async (xmlFormId) => {
    const request = await this.#getRequest();
    const response = await request.delete(`/v1/projects/${this.#projectId}/forms/${xmlFormId}`);
    expect(response).toBeOK();
  };

  createFormAndChildren = async (disableWebForms) => {
    const form = await this.createForm();
    if (disableWebForms) {
      await this.setWebForms(form.xmlFormId, false);
    }
    const submission = await this.createSubmission(form.xmlFormId);
    await this.editSubmission(form.xmlFormId, submission.instanceId);
    const formDraft = await this.createDraftVersion(form.xmlFormId);
    const publicLink = await this.createPublicLink(form.xmlFormId);

    return {
      form,
      submission,
      formDraft,
      publicLink
    };
  };

  alwaysHideModal = async () => {
    const request = await this.#getRequest();
    const response = await request.put('/v1/user-preferences/site/whatsNewDismissed', {
      data: { propertyValue: '2100.1' } //  Fairly future-proof - modal will be dismissed if preference is not older than current version.
    });
    expect(response.ok()).toBeTruthy();
  };

  getLastSubmission = async (xmlFormId) => {
    const request = await this.#getRequest();

    const allSubmissionsUrl = `/v1/projects/${this.#projectId}/forms/${xmlFormId}/submissions`;
    const allSubmissionsResponse = await request.get(allSubmissionsUrl);
    if (!allSubmissionsResponse.ok()) {
      const error = await allSubmissionsResponse.json();
      throw new Error('Error fetching submissions: ' + JSON.stringify(error));
    }
    const submissions = await allSubmissionsResponse.json();

    const lastInstanceId = submissions?.[0]?.instanceId;
    if (!lastInstanceId) {
      return;
    }
    const lastInstanceUrl = `/v1/projects/${this.#projectId}/forms/${xmlFormId}/submissions/${lastInstanceId}.xml`;
    const lastInstanceResponse = await request.get(lastInstanceUrl);
    if (!lastInstanceResponse.ok()) {
      const error = await lastInstanceResponse.json();
      throw new Error('Error fetching last submission: ' + JSON.stringify(error));
    }
    return await lastInstanceResponse.text();
  };

  downloadCsv = async (xmlFormId, passphrase) => {
    const keyId = process.env.ENCRYPTION_KEY_ID;
    let downloadUrl = `/v1/projects/${this.#projectId}/forms/${xmlFormId}/submissions.csv`;
    if (passphrase) {
      downloadUrl += `?${keyId}=${passphrase}`;
    }
    const request = await this.#getRequest();
    const response = await request.get(downloadUrl);
    return response;
  };

  downloadZip = async (xmlFormId, passphrase) => {
    const keyId = process.env.ENCRYPTION_KEY_ID;
    let downloadUrl = `/v1/projects/${this.#projectId}/forms/${xmlFormId}/submissions.csv.zip`;
    if (passphrase) {
      downloadUrl += `?${keyId}=${passphrase}`;
    }
    const request = await this.#getRequest();
    const response = await request.get(downloadUrl);
    return response;
  };

  async dispose() {
    await this.#request?.dispose();
  }
}
