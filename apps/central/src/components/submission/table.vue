<!--
Copyright 2019 ODK Central Developers
See the NOTICE file at the top-level directory of this distribution and at
https://github.com/getodk/central-frontend/blob/master/NOTICE.

This file is part of ODK Central. It is subject to the license terms in
the LICENSE file found in the top-level directory of this distribution and at
https://www.apache.org/licenses/LICENSE-2.0. No part of ODK Central,
including this file, may be copied, modified, propagated, or distributed
except according to the terms contained in the LICENSE file.
-->
<template>
  <table-freeze v-if="project.dataExists && form.dataExists" id="submission-table" ref="table"
    :class="{ deleted }"
    :data="chunkyOData" key-prop="__id" :frozen-only="fields == null" divider
    @action="handleActions">
    <template #head-frozen>
      <th><span class="sr-only">{{ $t('common.rowNumber') }}</span></th>
      <th v-if="!draft && !deleted && project.verbs.has('submission.delete')" class="col-select-row">
        <label :aria-label="$t('action.selectRow')">
          <input type="checkbox" :checked="allSelected" @change="changeAllSelection($event.target.checked)">
        </label>
      </th>
      <th class="col-actions"></th>
      <th v-if="!draft">{{ $t('header.submitterName') }}</th>
      <th>{{ $t('header.submissionDate') }}</th>
      <th v-if="!draft && !deleted">{{ $t('header.state') }}</th>
      <th v-if="!draft && deleted" class="col-deleted-at">{{ $t('header.deletedAt') }}</th>
    </template>
    <template #head-scrolling>
      <template v-if="fields != null">
        <th v-for="field of fields" :key="field.path">
          <span v-tooltip.text>{{ field.header }}</span>
        </th>
      </template>
      <th>{{ $t('header.instanceId') }}</th>
    </template>

    <template #data-frozen="{ data, index }">
      <submission-metadata-row :project-id="projectId" :xml-form-id="xmlFormId"
        :draft="draft" :submission="data" :deleted="deleted" :awaiting-response="awaitingDeletedResponses.has(data.__id)"
        :row-number="data.__system.rowNumber" :verbs="project.verbs"
        @selection-changed="handleSelectionChanged($event, index)"/>
    </template>
    <template #data-scrolling="{ data }">
      <submission-data-row :project-id="projectId" :xml-form-id="xmlFormId"
        :draft="draft" :submission="data" :fields="fields" :deleted="deleted"/>
    </template>
  </table-freeze>
</template>

<script setup>
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import SubmissionDataRow from './data-row.vue';
import SubmissionMetadataRow from './metadata-row.vue';
import TableFreeze from '../table/freeze.vue';

import useChunkyArray from '../../composables/chunky-array';
import useRoutes from '../../composables/routes';
import { markRowsChanged, markRowsDeleted } from '../../util/dom';
import { useRequestData } from '../../request-data';

defineOptions({
  name: 'SubmissionTable'
});
const props = defineProps({
  projectId: {
    type: String,
    required: true
  },
  xmlFormId: {
    type: String,
    required: true
  },
  deleted: {
    type: Boolean,
    default: false
  },
  draft: Boolean,
  fields: Array,
  awaitingDeletedResponses: {
    type: Set,
    required: true
  },
  allSelected: Boolean
});
const emit = defineEmits(['review', 'delete', 'restore', 'selectionChanged', 'update:allSelected']);

// The component does not assume that this data will exist when the component is
// created.
const { project, form, odata } = useRequestData();

const router = useRouter();
const { submissionPath } = useRoutes();

const chunkyOData = useChunkyArray(computed(() => odata.value));

const handleActions = ({ target, data }) => {
  if (target.classList.contains('review-button')) emit('review', data);
  else if (target.classList.contains('delete-button')) emit('delete', data);
  else if (target.classList.contains('restore-button')) emit('restore', data);
  else if (target.tagName === 'TR') {
    if (props.deleted) return;
    // allows selecting cell content for copy/paste
    const selection = window.getSelection();
    if (selection && selection.toString().length > 0) {
      return;
    }
    const path = submissionPath(props.projectId, props.xmlFormId, data.__id);
    window.open(router.resolve(path).href, '_blank', 'noopener');
  }
};
const table = ref(null);
const findIndex = (instanceId) =>
  odata.value.findIndex(submission => submission.__id === instanceId);
const afterReview = (instanceId) => {
  markRowsChanged(table.value.getRowPair(findIndex(instanceId)));
};
const afterDelete = (instanceId) => {
  const index = findIndex(instanceId);
  markRowsDeleted(table.value.getRowPair(index));
  odata.value.splice(index, 1);
};

const handleSelectionChanged = (checked, index) => {
  const data = odata.value[index];
  data.__system.selected = checked;

  // If unchecking any item, uncheck the header
  if (!checked) {
    emit('update:allSelected', false);
  }
  emit('selectionChanged', data, checked);
};

const changeAllSelection = (checked) => {
  emit('update:allSelected', checked);
  odata.value.forEach(e => {
    e.__system.selected = checked;
  });
  emit('selectionChanged', 'all', checked);
};

defineExpose({ afterReview, afterDelete });
</script>

<style lang="scss">
@import '../../assets/scss/mixins';

#submission-table {
  table:has(tbody:empty) { display: none; }

  tbody tr {
    cursor: pointer;
  }

  &.deleted tbody tr {
    cursor: auto;
  }

  .table-freeze-scrolling {
    th, td {
      @include text-overflow-ellipsis;
      max-width: 250px;
      &:last-child { max-width: 325px; }
    }
  }

  .col-select-row {
    padding: 0;

    label {
      padding: 11px 15px;
      cursor: pointer;
      margin-bottom: 0;

      input {
        cursor: pointer;
      }

      &:hover input {
        outline-style: auto;
      }
    }
  }

  th.col-select-row label {
    padding: 7px 15px;
  }

  th.col-deleted-at { color: $color-danger; }
}
</style>

<i18n lang="json5">
{
  "en": {
    "header": {
      // @transifexKey component.ProjectFormAccessTable.header.state
      "state": "State",
      // Heading of the column that shows Submission deletion timestamp
      "deletedAt": "Deleted at"
    }
  }
}
</i18n>

<!-- Autogenerated by destructure.js -->
<i18n>
{
  "cs": {
    "header": {
      "state": "Stav"
    }
  },
  "de": {
    "header": {
      "deletedAt": "Gelöscht am",
      "state": "Status"
    }
  },
  "es": {
    "header": {
      "deletedAt": "Suprimido el",
      "state": "Estado"
    }
  },
  "fr": {
    "header": {
      "deletedAt": "Supprimé à",
      "state": "État"
    }
  },
  "id": {
    "header": {
      "state": "Status"
    }
  },
  "it": {
    "header": {
      "deletedAt": "Eliminato il",
      "state": "Stato"
    }
  },
  "ja": {
    "header": {
      "state": "状態"
    }
  },
  "pt": {
    "header": {
      "deletedAt": "Excluída em",
      "state": "Status"
    }
  },
  "sw": {
    "header": {
      "state": "hali"
    }
  },
  "zh": {
    "header": {
      "deletedAt": "删除于",
      "state": "状态"
    }
  },
  "zh-Hant": {
    "header": {
      "deletedAt": "刪除於",
      "state": "狀態"
    }
  }
}
</i18n>
