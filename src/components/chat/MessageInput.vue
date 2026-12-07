<script setup>
import { ref, nextTick, onBeforeUnmount, computed, watch } from 'vue'
import { recognizeSpeech } from '../../api/stt'
import { uploadChatImage } from '../../api/images'
import { useChatsStore } from '../../stores/chats'
import VoiceRecorder from '../../utils/voiceRecorder'

const emit = defineEmits(['send', 'stop', 'regenerate', 'remove-pending'])
const props = defineProps({
  disabled: Boolean,
  streaming: Boolean,
  pendingMessages: { type: Array, default: () => [] },
})

const chats = useChatsStore()

const text = ref('')
const textarea = ref(null)
const recordingState = ref('idle')
const fileInput = ref(null)
const attaching = ref(false)
const attachError = ref('')
// Pending image path(s) to prepend as ```image``` blocks when sending.
const pendingImages = ref([])
const sendMode = ref('queue')

let recorder = null
let draftChatId = null

function saveDraft() {
  if (draftChatId != null) chats.drafts[draftChatId] = { text: text.value, images: [...pendingImages.value] }
}
watch(() => chats.currentChatId, id => {
  saveDraft()
  recorder?.cancel()
  if (recorder) recorder.onTranscript = null
  recorder = null
  draftChatId = id
  text.value = chats.drafts[id]?.text || ''
  pendingImages.value = [...(chats.drafts[id]?.images || [])]
  attachError.value = ''
  nextTick(autoResize)
}, { immediate: true, flush: 'sync' })

const hasChat = computed(() => chats.currentChatId !== null)

watch(() => props.streaming, (streaming) => {
  if (!streaming) sendMode.value = 'queue'
})

function buildImageBlock(path) {
  return '```image\n' + path + '\n```'
}

function handleSend(mode = props.streaming ? sendMode.value : 'send') {
  let msg = text.value.trim()
  if (!msg && !pendingImages.value.length) return
  if (props.disabled) return
  // Prepend any pending image blocks, mirroring the desktop app.
  if (pendingImages.value.length) {
    const blocks = pendingImages.value.map(image => buildImageBlock(image.path)).join('\n')
    msg = blocks + '\n' + msg
    pendingImages.value = []
  }
  emit('send', msg, mode)
  text.value = ''
  nextTick(() => autoResize())
}

function handleKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    handleSend()
  }
}

function autoResize() {
  if (textarea.value) {
    textarea.value.style.height = 'auto'
    textarea.value.style.height = Math.min(textarea.value.scrollHeight, 200) + 'px'
  }
}

async function toggleRecording() {
  if (recordingState.value === 'idle') {
    await startRecording()
  } else if (recordingState.value === 'recording') {
    await stopRecording()
  }
}

async function startRecording() {
  const recordingChatId = chats.currentChatId
  if (!recorder) {
    recorder = new VoiceRecorder()
    recorder.onTranscript = (transcript) => {
      if (transcript && chats.currentChatId === recordingChatId) {
        text.value = text.value ? text.value + ' ' + transcript : transcript
        nextTick(() => {
          if (chats.currentChatId !== recordingChatId) return
          autoResize()
          handleSend()
        })
      }
    }
    recorder.onError = (error) => {
      console.error('Voice recording error:', error)
    }
    recorder.onStateChange = (state) => {
      recordingState.value = state
    }
  }

  try {
    await recorder.start(recognizeSpeech)
  } catch (err) {
    console.error('Failed to start recording:', err)
  }
}

async function stopRecording() {
  if (recorder) {
    await recorder.stop()
  }
}

function cancelRecording() {
  if (recorder) {
    recorder.cancel()
  }
}

function pickImage() {
  fileInput.value?.click()
}

async function onImageChanged(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) {
    attachError.value = 'Please select an image file'
    return
  }
  if (chats.currentChatId == null) {
    attachError.value = 'Open or create a chat before attaching an image'
    return
  }
  attaching.value = true
  const chatId = chats.currentChatId
  attachError.value = ''
  try {
    const res = await uploadChatImage(chatId, file)
    if (res?.path) {
      const image = { path: res.path, name: file.name }
      if (chats.currentChatId === chatId) pendingImages.value = [...pendingImages.value, image]
      else {
        const draft = chats.drafts[chatId] || { text: '', images: [] }
        chats.drafts[chatId] = { ...draft, images: [...draft.images, image] }
      }
    }
  } catch (err) {
    attachError.value = err.response?.data?.detail || 'Failed to attach image'
  } finally {
    attaching.value = false
  }
}

