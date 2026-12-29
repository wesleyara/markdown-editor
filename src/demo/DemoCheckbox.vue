<script setup lang="ts">
import { Check } from '@lucide/vue'
import { CheckboxIndicator, CheckboxRoot } from 'reka-ui'

defineProps<{ label: string }>()
const model = defineModel<boolean>({ required: true })
</script>

<template>
  <label class="check">
    <CheckboxRoot
      v-model="model"
      class="checkbox"
    >
      <CheckboxIndicator class="checkbox-mark">
        <Check
          :size="12"
          :stroke-width="3"
        />
      </CheckboxIndicator>
    </CheckboxRoot>
    {{ label }}
  </label>
</template>
