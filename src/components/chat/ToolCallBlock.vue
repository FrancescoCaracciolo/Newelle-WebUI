<script setup>
import { ref, computed } from 'vue'
import { useChatsStore } from '../../stores/chats'
import { chatImageUrl } from '../../api/images'

const props = defineProps({
  tool: Object,
})

const expanded = ref(false)
const chats = useChatsStore()

/**
 * Some tools carry their visual payload in the arguments themselves, so the
 * image/video can be rendered inline even when the backend hasn't forwarded a
 * display_text (e.g. old history messages, or a backend that doesn't persist
 * display_text). This extracts a media source from known tool arguments.
 *
 * Returns { src, isVideo } or null.
 */
const mediaFromArgs = computed(() => {
  const name = props.tool?.name
  const args = props.tool?.arguments || {}
  if (!name || !args) return null

  // show_image / read_image: single path or URL argument
  if (name === 'show_image' || name === 'read_image') {
    const path = args.image_path_or_url || args.path || args.image_path
    return resolveMedia(path, false)
  }
  // show_video
  if (name === 'show_video') {
    const path = args.video_path || args.path
    return resolveMedia(path, true)
  }
  // generate_image / image_generator tools often set display_text, but if the
  // arguments include a direct output path, use that as a fallback.
  if (name === 'generate_image' || name === 'image_generator') {
    const path = args.output_path || args.path || args.image_path
    return resolveMedia(path, false)
  }
  return null
})

function resolveMedia(path, isVideo) {
  if (!path || typeof path !== 'string') return null
  if (path.startsWith('data:') || path.startsWith('http://') || path.startsWith('https://')) {
    return { src: path, isVideo }
  }
  if (chats.currentChatId != null) {
    return { src: chatImageUrl(chats.currentChatId, path), isVideo }
  }
  return null
}
</script>

<template>
  <div class="tool-call">
    <div class="tool-header" @click="expanded = !expanded">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>
      </svg>
      <span class="tool-name">{{ tool.name || 'Tool Call' }}</span>
      <svg
        width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
        class="chevron" :class="{ expanded }"
      >
        <polyline points="9 18 15 12 9 6"/>
      </svg>
    </div>
    <!-- Inline media preview for tools whose arguments carry an image/video.
         This renders even without a backend display_text, so old chats work. -->
    <div v-if="mediaFromArgs" class="tool-media">
      <video v-if="mediaFromArgs.isVideo" :src="mediaFromArgs.src" controls class="tool-media-video"></video>
      <img v-else :src="mediaFromArgs.src" class="tool-media-image" alt="Tool output image" loading="lazy" />
    </div>
    <div v-if="expanded" class="tool-body">
      <pre>{{ JSON.stringify(tool.arguments || tool, null, 2) }}</pre>
    </div>
  </div>
</template>

<style scoped>
.tool-call {
  background: var(--bg-secondary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  margin: 4px 0;
  overflow: hidden;
}

.tool-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  cursor: pointer;
  color: var(--green);
  font-size: 13px;
}

.tool-header:hover {
  background: var(--bg-tertiary);
}

.tool-name {
  font-weight: 500;
}

.chevron {
  margin-left: auto;
  color: var(--text-muted);
  transition: transform 0.15s;
}

.chevron.expanded {
  transform: rotate(90deg);
}

.tool-body {
  border-top: 1px solid var(--border);
  padding: 10px 14px;
}

.tool-body pre {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-secondary);
  white-space: pre-wrap;
  word-break: break-all;
}

.tool-media {
  padding: 8px 12px;
  border-top: 1px solid var(--border);
}

.tool-media-image {
  max-width: 100%;
  max-height: 480px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  object-fit: contain;
}

.tool-media-video {
  max-width: 100%;
  max-height: 480px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
}
</style>
