<script setup>
import { computed } from 'vue'
import { parseMessageSegments } from '../../utils/messageParsing'
import CodeBlockOrWidget from './CodeBlockOrWidget.vue'

/**
 * Renders a tool result's display_text inline during streaming.
 *
 * Tools like show_image set display_text to a markdown snippet (e.g. an
 * ```image path``` block) so non-GTK frontends can show what the tool did.
 * The segments are parsed the same way as a regular message, so fenced
 * ```image``` blocks render through CodeBlockOrWidget → ImageBlock.
 */
const props = defineProps({
  tool: Object, // { tool, display_text }
})

const segments = computed(() =>
  props.tool?.display_text
    ? parseMessageSegments(props.tool.display_text)
    : [],
)
</script>

<template>
  <div class="tool-display" v-if="tool?.display_text">
    <div class="tool-display-header">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>
      </svg>
      <span class="tool-display-name">{{ tool.tool || 'Tool' }}</span>
    </div>
    <div class="tool-display-body">
      <template v-for="(seg, i) in segments" :key="i">
        <CodeBlockOrWidget v-if="seg.type === 'code'" :code="seg.content" :language="seg.language" />
        <div v-else-if="seg.type === 'text'" class="tool-display-text">{{ seg.content }}</div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.tool-display {
  background: var(--bg-secondary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
}

.tool-display-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  color: var(--green);
  font-size: 12px;
  font-weight: 500;
}

.tool-display-name {
  font-weight: 600;
}

.tool-display-body {
  border-top: 1px solid var(--border);
  padding: 10px 14px;
  background: var(--bg-tertiary);
}

.tool-display-text {
  font-size: 13px;
  color: var(--text-secondary);
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
