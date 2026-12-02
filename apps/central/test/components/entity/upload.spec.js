import Papa from 'papaparse';
import { T, pick } from 'ramda';
import { faker } from '@faker-js/faker';

import EntityFilters from '../../../src/components/entity/filters.vue';
import EntityUpload from '../../../src/components/entity/upload.vue';
import EntityUploadAlert from '../../../src/components/entity/upload/alert.vue';
import EntityUploadErrors from '../../../src/components/entity/upload/errors.vue';
import EntityUploadExtraProperties from '../../../src/components/entity/upload/extra-properties.vue';
import EntityUploadFileSelect from '../../../src/components/entity/upload/file-select.vue';
import EntityUploadRowCounts from '../../../src/components/entity/upload/row-counts.vue';
import EntityUploadPopup from '../../../src/components/entity/upload/popup.vue';
import EntityUploadTable from '../../../src/components/entity/upload/table.vue';
import EntityUploadWarnings from '../../../src/components/entity/upload/warnings.vue';
import OdataLoadingMessage from '../../../src/components/odata-loading-message.vue';

import { relativeUrl } from '../../util/request';

import testData from '../../data';
import { mockHttp, load } from '../../util/http';
import { mockLogin } from '../../util/session';
import { setFiles } from '../../util/trigger';
import { waitUntil } from '../../util/util';

