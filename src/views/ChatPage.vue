<script setup>
import { onMounted, watch, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useChatsStore } from '../stores/chats'
import { useMessagesStore } from '../stores/messages'
import ChatView from '../components/chat/ChatView.vue'

const props = defineProps({
  id: [String, Number],
})

const route = useRoute()
const chats = useChatsStore()
const messages = useMessagesStore()
const loadError = ref('')
let loadVersion = 0

async function loadChat(chatId) {
  if (chatId != null) {
    const version = ++loadVersion
    const numId = Number(chatId)
    try {
      const history = await chats.fetchHistory(numId)
      if (version !== loadVersion) return
      chats.currentChatId = numId
      messages.setMessages(history)
      loadError.value = ''
    } catch (error) {
      if (version !== loadVersion) return
      chats.currentChatId = null
      messages.setMessages([])
      loadError.value = error.response?.data?.detail || 'Could not load chat.'
    }
  }
}

onMounted(async () => {
  if (props.id != null) {
    await loadChat(props.id)
  }
})

watch(() => route.params.id, (newId) => {
    if (newId != null) {
      loadChat(newId)
    } else {
      loadVersion++
      loadError.value = ''
    }
})
</script>

<template>
  <p v-if="loadError" role="alert">{{ loadError }}</p>
  <ChatView />
</template>
