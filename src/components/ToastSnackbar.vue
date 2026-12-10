<script setup lang="ts">
defineProps<{ modelValue: boolean; message: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
</script>

<template>
  <v-snackbar
    :model-value="modelValue"
    timeout="2200"
    location="bottom right"
    @update:model-value="emit('update:modelValue', $event)"
  >
    {{ message }}
  </v-snackbar>
</template>
