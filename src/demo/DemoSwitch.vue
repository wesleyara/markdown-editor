<script setup lang="ts">
import { SwitchRoot, SwitchThumb } from 'reka-ui'

defineProps<{ label: string, hint?: string }>()
const model = defineModel<boolean>({ required: true })
</script>

<template>
  <label class="field">
    <span class="field-label">
      {{ label }}
      <small v-if="hint">{{ hint }}</small>
    </span>
    <SwitchRoot
      v-model="model"
      class="switch"
    >
      <SwitchThumb class="switch-thumb" />
    </SwitchRoot>
  </label>
</template>
