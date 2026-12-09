<!--
Copyright 2023 ODK Central Developers
See the NOTICE file at the top-level directory of this distribution and at
https://github.com/getodk/central-frontend/blob/master/NOTICE.

This file is part of ODK Central. It is subject to the license terms in
the LICENSE file found in the top-level directory of this distribution and at
https://www.apache.org/licenses/LICENSE-2.0. No part of ODK Central,
including this file, may be copied, modified, propagated, or distributed
except according to the terms contained in the LICENSE file.
-->
<template>
  <table-freeze v-if="project.dataExists" id="entity-table" ref="table"
    :class="{ deleted }"
    :data="odataEntities.value" key-prop="__id"
    :frozen-only="properties == null" divider @action="afterAction">
    <template #head-frozen>
      <th><span class="sr-only">{{ $t('common.rowNumber') }}</span></th>
      <th v-if="!deleted && project.verbs.has('entity.delete')" class="col-select-row">
        <label :aria-label="$t('action.selectRow')">
          <input type="checkbox" :checked="allSelected" @change="changeAllSelection($event.target.checked)">
        </label>
      </th>
      <th class="col-actions"></th>
      <th>{{ $t('header.createdBy') }}</th>
      <th>{{ $t('header.createdAt') }}</th>
      <th v-if="!deleted">{{ $t('common.lastUpdate') }}</th>
      <th v-else class="col-deleted-at">{{ $t('header.deletedAt') }}</th>
    </template>
    <template #head-scrolling>
      <template v-if="properties != null">
        <th v-for="property of properties" :key="property.name">
          <span v-tooltip.text>{{ property.name }}</span>
        </th>
      </template>
      <th>{{ $t('entity.label') }}</th>
      <th>{{ $t('entity.entityId') }}</th>
    </template>

    <template #data-frozen="{ data, index, dataKey }">
      <entity-metadata-row :entity="data"
        :row-number="data.__system.rowNumber"
        :verbs="project.verbs" :deleted="deleted"
        :awaiting-response="awaitingDeletedResponses.has(data.__id)"
        :data-key="dataKey"
        @selection-changed="handleSelectionChanged($event, index)"/>
    </template>
    <template #data-scrolling="{ data, dataKey }">
      <entity-data-row :entity="data" :properties="properties" :data-key="dataKey"/>
    </template>
  </table-freeze>
</template>

<script setup>
import { inject, ref } from 'vue';
import { useRouter } from 'vue-router';

import EntityDataRow from './data-row.vue';
import EntityMetadataRow from './metadata-row.vue';
import TableFreeze from '../table/freeze.vue';

import useRoutes from '../../composables/routes';
import { markRowsChanged, markRowsDeleted } from '../../util/dom';
import { useRequestData } from '../../request-data';

defineOptions({
  name: 'EntityTable'
});
const props = defineProps({
  properties: Array,
  deleted: {
    type: Boolean,
    default: false
  },
  awaitingDeletedResponses: {
    type: Set,
    required: true
  },
  allSelected: Boolean
});
const emit = defineEmits(['update', 'resolve', 'delete', 'restore', 'selectionChanged', 'update:allSelected']);


// The component does not assume that this data will exist when the component is
// created.
const { project, odataEntities } = useRequestData();

const router = useRouter();
const { entityPath } = useRoutes();
const datasetName = inject('datasetName');

const afterAction = ({ target, data }) => {
  const { classList } = target;
  if (classList.contains('delete-button'))
    emit('delete', data);
  else if (classList.contains('update-button'))
    emit('update', data);
  else if (classList.contains('resolve-button'))
    emit('resolve', data);
  else if (classList.contains('restore-button'))
    emit('restore', data);
  else if (target.tagName === 'TR') {
    if (props.deleted) return;
    // allows selecting cell content for copy/paste
    const selection = window.getSelection();
    if (selection && selection.toString().length > 0) {
      return;
    }
    const path = entityPath(project.id, datasetName, data.__id);
    window.open(router.resolve(path).href, '_blank', 'noopener');
  }
};
const table = ref(null);
const findIndex = (uuid) =>
  odataEntities.value.findIndex(entity => entity.__id === uuid);
const afterUpdate = (uuid) => {
  markRowsChanged(table.value.getRowPair(findIndex(uuid)));
};
const afterDelete = (uuid) => {
  const index = findIndex(uuid);
  markRowsDeleted(table.value.getRowPair(index));
  odataEntities.value.splice(index, 1);
};

const handleSelectionChanged = (checked, index) => {
  const data = odataEntities.value[index];
  data.__system.selected = checked;

  // If unchecking any item, uncheck the header
  if (!checked) {
    emit('update:allSelected', false);
  }
  emit('selectionChanged', data, checked);
};

const changeAllSelection = (checked) => {
  emit('update:allSelected', checked);
  odataEntities.value.forEach(e => {
    e.__system.selected = checked;
  });
  emit('selectionChanged', 'all', checked);
};

defineExpose({ afterUpdate, afterDelete });
</script>

<style lang="scss">
@import '../../assets/scss/mixins';

#entity-table {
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
      // Heading of the column that shows Entity deletion timestamp
      "deletedAt": "Deleted at"
    }
  }
}
</i18n>

<!-- Autogenerated by destructure.js -->
<i18n>
{
  "de": {
    "header": {
      "deletedAt": "Gelöscht am"
    }
  },
  "es": {
    "header": {
      "deletedAt": "Suprimida el"
    }
  },
  "fr": {
    "header": {
      "deletedAt": "Supprimée le"
    }
  },
  "it": {
    "header": {
      "deletedAt": "Eliminato il"
    }
  },
  "pt": {
    "header": {
      "deletedAt": "Excluída em"
    }
  },
  "zh": {
    "header": {
      "deletedAt": "删除于"
    }
  },
  "zh-Hant": {
    "header": {
      "deletedAt": "刪除於"
    }
  }
}
</i18n>