function removePendingImage(idx) {
  pendingImages.value = pendingImages.value.filter((_, i) => i !== idx)
}

onBeforeUnmount(() => {
  saveDraft()
  if (recorder) {
    recorder.cancel()
  }
})
</script>

<template>
  <div class="message-input-area">
    <div v-if="pendingMessages.length" class="pending-messages">
      <div class="pending-heading">
        <span>Pending messages</span>
        <span class="pending-count">{{ pendingMessages.length }}</span>
      </div>
      <div v-for="pending in pendingMessages" :key="pending.id" class="pending-item">
        <span class="pending-kind" :class="{ steering: pending.steer }">
          {{ pending.steer ? 'Steer' : 'Queue' }}
        </span>
        <span class="pending-preview">{{ pending.preview || pending.message }}</span>
        <button
          class="pending-remove"
          type="button"
          title="Remove pending message"
          :aria-label="`Remove pending message: ${pending.preview || pending.message}`"
          @click="$emit('remove-pending', pending.id)"
        >×</button>
      </div>
    </div>
    <div v-if="pendingImages.length || attachError" class="attach-preview">
      <div v-for="(img, idx) in pendingImages" :key="img.path" class="attach-chip">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
          <circle cx="8.5" cy="8.5" r="1.5"/>
          <polyline points="21 15 16 10 5 21"/>
        </svg>
        <span class="attach-chip-name truncate">{{ img.name }}</span>
        <button class="attach-chip-remove" @click="removePendingImage(idx)" title="Remove">×</button>
      </div>
      <span v-if="attachError" class="attach-error">{{ attachError }}</span>
    </div>
    <div class="input-container">
      <textarea
        ref="textarea"
        v-model="text"
        :placeholder="streaming ? 'Message while Newelle is replying…' : 'Type a message…'"
        :disabled="disabled && !streaming"
        @keydown="handleKeydown"
        @input="autoResize"
        rows="1"
      ></textarea>
      <input ref="fileInput" type="file" accept="image/*" class="hidden-input" @change="onImageChanged" />
      <div class="input-actions">
        <button
          class="action-btn attach-btn"
          :class="{ 'busy': attaching }"
          @click="pickImage"
          :disabled="attaching || (disabled && !streaming) || !hasChat"
          title="Attach image"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
          </svg>
        </button>
        <button
          class="action-btn mic-btn"
          :class="{ 'recording': recordingState === 'recording', 'processing': recordingState === 'processing' }"
          @click="toggleRecording"
          :disabled="recordingState === 'processing' || (disabled && !streaming)"
          :title="recordingState === 'recording' ? 'Stop recording' : 'Start voice input'"
        >
          <svg v-if="recordingState !== 'recording'" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
            <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
            <line x1="12" y1="19" x2="12" y2="23"/>
            <line x1="8" y1="23" x2="16" y2="23"/>
          </svg>
          <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <rect x="6" y="6" width="12" height="12" rx="2"/>
          </svg>
        </button>
        <template v-if="streaming">
          <div class="send-mode" role="group" aria-label="Message timing">
            <button
              type="button"
              :class="{ selected: sendMode === 'queue' }"
              :aria-pressed="sendMode === 'queue'"
              title="Send after the current reply"
              @click="sendMode = 'queue'"
            >Queue</button>
            <button
              type="button"
              :class="{ selected: sendMode === 'steer' }"
              :aria-pressed="sendMode === 'steer'"
              title="Add to the next model request"
              @click="sendMode = 'steer'"
            >Steer</button>
          </div>
          <button
            class="send-btn"
            :class="{ 'steer-send': sendMode === 'steer' }"
            :disabled="disabled || (!text.trim() && !pendingImages.length)"
            @click="handleSend()"
            :title="sendMode === 'steer' ? 'Steer the current response' : 'Queue for after the current response'"
          >
            <svg v-if="sendMode === 'steer'" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M4 12h15"/><path d="m13 6 6 6-6 6"/><path d="M4 5v14"/>
            </svg>
            <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="22" y1="2" x2="11" y2="13"/>
              <polygon points="22 2 15 22 11 13 2 9 22 2"/>
            </svg>
          </button>
          <button
            class="action-btn stop-btn"
            @click="$emit('stop')"
            title="Stop"
            aria-label="Stop generation"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="6" width="12" height="12" rx="2"/>
            </svg>
          </button>
        </template>
        <template v-else>
          <button
            class="action-btn"
            :disabled="disabled"
            @click="$emit('regenerate')"
            title="Regenerate"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="23 4 23 10 17 10"/>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
            </svg>
          </button>
          <button
            class="send-btn"
            :disabled="disabled || (!text.trim() && !pendingImages.length)"
            @click="handleSend()"
            title="Send"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="22" y1="2" x2="11" y2="13"/>
              <polygon points="22 2 15 22 11 13 2 9 22 2"/>
            </svg>
          </button>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.message-input-area {
  padding: 12px 20px 16px;
  border-top: 1px solid var(--border);
  background: var(--bg-primary);
  flex-shrink: 0;
}