const showModal = () => {
  const dataset = testData.extendedDatasets.last();
  return mockHttp()
    .mount(EntityUpload, {
      container: {
        requestData: { dataset }
      }
    })
    .afterResponses(modal => modal.setProps({ state: true }));
};
const uuid = () => testData.extendedEntities.createPast(1).last().uuid;
const createCSV = (data = 'label\ndogwood') => {
  const text = typeof data === 'string' ? data : Papa.unparse(data);
  return new File([text], 'my_data.csv');
};
const selectFile = async (modal, file = createCSV()) => {
  await setFiles(modal.get('input[type="file"]'), [file]);
  return waitUntil(() => !modal.vm.parsing);
};
const respondWithEntities = (series) => series.respondIf(
  ({ url }) => url.includes('.svc'),
  ({ url }) => {
    const filter = relativeUrl(url).searchParams.get('$filter');
    const uuids = new Set([...(filter.matchAll(/'([^']+)'/g))]
      .map(match => match[1]));
    return {
      value: testData.entityOData().value.filter(({ __id }) => uuids.has(__id))
    };
  }
);
const toggleExtra = (component, name, checked = true) => {
  const input = component.get(`#entity-upload-extra-properties input[value="${name}"]`);
  input.element.checked.should.equal(!checked);
  return input.setChecked(checked);
};
const getSource = pick(['name', 'size']);

describe('EntityUpload', () => {
  it('toggles the modal', () => {
    mockLogin();
    testData.extendedDatasets.createPast(1);
    return load('/projects/1/entity-lists/trees/entities', { root: false })
      .testModalToggles({
        modal: EntityUpload,
        show: '#dataset-entities-upload-button',
        hide: '.modal-actions .btn-link'
      });
  });

  it('does not render the upload button for a project viewer', async () => {
    mockLogin({ role: 'none' });
    testData.extendedProjects.createPast(1, { role: 'viewer', datasets: 1 });
    testData.extendedDatasets.createPast(1);
    const component = await load('/projects/1/entity-lists/trees/entities', {
      root: false
    });
    const button = component.find('#dataset-entities-upload-button');
    button.exists().should.be.false;
  });

  describe('after a file is selected', () => {
    beforeEach(() => {
      testData.extendedDatasets.createPast(1);
    });

    it('enables the append button', async () => {
      const modal = await showModal();
      const button = modal.get('.modal-actions .btn-primary');
      button.attributes('aria-disabled').should.equal('true');
      await selectFile(modal);
      button.attributes('aria-disabled').should.equal('false');
    });
  });

  describe('header errors', () => {
    beforeEach(() => {
      testData.extendedDatasets.createPast(1, {
        properties: [{ name: 'height' }]
      });
    });

    it('shows an error if there are duplicate column headers', async () => {
      const modal = await showModal();
      const csv = createCSV('label,label,height,height,height\ndogwood,dogwood,1,1,1');
      await selectFile(modal, csv);
      const errors = modal.getComponent(EntityUploadErrors).props();
      errors.duplicateColumns.should.eql(['label', 'height']);
    });

    describe('no label column', () => {
      it('shows an error if there is no __id column', async () => {
        const modal = await showModal();
        await selectFile(modal, createCSV('height\n1'));
        const errors = modal.getComponent(EntityUploadErrors).props();
        errors.missingLabel.should.be.true;
      });

      it('does not show an error if there is an __id column', () => {
        const csv = createCSV(`__id,height\n${uuid()},1`);
        return showModal()
          .request(modal => selectFile(modal, csv))
          .modify(respondWithEntities)
          .afterResponse(modal => {
            modal.findComponent(EntityUploadErrors).exists().should.be.false;
          });
      });
    });

    it('shows multiple errors', async () => {
      const modal = await showModal();
      await selectFile(modal, createCSV('foo,,foo\n1,2,3'));
      const errors = modal.getComponent(EntityUploadErrors).props();
      errors.should.include({
        delimiter: ',',
        count: 3,
        invalidQuotes: false,
        missingLabel: true,
        emptyColumn: true
      });
      errors.duplicateColumns.should.eql(['foo']);
    });

    it('uses the delimiter from the file', async () => {
      const modal = await showModal();
      const csv = createCSV('height;circumference\n1;2');
      await selectFile(modal, csv);
      modal.getComponent(EntityUploadErrors).props().delimiter.should.equal(';');
    });
  });

  describe('errors with the data below the header', () => {
    describe('label', () => {
      beforeEach(() => {
        testData.extendedDatasets.createPast(1, {
          properties: [{ name: 'height' }]
        });
      });

      [
        // Label is empty
        'label,height\n,1',
        // Label is only whitespace
        'label,height\n" ",1',
        // Entity update
        `__id,label,height\n${faker.string.uuid()},,1`
      ].forEach(data => {
        it(`shows an error for ${JSON.stringify(data)}`, async () => {
          const modal = await showModal();
          await selectFile(modal, createCSV(data));
          const errors = modal.getComponent(EntityUploadErrors).props();
          errors.dataError.should.equal('There is a problem on row 2 of the file: Missing label.');
          errors.count.should.equal(1);
        });
      });
    });

    it('shows an error for an invalid UUID', async () => {
      testData.extendedDatasets.createPast(1);
      const modal = await showModal();
      await selectFile(modal, createCSV('__id,label\nfoo,bar'));
      const errors = modal.getComponent(EntityUploadErrors).props();
      errors.dataError.should.equal('There is a problem on row 2 of the file: Invalid UUID “foo”.');
      errors.count.should.equal(1);
    });

    it('shows an error for a duplicate UUID', async () => {
      const id = uuid();
      const modal = await showModal();
      await selectFile(modal, createCSV([
        ['__id', 'label'],
        [id, 'dogwood'],
        ['', 'elm'],
        [id, 'pine']
      ]));
      const errors = modal.getComponent(EntityUploadErrors).props();
      errors.dataError.should.startWith(`There is a problem on row 4 of the file: The Entity ID ${id} appears more than once`);
      errors.count.should.equal(1);
    });
  });

  describe('binary file', () => {
    beforeEach(() => {
      testData.extendedDatasets.createPast(1);
    });

    it('shows an alert for a null character in the header', async () => {
      const modal = await showModal();
      await selectFile(modal, createCSV('f\0o'));
      modal.should.alert('danger', 'The file “my_data.csv” is not a valid .csv file. It cannot be read.');
      modal.findComponent(EntityUploadErrors).exists().should.be.false;
    });

    it('hides the alert after a valid file is selected', async () => {
      const modal = await showModal();
      await selectFile(modal, createCSV('f\0o'));
      await selectFile(modal);
      modal.should.not.alert();
      const button = modal.get('.modal-actions .btn-primary');
      button.attributes('aria-disabled').should.equal('false');
    });

    // This is not necessarily the ideal behavior. Showing an alert would be
    // more consistent with what happens for a null character in the header.
    // This test documents the current expected behavior.
    it('renders EntityUploadErrors for a null character after header', async () => {
      const modal = await showModal();
      await selectFile(modal, createCSV('label\nf\0o'));
      const { dataError } = modal.getComponent(EntityUploadErrors).props();
      dataError.should.equal('The file “my_data.csv” is not a valid .csv file. It cannot be read.');
      modal.should.not.alert();
    });
  });

  describe('warnings', () => {
    beforeEach(() => {
      testData.extendedDatasets.createPast(1, {
        properties: [{ name: 'height' }]
      });
    });

    it('shows warnings about the data below the header', async () => {
      const modal = await showModal();
      const csv = createCSV('label,height\nx\ny\n"12345,67890",""');
      await selectFile(modal, csv);
      const warnings = modal.getComponent(EntityUploadWarnings).props();
      warnings.count.should.equal(2);
      warnings.raggedRows.should.eql([[1, 2]]);
      warnings.largeCell.should.equal(3);
    });

    it('shows warnings about both the header and the data', async () => {
      const modal = await showModal();
      const csv = createCSV('label,__version,height\ndogwood,1\nelm,1,""');
      await selectFile(modal, csv);
      const warnings = modal.getComponent(EntityUploadWarnings).props();
      warnings.count.should.equal(2);
      warnings.systemProperties.should.eql(['__version']);
      warnings.raggedRows.should.eql([[1, 1]]);
    });

    it('shows both errors and warnings about the header', async () => {
      const modal = await showModal();
      await selectFile(modal, createCSV('height,__version\n1,1'));
      const errors = modal.getComponent(EntityUploadErrors).props();
      errors.missingLabel.should.be.true;
      const warnings = modal.getComponent(EntityUploadWarnings).props();
      warnings.systemProperties.should.eql(['__version']);
    });

    it('does not show data warnings if there is a data error', async () => {
      testData.extendedDatasets.createPast(1);
      const modal = await showModal();

      // First, select a CSV that triggers warnings about both the column header
      // and the data, but does not trigger errors.
      const warningsCSV = 'label,circumference\nx\ny,""';
      await selectFile(modal, createCSV(warningsCSV));
      modal.findComponent(EntityUploadErrors).exists().should.be.false;
      const initialWarnings = modal.getComponent(EntityUploadWarnings).props();
      initialWarnings.count.should.equal(2);
      initialWarnings.extraProperties.should.eql(['circumference']);
      initialWarnings.raggedRows.should.eql([[1, 1]]);

      // Next, select a similar CSV that also has an error in the data (a
      // missing label).
      await selectFile(modal, createCSV(`${warningsCSV}\n"",1`));

      // This time, we see an error.
      const { dataError } = modal.getComponent(EntityUploadErrors).props();
      dataError.should.startWith('There is a problem on row 4');

      // There's a warning about the column header, but no warning about the
      // data.
      const warnings = modal.getComponent(EntityUploadWarnings).props();
      warnings.count.should.equal(1);
      warnings.extraProperties.should.eql(['circumference']);
      should.not.exist(warnings.raggedRows);
    });

    it('shows rows to which a warning applies after they are selected', async () => {
      const modal = await showModal();
      await selectFile(modal, createCSV([
        ['label', 'height'],
        ['1', ''],
        ['2', '2'],
        ['3', '3'],
        ['4', '4'],
        ['5', '5'],
        ['6', '6'],
        ['7', '7'],
        ['8', '8'],
        ['9'],
        ['10'],
        ['11'],
        ['12', '12']
      ]));
      const warnings = modal.getComponent(EntityUploadWarnings);
      warnings.props().raggedRows.should.eql([[9, 11]]);
      const table = modal.getComponent(EntityUploadTable);
      table.props().rowIndex.should.equal(0);
      should.not.exist(table.props().highlighted);
      const a = modal.get('.entity-upload-alert a');
      a.text().should.equal('9–11');
      await a.trigger('click');
      table.props().rowIndex.should.equal(5);
      table.props().highlighted.should.eql([8, 10]);
    });

    it('does not highlight rows after a new file is selected', async () => {
      const modal = await showModal();
      const csvString = 'label,height\nx\ny\nz,""';
      await selectFile(modal, createCSV(csvString));
      const a = modal.get('.entity-upload-alert a');
      a.text().should.equal('1–2');
      await a.trigger('click');
      const table = modal.getComponent(EntityUploadTable);
      table.props().highlighted.should.eql([0, 1]);
      await selectFile(modal, createCSV(csvString));
      should.not.exist(table.props().highlighted);
    });
  });

  it('renders correctly as the user moves through the flow', async () => {
    testData.extendedDatasets.createPast(1);
    const modal = await showModal();
    const table = modal.getComponent(EntityUploadTable);
    const fileSelect = modal.getComponent(EntityUploadFileSelect);
    const getState = () => {
      let tableVisible = true;
      try {
        table.should.be.visible();
      } catch (_) {
        tableVisible = false;
      }

      return {
        errors: modal.findComponent(EntityUploadErrors).exists(),
        warnings: modal.findComponent(EntityUploadWarnings).exists(),
        table: tableVisible,
        fileSelect: pick(['dataTemplate', 'errors'], fileSelect.props())
      };
    };

    // Initial state
    getState().should.eql({
      errors: false,
      warnings: false,
      table: false,
      fileSelect: { dataTemplate: true, errors: 0 }
    });

    // Error case
    await selectFile(modal, createCSV('label,label\ndogwood,dogwood'));
    getState().should.eql({
      errors: true,
      warnings: false,
      table: false,
      fileSelect: { dataTemplate: true, errors: 1 }
    });

    // Warning only, no error
    await selectFile(modal, createCSV('label,__version\ndogwood,1'));
    getState().should.eql({
      errors: false,
      warnings: true,
      table: true,
      fileSelect: { dataTemplate: false, errors: 0 }
    });

    // No errors or warnings
    await selectFile(modal, createCSV('label\ndogwood'));
    getState().should.eql({
      errors: false,
      warnings: false,
      table: true,
      fileSelect: { dataTemplate: false, errors: 0 }
    });
  });

  it('resets errors and warnings after a new file is selected', async () => {
    testData.extendedDatasets.createPast(1);
    const modal = await showModal();
    const button = modal.get('.modal-actions .btn-primary');

    const problemCSV = createCSV('label,label,height\ndogwood,dogwood,1');
    await selectFile(modal, problemCSV);
    modal.findComponent(EntityUploadErrors).exists().should.be.true;
    modal.findComponent(EntityUploadWarnings).exists().should.be.true;
    button.attributes('aria-disabled').should.equal('true');

    await selectFile(modal, createCSV('label\ndogwood'));
    modal.findComponent(EntityUploadErrors).exists().should.be.false;
    modal.findComponent(EntityUploadWarnings).exists().should.be.false;
    button.attributes('aria-disabled').should.equal('false');

    await selectFile(modal, problemCSV);
    button.attributes('aria-disabled').should.equal('true');
  });

  it('resets after the modal is hidden', async () => {
    testData.extendedDatasets.createPast(1, {
      properties: [{ name: 'height' }]
    });
    const modal = await showModal();
    await selectFile(modal, createCSV('label\nx\n"12345,67890"'));
    const button = modal.get('.modal-actions .btn-primary');

    modal.findComponent(EntityUploadWarnings).exists().should.be.true;
    button.attributes('aria-disabled').should.equal('false');

    await modal.setProps({ state: false });
    await modal.setProps({ state: true });

    modal.findComponent(EntityUploadWarnings).exists().should.be.false;
    button.attributes('aria-disabled').should.equal('true');
  });

  it('sends the correct upload request', () => {
    testData.extendedDatasets.createPast(1, { name: 'á' });
    return showModal()
      .request(async (modal) => {
        await selectFile(modal);
        return modal.get('.modal-actions .btn-primary').trigger('click');
      })
      .respondWithProblem()
      .testRequests([{
        method: 'POST',
        url: '/v1/projects/1/datasets/%C3%A1/entities',
        data: {
          source: { name: 'my_data.csv', size: 13 },
          entities: [{ label: 'dogwood' }]
        }
      }]);
  });

  it('implements some standard button things', () => {
    testData.extendedDatasets.createPast(1);
    return showModal()
      .afterResponses(selectFile)
      .testStandardButton({
        button: '.modal-actions .btn-primary',
        disabled: ['.modal-actions .btn-link'],
        modal: true,
        spinner: false
      });
  });

  it('renders correctly during the request', () => {
    testData.extendedDatasets.createPast(1);
    return showModal()
      .afterResponses(modal => {
        modal.getComponent(EntityUploadFileSelect).props().disabled.should.be.false;
        modal.find('.backdrop').exists().should.be.false;
        modal.findComponent(EntityUploadPopup).exists().should.be.false;
      })
      .request(async (modal) => {
        await selectFile(modal);
        return modal.get('.modal-actions .btn-primary').trigger('click');
      })
      .beforeAnyResponse(modal => {
        modal.getComponent(EntityUploadFileSelect).props().disabled.should.be.true;
        should.exist(modal.get('.backdrop').attributes().inert);

        const popup = modal.getComponent(EntityUploadPopup);
        popup.props().filename.should.equal('my_data.csv');
        popup.props().count.should.equal(1);
      })
      .respondWithProblem()
      .afterResponse(modal => {
        modal.getComponent(EntityUploadFileSelect).props().disabled.should.be.false;
        modal.find('.backdrop').exists().should.be.false;
        modal.findComponent(EntityUploadPopup).exists().should.be.false;
      });
  });

  describe('after a successful upload', () => {
    const upload = (query = '') => {
      mockLogin();
      testData.extendedDatasets.createPast(1);
      return load(`/projects/1/entity-lists/trees/entities${query}`)
        .complete()
        .request(async (component) => {
          await component.get('#dataset-entities-upload-button').trigger('click');
          const modal = component.getComponent(EntityUpload);
          await selectFile(modal);
          return modal.get('.modal-actions .btn-primary').trigger('click');
        })
        .respondWithSuccess()
        .respondIf(T, ({ url }) => {
          testData.extendedEntities.createPast(1);
          return url.includes('.svc')
            ? testData.entityOData()
            : testData.entityGeojson();
        });
    };

    it('hides the modal', async () => {
      const component = await upload();
      component.getComponent(EntityUpload).props().state.should.be.false;
    });

    it('shows a success alert', async () => {
      const component = await upload();
      component.should.alert('success', 'Your Entities have been successfully uploaded.');
    });

    it('sends a new request for OData', () =>
      upload().testRequests([
        null,
        {
          url: ({ pathname, searchParams }) => {
            pathname.should.be.eql('/v1/projects/1/datasets/trees.svc/Entities');
            expect(searchParams.get('$filter')).to.be.null;
            searchParams.get('$top').should.be.eql('250');
            searchParams.get('$count').should.be.eql('true');
          }
        }
      ]));

    it('sends a new request for GeoJSON', () =>
      upload('?map=true').testRequests([
        null,
        { url: '/v1/projects/1/datasets/trees/entities.geojson' }
      ]));

    it('renders correctly during the request', () =>
      upload().beforeEachResponse((component, _, i) => {
        if (i === 0) return;
        component.get('#entity-table').should.be.hidden();
        const props = component.getComponent(OdataLoadingMessage).props();
        props.state.should.be.true;
        props.totalCount.should.equal(1);
      }));

    it('resets the filter', () =>
      upload('?conflict=true').beforeEachResponse((app, { url }, i) => {
        if (i === 0) return;
        const { pathname, searchParams } = relativeUrl(url);
        pathname.should.be.eql('/v1/projects/1/datasets/trees.svc/Entities');
        expect(searchParams.get('$filter')).to.be.null;
        searchParams.get('$top').should.be.eql('250');
        searchParams.get('$count').should.be.eql('true');

        app.getComponent(OdataLoadingMessage).props().filter.should.be.false;
        const filters = app.getComponent(EntityFilters).props();
        filters.conflict.should.eql([true, false]);
      }));

    it('resets the search', () =>
      upload('?search=john').beforeEachResponse((app, { url }, i) => {
        if (i === 0) return;
        const { pathname, searchParams } = relativeUrl(url);
        pathname.should.be.eql('/v1/projects/1/datasets/trees.svc/Entities');
        expect(searchParams.get('$filter')).to.be.null;
        searchParams.get('$top').should.be.eql('250');
        searchParams.get('$count').should.be.eql('true');
        expect(searchParams.get('$search')).to.be.null;

        app.getComponent(OdataLoadingMessage).props().filter.should.be.false;
      }));
  });

  it('allows upload despite missing properties', () => {
    testData.extendedDatasets.createPast(1, {
      properties: [{ name: 'height' }, { name: 'circumference' }]
    });
    return showModal()
      .request(async (modal) => {
        await selectFile(modal, createCSV('label,height\ndogwood,1'));

        // A warning is shown.
        const warnings = modal.getComponent(EntityUploadWarnings).props();
        warnings.missingProperties.should.eql(['circumference']);

        return modal.get('.modal-actions .btn-primary').trigger('click');
      })
      .respondWithProblem()
      .testRequests([{
        method: 'POST',
        url: '/v1/projects/1/datasets/trees/entities',
        data: {
          source: { name: 'my_data.csv', size: 22 },
          entities: [{ label: 'dogwood', data: { height: '1' } }]
        }
      }]);
  });

  it('allows upload despite an empty __id column', () => {
    testData.extendedDatasets.createPast(1);
    // One __id is completely empty, while the other is only whitespace.
    const csv = createCSV('__id,label\n,dogwood\n" ",elm');
    return showModal()
      .request(async (modal) => {
        await selectFile(modal, csv);

        // No errors or warnings are shown.
        modal.findComponent(EntityUploadErrors).exists().should.be.false;
        modal.findComponent(EntityUploadWarnings).exists().should.be.false;

        return modal.get('.modal-actions .btn-primary').trigger('click');
      })
      .respondWithProblem()
      .testRequests([{
        method: 'POST',
        url: '/v1/projects/1/datasets/trees/entities',
        data: {
          source: getSource(csv),
          entities: [{ label: 'dogwood' }, { label: 'elm' }]
        }
      }]);
  });

  it('ignores system properties', () => {
    testData.extendedDatasets.createPast(1, {
      properties: [{ name: 'height' }]
    });
    return showModal()
      .request(async (modal) => {
        await selectFile(
          modal,
          createCSV('label,height,__version,__foo,name\ndogwood,2,1,x,dogwood\nelm,,1,y,elm')
        );

        // A warning is shown.
        const warnings = modal.getComponent(EntityUploadWarnings).props();
        warnings.systemProperties.should.eql(['__version', '__foo', 'name']);

        return modal.get('.modal-actions .btn-primary').trigger('click');
      })
      .respondWithProblem()
      .testRequests([{
        method: 'POST',
        url: '/v1/projects/1/datasets/trees/entities',
        data: {
          source: { name: 'my_data.csv', size: 68 },
          entities: [
            { label: 'dogwood', data: { height: '2' } },
            // If there were only system properties, no proper entity
            // properties, don't bother sending an empty `data` object.
            { label: 'elm' }
          ]
        }
      }]);
  });

  it('ignores columns that are not valid property names', () => {
    testData.extendedDatasets.createPast(1, {
      name: 'people',
      properties: [{ name: 'height' }]
    });
    return showModal()
      .request(async (modal) => {
        await selectFile(
          modal,
          createCSV('label,height,LABEL,First name,phone#\nAlice,123,Alice,Alice,456\nChelsea,,Chelsea,Chelsea,789')
        );

        // A warning is shown.
        const warnings = modal.getComponent(EntityUploadWarnings).props();
        warnings.invalidProperties.should.eql(['LABEL', 'First name', 'phone#']);

        return modal.get('.modal-actions .btn-primary').trigger('click');
      })
      .respondWithProblem()
      .testRequests([{
        method: 'POST',
        url: '/v1/projects/1/datasets/people/entities',
        data: {
          source: { name: 'my_data.csv', size: 91 },
          entities: [
            { label: 'Alice', data: { height: '123' } },
            // There were no valid entity properties, so don't bother sending an
            // empty `data` object.
            { label: 'Chelsea' }
          ]
        }
      }]);
  });

  it('ignores columns that only differ from properties on letter case', () => {
    testData.extendedDatasets.createPast(1, {
      properties: [{ name: 'height' }, { name: 'circumference' }, { name: 'species' }]
    });
    return showModal()
      .request(async (modal) => {
        await selectFile(
          modal,
          createCSV('label,height,CIRCUMFERENCE,Species\ndogwood,1,2,dogwood\nelm,,3,elm')
        );

        // A warning is shown.
        const warnings = modal.getComponent(EntityUploadWarnings).props();
        warnings.caseMismatch.should.eql([
          { column: 'CIRCUMFERENCE', property: 'circumference' },
          { column: 'Species', property: 'species' }
        ]);

        return modal.get('.modal-actions .btn-primary').trigger('click');
      })
      .respondWithProblem()
      .testRequests([{
        method: 'POST',
        url: '/v1/projects/1/datasets/trees/entities',
        data: {
          source: { name: 'my_data.csv', size: 65 },
          entities: [
            { label: 'dogwood', data: { height: '1' } },
            { label: 'elm' }
          ]
        }
      }]);
  });

  describe('extra properties', () => {
    beforeEach(() => {
      mockLogin();
      testData.extendedDatasets.createPast(1, {
        properties: [{ name: 'height' }]
      });
    });

    const extraCSV = createCSV([
      // Two extra properties
      ['label', 'height', 'circumference', 'species'],
      // No properties missing
      ['dogwood', '1', '2', 'dogwood'],
      // All properties missing (both existing and extra)
      ['elm'],
      // Existing data properties missing
      ['pine', '', '3', 'pine'],
      // All extra properties missing
      ['oak', '4'],
      // One extra property missing
      ['maple', '5', '6'],
      // The other extra property missing
      ['spruce', '7', '', 'spruce']
    ]);

    it('shows a warning if there are extra properties', async () => {
      const modal = await showModal();
      await selectFile(modal, extraCSV);
      const warnings = modal.getComponent(EntityUploadWarnings).props();
      warnings.extraProperties.should.eql(['circumference', 'species']);
      const extraComponent = modal.getComponent(EntityUploadExtraProperties);
      expect(extraComponent.props().properties).to.eql(['circumference', 'species']);
    });

    it('shows selected properties in the table', async () => {
      const modal = await showModal();
      await selectFile(modal, extraCSV);

      const table = modal.getComponent(EntityUploadTable);
      should.not.exist(table.props().extraProperties);

      const input = modal.get('#entity-upload-extra-properties .checkbox:nth-child(2) input');
      await input.setChecked();
      table.props().extraProperties.should.eql(['circumference']);

      await input.setChecked(false);
      should.not.exist(table.props().extraProperties);
    });

    it('remembers the property selection until the modal is hidden', async () => {
      const modal = await showModal();
      const getSelected = () => {
        const { selected } = modal.getComponent(EntityUploadExtraProperties).props();
        return [...selected];
      };
      const getChecked = () => {
        const checked = modal.findAll('#entity-upload-extra-properties .checkbox:has(input:checked)');
        return checked.map(div => div.text());
      };
      const getTableExtra = () =>
        modal.getComponent(EntityUploadTable).props().extraProperties ?? [];

      await selectFile(modal, extraCSV);
      await toggleExtra(modal, 'circumference');

      // Select a .csv file with a `circumference` property like extraCSV, but
      // without `species`.
      await selectFile(modal, createCSV('label,circumference\ndogwood,1'));
      // The selection of `circumference` should be remembered.
      getSelected().should.eql(['circumference']);
      getChecked().should.eql(['circumference']);
      getTableExtra().should.eql(['circumference']);

      // A .csv file without `circumference` or `species`, but instead two other
      // extra properties: `foo` and `bar`.
      const foobarCSV = createCSV('label,height,foo,bar\ndogwood,1,x,y');
      await selectFile(modal, foobarCSV);
      // Under the hood, the selection of `circumference` should still be
      // remembered.
      getSelected().should.eql(['circumference']);
      // However, the selection is not visible in the UI.
      getChecked().should.eql([]);
      getTableExtra().should.eql([]);
      await toggleExtra(modal, 'foo');

      // Select extraCSV again. We should see that the selection of
      // `circumference` has been remembered. The selection of `foo` should be
      // remembered under the hood.
      await selectFile(modal, extraCSV);
      getSelected().should.eql(['circumference', 'foo']);
      getChecked().should.eql(['circumference']);
      getTableExtra().should.eql(['circumference']);

      // Select foobarCSV again. We should see that the selection of `foo` has
      // been remembered.
      await selectFile(modal, foobarCSV);
      getSelected().should.eql(['circumference', 'foo']);
      getChecked().should.eql(['foo']);
      getTableExtra().should.eql(['foo']);
      await toggleExtra(modal, 'foo', false);

      // Select foobarCSV again (after temporarily swapping it out). We should
      // see that the deselection of `foo` has been remembered.
      await selectFile(modal, extraCSV);
      await selectFile(modal, foobarCSV);
      // Under the hood, the selection of `circumference` should still be
      // remembered.
      getSelected().should.eql(['circumference']);
      getChecked().should.eql([]);
      getTableExtra().should.eql([]);

      // Hide the modal.
      await modal.setProps({ state: false });
      await modal.setProps({ state: true });

      await selectFile(modal, extraCSV);
      // The selection of `circumference` should no longer be remembered.
      getSelected().should.eql([]);
      getChecked().should.eql([]);
      getTableExtra().should.eql([]);
    });

    it('disables selection if there is an error', async () => {
      const modal = await showModal();
      await selectFile(modal, createCSV('height,circumference\n1,2'));
      modal.findComponent(EntityUploadErrors).exists().should.be.true;
      modal.getComponent(EntityUploadWarnings).props().hasError.should.be.true;

      const extraComponent = modal.getComponent(EntityUploadExtraProperties);
      expect(extraComponent.props().properties).to.eql(['circumference']);
      extraComponent.props().disabled.should.be.true;
    });

    it('sends all extra properties if all were selected', () =>
      showModal()
        .request(async (modal) => {
          await selectFile(modal, extraCSV);
          await toggleExtra(modal, 'circumference');
          await toggleExtra(modal, 'species');
          return modal.get('.modal-actions .btn-primary').trigger('click');
        })
        .respondWithSuccess()
        .respondWithSuccess()
        .respondWithProblem()
        .testRequests([
          {
            method: 'POST',
            url: '/v1/projects/1/datasets/trees/properties',
            data: { name: 'circumference' }
          },
          {
            method: 'POST',
            url: '/v1/projects/1/datasets/trees/properties',
            data: { name: 'species' }
          },
          {
            method: 'POST',
            url: '/v1/projects/1/datasets/trees/entities',
            data: {
              source: getSource(extraCSV),
              entities: [
                { label: 'dogwood', data: { circumference: '2', species: 'dogwood', height: '1' } },
                { label: 'elm' },
                { label: 'pine', data: { circumference: '3', species: 'pine' } },
                { label: 'oak', data: { height: '4' } },
                { label: 'maple', data: { circumference: '6', height: '5' } },
                { label: 'spruce', data: { species: 'spruce', height: '7' } }
              ]
            }
          }
        ]));

    it('does not send all extra properties if only some were selected', () =>
      showModal()
        .request(async (modal) => {
          await selectFile(modal, extraCSV);
          await toggleExtra(modal, 'circumference');
          return modal.get('.modal-actions .btn-primary').trigger('click');
        })
        .respondWithSuccess()
        .respondWithProblem()
        .testRequests([
          {
            method: 'POST',
            url: '/v1/projects/1/datasets/trees/properties',
            data: { name: 'circumference' }
          },
          {
            method: 'POST',
            url: '/v1/projects/1/datasets/trees/entities',
            data: {
              source: getSource(extraCSV),
              entities: [
                { label: 'dogwood', data: { circumference: '2', height: '1' } },
                { label: 'elm' },
                { label: 'pine', data: { circumference: '3' } },
                { label: 'oak', data: { height: '4' } },
                { label: 'maple', data: { circumference: '6', height: '5' } },
                { label: 'spruce', data: { height: '7' } }
              ]
            }
          }
        ]));

    it('does not send extra properties if none were selected', () =>
      showModal()
        .request(async (modal) => {
          await selectFile(modal, extraCSV);
          return modal.get('.modal-actions .btn-primary').trigger('click');
        })
        .respondWithProblem()
        .testRequests([{
          method: 'POST',
          url: '/v1/projects/1/datasets/trees/entities',
          data: {
            source: getSource(extraCSV),
            entities: [
              { label: 'dogwood', data: { height: '1' } },
              { label: 'elm' },
              { label: 'pine' },
              { label: 'oak', data: { height: '4' } },
              { label: 'maple', data: { height: '5' } },
              { label: 'spruce', data: { height: '7' } }
            ]
          }
        }]));

    it('does not create properties that were selected, but are not in current CSV', () =>
      showModal()
        .request(async (modal) => {
          await selectFile(modal, createCSV('label,foo\ndogwood,x'));
          await toggleExtra(modal, 'foo');
          await selectFile(modal, extraCSV);
          return modal.get('.modal-actions .btn-primary').trigger('click');
        })
        .respondWithProblem()
        .testRequests([{
          method: 'POST',
          url: '/v1/projects/1/datasets/trees/entities',
          data: {
            source: getSource(extraCSV),
            entities: [
              { label: 'dogwood', data: { height: '1' } },
              { label: 'elm' },
              { label: 'pine' },
              { label: 'oak', data: { height: '4' } },
              { label: 'maple', data: { height: '5' } },
              { label: 'spruce', data: { height: '7' } }
            ]
          }
        }]));

    it('shows a popup during the request', () =>
      showModal()
        .request(async (modal) => {
          await selectFile(modal, extraCSV);
          await toggleExtra(modal, 'circumference');
          await toggleExtra(modal, 'species');
          return modal.get('.modal-actions .btn-primary').trigger('click');
        })
        .beforeEachResponse((modal, config, i) => {
          const popup = modal.getComponent(EntityUploadPopup);
          popup.props().extraProperties.should.be.true;
          if (i < 2)
            should.not.exist(popup.props().progress);
          else
            popup.props().progress.should.equal(0);
        })
        .respondWithSuccess()
        .respondWithSuccess()
        .respondWithProblem());

    describe('refreshing the list of properties', () => {
      const upload = (names) => load('/projects/1/entity-lists/trees/entities')
        .complete()
        .request(async (component) => {
          await component.get('#dataset-entities-upload-button').trigger('click');
          const modal = component.getComponent(EntityUpload);
          await selectFile(modal, extraCSV);
          for (const name of names) await toggleExtra(modal, name);
          return modal.get('.modal-actions .btn-primary').trigger('click');
        });
      const getCreated = (app) => {
        const { created } = app.getComponent(EntityUploadExtraProperties).props();
        return [...created];
      };
      const respondWithExtra = (names) => (series) => series.respondWithData(() => {
        for (const name of names)
          testData.extendedDatasets.addProperty(-1, name);
        return testData.extendedDatasets.last();
      });

      it('updates the list of properties on success', () =>
        upload(['circumference'])
          .respondWithSuccess() // Property creation
          .respondWithSuccess() // Upload
          .modify(respondWithExtra(['circumference']))
          .respondWithData(testData.entityOData)
          .testRequests([
            null,
            null,
            {
              url: '/v1/projects/1/datasets/trees',
              extended: true
            },
            {
              url: ({ pathname }) => {
                pathname.should.equal('/v1/projects/1/datasets/trees.svc/Entities');
              }
            }
          ]));

      it('handles an upload error after property creation', () =>
        upload(['circumference'])
          .respondWithSuccess() // Property creation
          .respondWithProblem() // Upload
          .afterResponses(app => {
            getCreated(app).should.eql(['circumference']);
          })
          // Try to upload again. This time, it should only send the upload
          // request.
          .request(app =>
            app.get('#entity-upload .modal-actions .btn-primary').trigger('click'))
          .beforeEachResponse((_, { method, url }) => {
            method.should.equal('POST');
            url.should.equal('/v1/projects/1/datasets/trees/entities');
          })
          .respondWithProblem()
          .complete()
          // Select an additional property, then upload. It should send a
          // request to create the additional property.
          .request(async (app) => {
            await toggleExtra(app, 'species');
            return app.get('#entity-upload .modal-actions .btn-primary').trigger('click');
          })
          .beforeEachResponse((_, { method, url, data }, i) => {
            method.should.equal('POST');
            if (i === 0) {
              url.should.equal('/v1/projects/1/datasets/trees/properties');
              data.should.eql({ name: 'species' });
            } else {
              url.should.equal('/v1/projects/1/datasets/trees/entities');
            }
          })
          .respondWithSuccess() // Property creation
          .respondWithProblem() // Upload
          .afterResponses(app => {
            getCreated(app).should.eql(['circumference', 'species']);
          })
          // Try to upload once last time. This time, it will be successful.
          .request(app =>
            app.get('#entity-upload .modal-actions .btn-primary').trigger('click'))
          .respondWithSuccess()
          .modify(respondWithExtra(['circumference', 'species']))
          .respondWithData(testData.entityOData)
          .testRequests([
            null,
            {
              url: '/v1/projects/1/datasets/trees',
              extended: true
            },
            {
              url: ({ pathname }) => {
                pathname.should.equal('/v1/projects/1/datasets/trees.svc/Entities');
              }
            }
          ]));

      it('updates the list of properties if the modal is closed', () =>
        upload(['circumference'])
          .respondWithSuccess() // Property creation
          .respondWithProblem() // Upload
          .complete()
          // Abandon the upload; just close the modal.
          .request(app =>
            app.get('#entity-upload .modal-actions .btn-link').trigger('click'))
          .modify(respondWithExtra(['circumference']))
          .testRequests([
            {
              url: '/v1/projects/1/datasets/trees',
              extended: true
            }
          ])
          // Open the modal again now that the list of properties has been
          // updated. The modal should no longer remember that `circumference`
          // was created. If the modal is closed, it should not update the list
          // of properties again.
          .afterResponse(async (app) => {
            await app.get('#dataset-entities-upload-button').trigger('click');
            const modal = app.getComponent(EntityUpload);
            await selectFile(modal, extraCSV);
            const warnings = modal.getComponent(EntityUploadWarnings);
            // `circumference` is no longer in the list of extraProperties.
            warnings.props().extraProperties.should.eql(['species']);
            getCreated(modal).should.eql([]);
          })
          .testNoRequest(app =>
            app.get('#entity-upload .modal-actions .btn-link').trigger('click')));

      it('treats a 409.3 Problem like a success', () =>
        upload(['circumference'])
          .beforeEachResponse((_, { method, url }, i) => {
            method.should.equal('POST');
            url.should.equal(i === 0
              ? '/v1/projects/1/datasets/trees/properties'
              : '/v1/projects/1/datasets/trees/entities');
          })
          .respondWithProblem({
            code: 409.3,
            message: 'A resource already exists with name,datasetId value(s) of circumference,1.',
            details: {
              fields: ['name', 'datasetId'],
              values: ['circumference', 1]
            }
          })
          // Despite the fact that the fact that the previous response was a
          // Problem, it should proceed to the upload request.
          .respondWithProblem()
          .afterResponses(app => {
            getCreated(app).should.eql(['circumference']);
          }));
    });
  });

  it('does not trim property values', () => {
    testData.extendedDatasets.createPast(1, {
      properties: [{ name: 'height' }]
    });
    const csv = createCSV([
      ['label', 'height', 'circumference'],
      ['dogwood', ' ', ' x  y '],
      ['elm', ' x  y ', ' ']
    ]);
    return showModal()
      .request(async (modal) => {
        await selectFile(modal, csv);
        await toggleExtra(modal, 'circumference');
        return modal.get('.modal-actions .btn-primary').trigger('click');
      })
      .respondWithSuccess()
      .respondWithProblem()
      .testRequests([
        {
          method: 'POST',
          url: '/v1/projects/1/datasets/trees/properties',
          data: { name: 'circumference' }
        },
        {
          method: 'POST',
          url: '/v1/projects/1/datasets/trees/entities',
          data: {
            source: getSource(csv),
            entities: [
              { label: 'dogwood', data: { height: ' ', circumference: ' x  y ' } },
              { label: 'elm', data: { height: ' x  y ', circumference: ' ' } }
            ]
          }
        }
      ]);
  });

  it('does not upload data for a deleted property', () => {
    mockLogin();
    testData.extendedDatasets.createPast(1, {
      properties: [{ name: 'height' }, { name: 'circumference' }]
    });
    return load('/projects/1/entity-lists/trees/properties')
      .complete()
      .request(async (app) => {
        const tr = app.get('#dataset-properties tbody tr:nth-child(2)');
        tr.get('td').text().should.equal('circumference');
        await tr.get('.delete-button').trigger('click');
        return app.get('.confirmation .btn-primary').trigger('click');
      })
      .respondWithSuccess()
      .complete()
      .route('/projects/1/entity-lists/trees')
      .respondForComponent('DatasetEntities')
      .complete()
      .request(async (app) => {
        await app.get('#dataset-entities-upload-button').trigger('click');
        const modal = app.getComponent(EntityUpload);
        const csv = createCSV('label,height,circumference\ndogwood,1,2');
        await selectFile(modal, csv);
        const warnings = modal.getComponent(EntityUploadWarnings).props();
        warnings.extraProperties.should.eql(['circumference']);
        return modal.get('.modal-actions .btn-primary').trigger('click');
      })
      .respondWithProblem()
      .testRequests([{
        method: 'POST',
        url: '/v1/projects/1/datasets/trees/entities',
        data: {
          source: { name: 'my_data.csv', size: 38 },
          entities: [{ label: 'dogwood', data: { height: '1' } }]
        }
      }]);
  });

  describe('entity updates', () => {
    it('requests current entities', () => {
      const uuids = [uuid(), uuid(), uuid()];
      const newEntity = ['', 'New Entity'];
      const csv = createCSV([
        ['__id', 'label'],
        // Page 1
        ...new Array(3).fill(newEntity),
        [uuids[0], 'Updated Entity'],
        [uuids[1], 'Updated Entity'],
        // Page 2
        ...new Array(5).fill(newEntity),
        // Page 3
        [uuids[2], 'Updated Entity']
      ]);
      return showModal()
        .request(modal => selectFile(modal, csv))
        .modify(respondWithEntities)
        .testRequests([{
          url: ({ pathname, searchParams: params }) => {
            pathname.should.equal('/v1/projects/1/datasets/trees.svc/Entities');
            params.get('$filter').should.equal(`__id eq '${uuids[0]}' or __id eq '${uuids[1]}'`);
          }
        }])
        .afterResponses(modal => {
          const { serverEntities } = modal.vm.$container.requestData.localResources;
          serverEntities.dataExists.should.be.true;
          serverEntities.size.should.equal(2);
          serverEntities.has(uuids[0]).should.be.true;
          serverEntities.has(uuids[1]).should.be.true;
        })
        .testNoRequest(modal =>
          modal.get('.pagination [aria-label="Next page"]').trigger('click'))
        .afterResponses(modal => {
          const { serverEntities } = modal.vm.$container.requestData.localResources;
          serverEntities.dataExists.should.be.false;
        })
        .request(modal =>
          modal.get('.pagination [aria-label="Next page"]').trigger('click'))
        .modify(respondWithEntities)
        .testRequests([{
          url: ({ searchParams: params }) => {
            params.get('$filter').should.equal(`__id eq '${uuids[2]}'`);
          }
        }])
        .afterResponses(modal => {
          const { serverEntities } = modal.vm.$container.requestData.localResources;
          serverEntities.dataExists.should.be.true;
          serverEntities.size.should.equal(1);
          serverEntities.has(uuids[2]).should.be.true;
        });
    });

    it('sends updates', () => {
      testData.extendedDatasets.createPast(1, {
        properties: [{ name: 'height' }]
      });
      const uuids = [uuid(), uuid()];
      const csv = createCSV([
        ['__id', 'label', 'height'],
        [uuids[0], 'dogwood', '1'],
        [uuids[1], 'elm', '2']
      ]);
      return showModal()
        .request(modal => selectFile(modal, csv))
        .modify(respondWithEntities)
        .complete()
        .request(modal =>
          modal.get('.modal-actions .btn-primary').trigger('click'))
        .respondWithProblem()
        .testRequests([{
          method: 'POST',
          url: '/v1/projects/1/datasets/trees/entities',
          data: {
            source: getSource(csv),
            updates: [
              { uuid: uuids[0], label: 'dogwood', data: { height: '1' } },
              { uuid: uuids[1], label: 'elm', data: { height: '2' } }
            ]
          }
        }]);
    });

    it('sends a mix of new entities and updates', () => {
      testData.extendedDatasets.createPast(1, {
        properties: [{ name: 'height' }]
      });
      const uuids = [uuid(), uuid()];
      const csv = createCSV([
        ['__id', 'label', 'height'],
        ['', 'dogwood', '1'],
        [uuids[0], 'elm', '2'],
        ['', 'pine', '3'],
        [uuids[1], 'oak', '4']
      ]);
      return showModal()
        .request(modal => selectFile(modal, csv))
        .modify(respondWithEntities)
        .complete()
        .request(modal =>
          modal.get('.modal-actions .btn-primary').trigger('click'))
        .respondWithProblem()
        .testRequests([{
          method: 'POST',
          url: '/v1/projects/1/datasets/trees/entities',
          data: {
            source: getSource(csv),
            entities: [
              { label: 'dogwood', data: { height: '1' } },
              { label: 'pine', data: { height: '3' } }
            ],
            updates: [
              { uuid: uuids[0], label: 'elm', data: { height: '2' } },
              { uuid: uuids[1], label: 'oak', data: { height: '4' } }
            ]
          }
        }]);
    });

    it('accepts uppercase UUIDs', () => {
      testData.extendedDatasets.createPast(1);
      testData.extendedEntities.createPast(1, {
        uuid: '12345678-1234-4123-8234-123456789abc'
      });
      const csv = createCSV('__id,label\n12345678-1234-4123-8234-123456789ABC,dogwood');
      return showModal()
        .request(modal => selectFile(modal, csv))
        .modify(respondWithEntities)
        .complete()
        .request(modal =>
          modal.get('.modal-actions .btn-primary').trigger('click'))
        .respondWithProblem()
        .testRequests([{
          method: 'POST',
          url: '/v1/projects/1/datasets/trees/entities',
          data: {
            source: getSource(csv),
            updates: [
              { uuid: '12345678-1234-4123-8234-123456789abc', label: 'dogwood' }
            ]
          }
        }]);
    });

    it('does not send labels if there is no label column', () => {
      testData.extendedDatasets.createPast(1, {
        properties: [{ name: 'height' }]
      });
      const uuids = [uuid(), uuid()];
      const csv = createCSV([
        ['__id', 'height'],
        [uuids[0], '1'],
        [uuids[1], '2']
      ]);
      return showModal()
        .request(modal => selectFile(modal, csv))
        .modify(respondWithEntities)
        .complete()
        .request(modal =>
          modal.get('.modal-actions .btn-primary').trigger('click'))
        .respondWithProblem()
        .testRequests([{
          method: 'POST',
          url: '/v1/projects/1/datasets/trees/entities',
          data: {
            source: getSource(csv),
            updates: [
              { uuid: uuids[0], data: { height: '1' } },
              { uuid: uuids[1], data: { height: '2' } }
            ]
          }
        }]);
    });

    it('does not send a property that is not in the CSV', () => {
      testData.extendedDatasets.createPast(1, {
        properties: [{ name: 'height' }, { name: 'circumference' }]
      });
      const id = uuid();
      const csv = createCSV(`__id,height\n${id},1`);
      return showModal()
        .request(modal => selectFile(modal, csv))
        .modify(respondWithEntities)
        .complete()
        .request(modal =>
          modal.get('.modal-actions .btn-primary').trigger('click'))
        .respondWithProblem()
        .testRequests([{
          method: 'POST',
          url: '/v1/projects/1/datasets/trees/entities',
          data: {
            source: getSource(csv),
            updates: [{ uuid: id, data: { height: '1' } }]
          }
        }]);
    });

    it('includes extra properties', () => {
      testData.extendedDatasets.createPast(1, {
        properties: [{ name: 'height' }]
      });
      const uuids = [uuid(), uuid()];
      const csv = createCSV([
        ['__id', 'height', 'species', 'circumference', 'age'],
        [uuids[0], '1', 'dogwood', '2', '3'],
        [uuids[1], '4', 'elm', '5', '6']
      ]);
      return showModal()
        .request(modal => selectFile(modal, csv))
        .modify(respondWithEntities)
        .complete()
        .request(async (modal) => {
          await toggleExtra(modal, 'species');
          await toggleExtra(modal, 'circumference');
          return modal.get('.modal-actions .btn-primary').trigger('click');
        })
        .respondWithSuccess()
        .respondWithSuccess()
        .respondWithProblem()
        .testRequests([
          {
            method: 'POST',
            url: '/v1/projects/1/datasets/trees/properties',
            data: { name: 'species' }
          },
          {
            method: 'POST',
            url: '/v1/projects/1/datasets/trees/properties',
            data: { name: 'circumference' }
          },
          {
            method: 'POST',
            url: '/v1/projects/1/datasets/trees/entities',
            data: {
              source: getSource(csv),
              updates: [
                {
                  uuid: uuids[0],
                  data: { species: 'dogwood', circumference: '2', height: '1' }
                },
                {
                  uuid: uuids[1],
                  data: { species: 'elm', circumference: '5', height: '4' }
                }
              ]
            }
          }
        ]);
    });

    it('sends empty property values for updates only', () => {
      testData.extendedDatasets.createPast(1, {
        properties: [{ name: 'height' }]
      });
      const id = uuid();
      const csv = createCSV([
        ['__id', 'label', 'height', 'circumference'],
        ['', 'dogwood', '', ''],
        [id, 'elm', '', '']
      ]);
      return showModal()
        .request(modal => selectFile(modal, csv))
        .modify(respondWithEntities)
        .complete()
        .request(async (modal) => {
          await toggleExtra(modal, 'circumference');
          return modal.get('.modal-actions .btn-primary').trigger('click');
        })
        .respondWithSuccess()
        .respondWithProblem()
        .testRequests([
          {
            method: 'POST',
            url: '/v1/projects/1/datasets/trees/properties',
            data: { name: 'circumference' }
          },
          {
            method: 'POST',
            url: '/v1/projects/1/datasets/trees/entities',
            data: {
              source: getSource(csv),
              entities: [
                { label: 'dogwood' }
              ],
              updates: [
                { uuid: id, label: 'elm', data: { circumference: '', height: '' } }
              ]
            }
          }
        ]);
    });

    it('only shows warning about missing properties if file contains a new entity, not exclusively updates', () => {
      testData.extendedDatasets.createPast(1, {
        properties: [{ name: 'height' }]
      });
      const id = uuid();
      // Returns `true` if the modal shows the missingProperties warning and
      // `false` if not.
      const hasWarning = (modal) => {
        const warnings = modal.findComponent(EntityUploadWarnings);
        if (!warnings.exists()) return false;
        const { missingProperties } = warnings.props();
        return missingProperties != null && missingProperties.length === 1 &&
          missingProperties[0] === 'height';
      };
      return showModal()
        // File that is exclusively new entities
        .afterResponses(async (modal) => {
          await selectFile(modal, createCSV([
            ['__id', 'label'],
            ['', 'dogwood']
          ]));
          hasWarning(modal).should.be.true;
        })
        // File that is a mix of new entities and updates
        .request(async (modal) => {
          await selectFile(modal, createCSV([
            ['__id', 'label'],
            ['', 'dogwood'],
            [id, 'elm']
          ]));
        })
        .modify(respondWithEntities)
        .afterResponse(modal => {
          hasWarning(modal).should.be.true;
        })
        // File that is exclusively updates
        .request(async (modal) => {
          await selectFile(modal, createCSV([
            ['__id', 'label'],
            [id, 'elm']
          ]));
        })
        .modify(respondWithEntities)
        .afterResponse(modal => {
          hasWarning(modal).should.be.false;
        })
        // File with a header error
        .afterResponses(async (modal) => {
          await selectFile(modal, createCSV([
            ['__id', 'label', 'label', 'circumference'],
            ['', 'dogwood', 'dogwood', '1']
          ]));
          should.exist(modal.getComponent(EntityUploadErrors).props().duplicateColumns);
          // Some warnings are shown, just not about missingProperties.
          const warnings = modal.getComponent(EntityUploadWarnings).props();
          warnings.extraProperties.should.eql(['circumference']);
          should.not.exist(warnings.missingProperties);
          warnings.count.should.equal(1);
        })
        // File with a data error
        .afterResponses(async (modal) => {
          await selectFile(modal, createCSV([
            ['__id', 'label', 'circumference'],
            ['', '', '1']
          ]));
          should.exist(modal.getComponent(EntityUploadErrors).props().dataError);
          // Some warnings are shown, just not about missingProperties.
          const warnings = modal.getComponent(EntityUploadWarnings).props();
          warnings.extraProperties.should.eql(['circumference']);
          should.not.exist(warnings.missingProperties);
        });
    });

    it('shows an error about unknown entities', () => {
      testData.extendedDatasets.createPast(1);
      const newEntity = ['', 'New Entity'];
      const csv = createCSV([
        ['__id', 'label'],
        // Page 1
        ...new Array(5).fill(newEntity),
        // Page 2
        [faker.string.uuid(), 'Updated Entity'],
        ...new Array(4).fill(newEntity),
        // Page 3
        [faker.string.uuid(), 'Updated Entity']
      ]);
      const findError = (modal) => {
        const alerts = modal.findAllComponents(EntityUploadAlert);
        if (alerts.length === 0) return modal.findComponent(EntityUploadAlert);
        alerts.length.should.equal(1);
        const text = alerts[0].get('p').text();
        text.should.startWith('Some rows contain Entity IDs that were not found');
        return alerts[0];
      };
      return showModal()
        .afterResponse(async (modal) => {
          await selectFile(modal, csv);
          findError(modal).exists().should.be.false;
        })
        .request(modal =>
          modal.get('.pagination [aria-label="Next page"]').trigger('click'))
        .modify(respondWithEntities)
        .afterResponse(modal => {
          const { serverEntities } = modal.vm.$container.requestData.localResources;
          serverEntities.dataExists.should.be.true;
          serverEntities.size.should.equal(0);

          const errors = modal.getComponent(EntityUploadErrors).props();
          errors.count.should.equal(1);
          should.exist(errors.unknownEntities);
          findError(modal).props().ranges.should.eql([[6, 6]]);

          const button = modal.get('.modal-actions .btn-primary');
          button.attributes('aria-disabled').should.equal('true');
        })
        .request(modal =>
          modal.get('.pagination [aria-label="Next page"]').trigger('click'))
        .modify(respondWithEntities)
        .afterResponse(modal => {
          // As additional unknown entities are discovered, they are added to
          // the list.
          findError(modal).props().ranges.should.eql([[6, 6], [11, 11]]);
        })
        .request(modal =>
          modal.get('.pagination [aria-label="Previous page"]').trigger('click'))
        .modify(respondWithEntities)
        .afterResponse(modal => {
          // The first unknown entity is not added a second time.
          findError(modal).props().ranges.should.eql([[6, 6], [11, 11]]);
        })
        .request(modal => {
          const a = findError(modal).findAll('a');
          a.length.should.equal(2);
          return a[1].trigger('click');
        })
        .modify(respondWithEntities)
        .afterResponse(async (modal) => {
          const table = modal.getComponent(EntityUploadTable);
          table.props().rowIndex.should.equal(10);
          table.props().highlighted.should.eql([10, 10]);

          // Selecting any file clears the error.
          await selectFile(modal, csv);
          findError(modal).exists().should.be.false;
          const button = modal.get('.modal-actions .btn-primary');
          button.attributes('aria-disabled').should.equal('false');
        });
    });
  });

  it('shows row counts', () => {
    const csv = createCSV([
      ['__id', 'label'],
      ['', 'dogwood'],
      ['', 'elm'],
      [uuid(), 'pine']
    ]);
    return showModal()
      .request(modal => selectFile(modal, csv))
      .modify(respondWithEntities)
      .afterResponse(modal => {
        const counts = modal.getComponent(EntityUploadRowCounts).props();
        counts.should.eql({ created: 2, updated: 1 });
      });
  });
});
