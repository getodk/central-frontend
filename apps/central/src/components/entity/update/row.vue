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
  <tr class="entity-update-row"
    :class="{ 'row-changed': label != null && markValueChanged && modelValue != null }">
    <td v-if="label != null" class="label-cell">
      <label :for="textareaId" v-tooltip.text>
        {{ requiredLabel(label, required) }}
      </label>
    </td>
    <td class="new-value">
      <div class="form-group">
        <textarea-autosize :id="textareaId" ref="textarea"
          :model-value="modelValue ?? oldValue ?? ''"
          :required="required" :disabled="disabled"
          :disabled-message="disabledMessage" @update:model-value="update"/>
      </div>
    </td>
  </tr>
</template>

<script>
let id = 0;
</script>
<script setup>
import { ref } from 'vue';

import TextareaAutosize from '../../textarea-autosize.vue';

import { requiredLabel } from '../../../util/dom';

defineOptions({
  name: 'EntityUpdateRow'
});
const props = defineProps({
  modelValue: String,
  oldValue: String,
  label: String,
  required: Boolean,
  disabled: Boolean,
  disabledMessage: String,
  markValueChanged: Boolean
});
const emit = defineEmits(['update:modelValue']);

id += 1;
const textareaId = `entity-update-row-textarea${id}`;


const update = (value) => {
  // We emit `undefined` if `value` is the same as props.oldValue. If `value` is
  // an empty string, and props.oldValue is nullish, the two are considered to
  // be the same. We emit `undefined` rather than `null` so that axios won't
  // send the value.
  emit('update:modelValue', value !== (props.oldValue ?? '') ? value : undefined);
};

const textarea = ref(null);
defineExpose({ textarea });
</script>

<style lang="scss">
@import '../../../assets/scss/mixins';

.entity-update-row {
  $vpadding: 4px;
  .label-cell, .new-value { padding-bottom: $vpadding; }
  .label-cell {
    padding-left: 15px;
    padding-right: 15px;
    padding-top: #{$vpadding + $padding-top-form-control};
  }
  .new-value {
    padding-top: $vpadding;
    padding-right: 0px;
  }

  &.row-changed {
    color: $blue-700;
  }

  .label-cell { @include text-overflow-ellipsis; }
  label {
    // Needed for the text to truncate.
    display: inline;
    margin-bottom: 0;
    font-weight: 400;
  }

  .form-group {
    margin-bottom: 0;
    padding-bottom: 0;
  }
}

.table > tbody > tr.entity-update-row.row-changed {
  &, &:hover, &:focus-within {
    background-color: $blue-100;
  }
}
</style>
