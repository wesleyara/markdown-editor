<script setup lang="ts">
import { Check, ChevronDown } from '@lucide/vue'
import {
  SelectContent, SelectGroup, SelectItem, SelectItemIndicator, SelectItemText, SelectLabel, SelectPortal, SelectRoot,
  SelectTrigger, SelectValue, SelectViewport
} from 'reka-ui'

interface Option { value: string, label: string }

defineProps<{ label: string, groups: { label?: string, options: Option[] }[] }>()
const model = defineModel<string>({ required: true })
</script>

<template>
  <div class="field">
    <span class="field-label">{{ label }}</span>
    <SelectRoot v-model="model">
      <SelectTrigger
        class="select"
        :aria-label="label"
      >
        <SelectValue />
        <ChevronDown :size="14" />
      </SelectTrigger>
      <SelectPortal>
        <SelectContent
          class="select-menu"
          position="popper"
          align="end"
          :side-offset="4"
        >
          <SelectViewport>
            <SelectGroup
              v-for="(group, i) in groups"
              :key="i"
              class="select-group"
            >
              <SelectLabel
                v-if="group.label"
                class="select-label"
              >
                {{ group.label }}
              </SelectLabel>
              <SelectItem
                v-for="option in group.options"
                :key="option.value"
                class="select-item"
                :value="option.value"
              >
                <SelectItemText>{{ option.label }}</SelectItemText>
                <SelectItemIndicator><Check :size="14" /></SelectItemIndicator>
              </SelectItem>
            </SelectGroup>
          </SelectViewport>
        </SelectContent>
      </SelectPortal>
    </SelectRoot>
  </div>
</template>
