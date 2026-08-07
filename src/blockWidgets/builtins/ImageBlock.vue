<script setup>
import { computed } from 'vue'
import { useChatsStore } from '../../stores/chats'
import { chatImageUrl } from '../../api/images'
import CodeBlock from '../../components/chat/CodeBlock.vue'

const props = defineProps({
  code: String,
  language: String,
})

const chats = useChatsStore()

/**
 * An ```image``` (or ```video```) codeblock body holds one payload per line.
 * Each payload is either a data: URL, an http(s) URL, or a filesystem path.
 * Filesystem paths are fetched through the per-chat, allow-listed
 * /api/chats/{id}/image endpoint (the backend only serves paths that appear
 * in the chat's history), so access is limited to images in the chat.
 */
const mediaItems = computed(() => {
  const lines = (props.code || '')
    .split('\n')
    .map(l => l.trim())
    .filter(l => l.length > 0)

  return lines.map(line => {
    let src
    if (line.startsWith('data:') || line.startsWith('http://') || line.startsWith('https://')) {
      src = line
    } else if (chats.currentChatId != null) {
      src = chatImageUrl(chats.currentChatId, line)
    } else {
      src = null
    }
    const isVideo =
      props.language === 'video' ||
      /\.(mp4|webm|mkv|avi|mov)$/i.test(line)
    return { src, isVideo, line }
  })
})

// If we have no chat context to resolve local paths with, fall back to a
// plain code block so the raw path is still visible.
const canRender = computed(() => mediaItems.value.some(it => it.src !== null))
</script>

<template>
  <div v-if="canRender" class="media-block">
    <template v-for="(it, i) in mediaItems" :key="i">
      <figure v-if="it.src" class="media-figure">
        <video v-if="it.isVideo" :src="it.src" controls class="media-video"></video>
        <img v-else :src="it.src" class="media-image" alt="Embedded image" loading="lazy" />
      </figure>
      <div v-else class="media-unavailable">
        <code>{{ it.line }}</code>
        <span class="media-unavailable-note">(image unavailable)</span>
      </div>
    </template>
  </div>
  <CodeBlock v-else :code="code" :language="language || 'image'" />
</template>

<style scoped>
.media-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 8px 0;
}

.media-figure {
  margin: 0;
  display: flex;
  justify-content: flex-start;
}

.media-image {
  max-width: 100%;
  max-height: 480px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  object-fit: contain;
}

.media-video {
  max-width: 100%;
  max-height: 480px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
}

.media-unavailable {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 12px;
  background: var(--bg-tertiary);
  border: 1px dashed var(--border);
  border-radius: var(--radius);
  font-size: 12px;
  color: var(--text-muted);
}

.media-unavailable code {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-secondary);
  word-break: break-all;
}

.media-unavailable-note {
  font-size: 11px;
}
</style>