.pending-messages {
  max-width: 800px;
  margin: 0 auto 8px;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg-secondary);
}

.pending-heading {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 5px;
  color: var(--text-muted);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.pending-count {
  min-width: 18px;
  padding: 1px 5px;
  border-radius: 99px;
  background: var(--bg-tertiary);
  color: var(--text-secondary);
  text-align: center;
}

.pending-item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 4px 0;
  color: var(--text-secondary);
  font-size: 12px;
}

.pending-kind {
  flex: 0 0 auto;
  color: var(--text-muted);
  font-size: 10px;
  font-weight: 600;
  text-transform: uppercase;
}

.pending-kind.steering {
  color: var(--accent);
}

.pending-preview {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pending-remove {
  flex: 0 0 auto;
  width: 22px;
  height: 22px;
  border-radius: var(--radius-sm);
  color: var(--text-muted);
  font-size: 16px;
  line-height: 1;
}

.pending-remove:hover {
  background: var(--bg-hover);
  color: var(--red);
}

.input-container {
  max-width: 800px;
  margin: 0 auto;
  display: flex;
  align-items: flex-end;
  gap: 8px;
  background: var(--bg-tertiary);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 8px 12px;
  transition: border-color 0.2s;
}

.input-container:focus-within {
  border-color: var(--accent);
}

textarea {
  flex: 1;
  background: none;
  border: none;
  resize: none;
  min-height: 24px;
  max-height: 200px;
  padding: 4px 0;
  line-height: 1.5;
  color: var(--text-primary);
}

textarea:focus {
  border: none;
  outline: none;
}

textarea::placeholder {
  color: var(--text-muted);
}

.input-actions {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
  padding-bottom: 2px;
}

.action-btn, .send-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius);
  color: var(--text-muted);
  transition: all 0.15s;
}

.action-btn:hover:not(:disabled) {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.mic-btn.recording {
  color: var(--red);
  animation: pulse-mic 1.5s ease-in-out infinite;
}

.mic-btn.processing {
  color: var(--accent);
}

@keyframes pulse-mic {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}

.stop-btn {
  color: var(--red);
}

.stop-btn:hover {
  background: var(--red-dim);
}

.send-btn {
  background: var(--accent);
  color: #fff;
}

.send-btn:hover:not(:disabled) {
  background: var(--accent-hover);
}

.send-btn.steer-send {
  background: var(--bg-tertiary);
  color: var(--accent);
  border: 1px solid var(--accent);
}

.send-btn.steer-send:hover:not(:disabled) {
  background: var(--accent);
  color: #fff;
}

.send-btn:disabled {
  background: var(--bg-hover);
  color: var(--text-muted);
}

.hidden-input {
  display: none;
}

.attach-btn:hover:not(:disabled) {
  color: var(--accent);
}

.attach-btn.busy {
  color: var(--accent);
  animation: pulse-mic 1.5s ease-in-out infinite;
}

.attach-preview {
  max-width: 800px;
  margin: 0 auto 6px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.send-mode {
  display: flex;
  align-items: center;
  padding: 2px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg-primary);
}

.send-mode button {
  padding: 5px 7px;
  border-radius: calc(var(--radius) - 2px);
  color: var(--text-muted);
  font-size: 11px;
  transition: background 0.15s, color 0.15s;
}

.send-mode button:hover {
  color: var(--text-primary);
}

.send-mode button.selected {
  background: var(--bg-hover);
  color: var(--text-primary);
}

@media (max-width: 560px) {
  .send-mode button {
    padding-inline: 5px;
    font-size: 10px;
  }
}

.attach-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 8px;
  background: var(--bg-tertiary);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  font-size: 12px;
  color: var(--text-secondary);
  max-width: 200px;
}

.attach-chip-name {
  flex: 1;
  min-width: 0;
}

.attach-chip-remove {
  color: var(--text-muted);
  font-size: 14px;
  line-height: 1;
  padding: 0 2px;
}

.attach-chip-remove:hover {
  color: var(--red);
}

.attach-error {
  font-size: 12px;
  color: var(--red);
}
</style>
