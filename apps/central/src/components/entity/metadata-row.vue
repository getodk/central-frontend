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
  <tr class="entity-metadata-row" :class="{ 'entity-row-selected': entity.__system.selected }">
    <td class="row-number">
      <router-link v-if="!deleted" :to="entityDetailsPath" target="_blank" @click.stop>
        {{ $n(rowNumber, 'noGrouping') }}
      </router-link>
      <template v-else>
        {{ $n(rowNumber, 'noGrouping') }}
      </template>
    </td>
    <td v-if="!deleted && verbs.has('entity.delete')" class="col-select-row">
      <label :aria-label="$t('action.selectRow')" @click.stop>
        <input type="checkbox" :checked="entity.__system.selected" @change="$emit('selectionChanged', $event.target.checked)">
      </label>
    </td>
    <td class="col-actions">
      <entity-actions v-if="!deleted" :entity="entity" :awaiting-response="awaitingResponse"/>
      <div v-else-if="deleted && verbs.has('entity.restore')" class="btn-group">
        <button type="button"
          class="restore-button btn btn-default"
          :aria-disabled="awaitingResponse">
          <span class="icon-recycle"></span>{{ $t('action.restore') }}<spinner :state="awaitingResponse"/>
        </button>
      </div>
    </td>
    <td class="creator-name">
      <span v-tooltip.text>{{ entity.__system.creatorName }}</span>
    </td>
    <td><date-time :iso="entity.__system.createdAt"/></td>
    <td v-if="!deleted" class="last-updated-cell">
      <div class="col-content">
        <date-time :iso="entity.__system.updatedAt" class="updated-at"/>
        <span v-if="entity.__system.conflict" class="wrap-circle">
          <span class="icon-warning"></span>
        </span>
      </div>
    </td>
    <td v-else class="last-updated-cell">
      <date-time :iso="entity.__system.deletedAt"/>
    </td>
  </tr>
</template>

<script setup>
import { computed } from 'vue';

import DateTime from '../date-time.vue';
import EntityActions from './actions.vue';
import Spinner from '../spinner.vue';

import useRoutes from '../../composables/routes';
import { useRequestData } from '../../request-data';

defineOptions({
  name: 'EntityMetadataRow'
});
const props = defineProps({
  entity: {
    type: Object,
    required: true
  },
  rowNumber: {
    type: Number,
    required: true
  },
  verbs: {
    type: Set,
    required: true
  },
  deleted: {
    type: Boolean,
    default: false
  },
  awaitingResponse: Boolean
});
defineEmits(['selectionChanged']);

const { dataset } = useRequestData();
const { entityPath } = useRoutes();

const entityDetailsPath = computed(() =>
  entityPath(dataset.projectId, dataset.name, props.entity.__id));
</script>

<style lang="scss">
@import '../../assets/scss/mixins';
@import '../../assets/scss/variables';


.entity-row-selected {
  background-color: $color-selected-row;
}

.entity-metadata-row {
  .creator-name {
    @include text-overflow-ellipsis;
    max-width: 250px;
  }

  .last-updated-cell {
    padding-top: 4px;
    padding-bottom: 4px;
  }

  .col-content {
    align-items: flex-start;
    display: flex;
    margin-top: 3px;
  }
  .updated-at {
    margin-right: 21px;

    &:empty { width: 75px; }
  }
  .wrap-circle {
    width: 26px;
    display: inline-block;
    background: $color-danger;
    height: 26px;
    border-radius: 15px;
    text-align: center;
    color: $color-text-inverse;
    margin-top: -2px;
    margin-left: auto;
  }
  .col-deleted-at { color: $color-danger; }
}
</style>
