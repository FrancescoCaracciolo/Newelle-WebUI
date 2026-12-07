import { defineStore } from 'pinia'
import { setChatMessages } from '../api/chats'
import {
  addPendingMessage,
  getPendingMessages,
  interactWithTool as apiInteractWithTool,
  removePendingMessage,
  stopChat as apiStopChat,
} from '../api/messages'
import { createChatStream } from '../api/streaming'
import { mergeStreamChunk } from '../utils/streamingMerge'
import { useChatsStore } from './chats'
import { useWorkspacesStore } from './workspaces'

export const useMessagesStore = defineStore('messages', {
  state: () => ({
    messages: [],
    streaming: false,
    streamingContent: '',
    generating: false,
    activeChatId: null,
    pendingMessages: [],
    stopStreamFn: null,
    pendingInteraction: null,
    // Tool display_text entries received during the current stream. Each entry
    // is { tool, display_text } — the display_text holds markdown (e.g. an
    // ```image``` block) shown inline while the model keeps generating.
    toolResults: [],
  }),

  actions: {
    setMessages(messages) {
      if (Array.isArray(messages)) {
        this.messages = messages
      } else if (messages?.chat) {
        this.messages = messages.chat
      } else {
        this.messages = []
      }
    },

    async send(text) {
      if (this.generating || useWorkspacesStore().busy) {
        throw new Error('Finish the current operation before sending a message.')
      }
      this.generating = true
      try {
        await this.startMessage(text)
      } catch (error) {
        this.generating = false
        this.streaming = false
        this.activeChatId = null
        throw error
      }
    },

    async refreshPending(chatId = this.activeChatId ?? useChatsStore().currentChatId) {
      if (chatId == null) {
        this.pendingMessages = []
        return
      }
      try {
        const result = await getPendingMessages(chatId)
        if (useChatsStore().currentChatId === chatId) {
          this.pendingMessages = result.messages || []
        }
      } catch (error) {
        console.error('Failed to refresh pending messages:', error)
      }
    },

    async queue(text, steer = false, chatId = this.activeChatId) {
      if (chatId == null) throw new Error('No active chat to queue a message for.')
      const result = await addPendingMessage(chatId, text, steer)
      if (useChatsStore().currentChatId === chatId) {
        this.pendingMessages = result.messages || []
      }
    },

    async removeQueued(pendingId, chatId = useChatsStore().currentChatId) {
      if (chatId == null) return
      const result = await removePendingMessage(chatId, pendingId)
      if (useChatsStore().currentChatId === chatId) {
        this.pendingMessages = result.messages || []
      }
    },

    async startMessage(text) {
      const chats = useChatsStore()
      if (chats.currentChatId == null) {
        await chats.createChat()
      }
      if (chats.currentChatId == null) {
        throw new Error('Could not create a chat.')
      }
      const streamChatId = chats.currentChatId
      this.activeChatId = streamChatId
      await this.refreshPending(streamChatId)

      // 1. Build updated message list with the new user message appended
      const userMsg = { User: 'User', Message: text }
      const updatedMessages = [...this.messages, userMsg]

      // 2. Show the user message immediately (optimistic)
      this.messages = updatedMessages

      // 3. Push the updated messages to the backend chat
      try {
        await setChatMessages(streamChatId, updatedMessages)
      } catch (e) {
        console.error('Failed to push message to backend:', e)
        throw e
      }

      // 4. Start streaming the LLM response
      this.generating = true
      this.streaming = true
      this.streamingContent = ''
      this.toolResults = []

      this.stopStreamFn = createChatStream(streamChatId, {
        onChunk: (delta) => {
          this.streamingContent = mergeStreamChunk(this.streamingContent, delta)
        },
        onTool: (data) => {
          if (data?.display_text) {
            this.toolResults = [...this.toolResults, {
              tool: data.tool,
              display_text: data.display_text,
            }]
          }
        },
        onToolInteraction: (data) => {
          this.pendingInteraction = data
        },
        onTurnDone: async () => {
          this.streamingContent = ''
          this.toolResults = []
          try {
            const history = await chats.fetchHistory(streamChatId)
            if (chats.currentChatId === streamChatId) this.setMessages(history)
          } catch (e) {
            console.error('Failed to refresh history between queued messages:', e)
          }
        },
        onDone: async () => {
          this.streaming = false
          this.generating = false
          this.stopStreamFn = null
          this.activeChatId = null
          this.pendingInteraction = null
          this.toolResults = []
          // Re-fetch full history to get the complete state
          try {
            const history = await chats.fetchHistory(streamChatId)
            if (chats.currentChatId === streamChatId) this.setMessages(history)
            await this.refreshPending(streamChatId)
            await chats.fetchChats()
          } catch (e) {
            console.error('Failed to refresh history after stream:', e)
          }
        },
        onError: (msg) => {
          this.streaming = false
          this.generating = false
          this.stopStreamFn = null
          this.activeChatId = null
          this.pendingInteraction = null
          this.toolResults = []
          console.error('Stream error:', msg)
          this.refreshPending(streamChatId)
        },
      })
    },

    async respondToInteraction(optionIndex) {
      if (!this.pendingInteraction) return
      const { interaction_id } = this.pendingInteraction
      this.pendingInteraction = null
      try {
        await apiInteractWithTool(interaction_id, optionIndex)
      } catch (e) {
        console.error('Failed to respond to tool interaction:', e)
      }
    },

    async regenerate() {
      const chats = useChatsStore()
      if (!chats.currentChatId || this.messages.length === 0) return

      // Remove the last assistant message (if any), keep user message
      const last = this.messages[this.messages.length - 1]
      const trimmed = last?.User === 'Assistant' ? this.messages.slice(0, -1) : [...this.messages]

      this.messages = trimmed
      const streamChatId = chats.currentChatId
      this.activeChatId = streamChatId
      try {
        await setChatMessages(chats.currentChatId, trimmed)
      } catch (e) {
        console.error('Failed to trim messages for regenerate:', e)
      }

      // Re-stream from the last user message
      this.generating = true
      this.streaming = true
      this.streamingContent = ''
      this.toolResults = []

      this.stopStreamFn = createChatStream(streamChatId, {
        onChunk: (delta) => {
          this.streamingContent = mergeStreamChunk(this.streamingContent, delta)
        },
        onTool: (data) => {
          if (data?.display_text) {
            this.toolResults = [...this.toolResults, {
              tool: data.tool,
              display_text: data.display_text,
            }]
          }
        },
        onToolInteraction: (data) => {
          this.pendingInteraction = data
        },
        onTurnDone: async () => {
          this.streamingContent = ''
          this.toolResults = []
          try {
            const history = await chats.fetchHistory(streamChatId)
            if (chats.currentChatId === streamChatId) this.setMessages(history)
          } catch (e) {
            console.error('Failed to refresh history between queued messages:', e)
          }
        },
        onDone: async () => {
          this.streaming = false
          this.generating = false
          this.stopStreamFn = null
          this.activeChatId = null
          this.pendingInteraction = null
          this.toolResults = []
          try {
            const history = await chats.fetchHistory(streamChatId)
            if (chats.currentChatId === streamChatId) this.setMessages(history)
            await this.refreshPending(streamChatId)
            await chats.fetchChats()
          } catch (e) {
            console.error('Failed to refresh after regenerate:', e)
          }
        },
        onError: (msg) => {
          this.streaming = false
          this.generating = false
          this.stopStreamFn = null
          this.activeChatId = null
          this.pendingInteraction = null
          this.toolResults = []
          console.error('Regenerate stream error:', msg)
          this.refreshPending(streamChatId)
        },
      })
    },

    stop() {
      const chatId = this.activeChatId
      apiStopChat(this.activeChatId).catch((error) => {
        console.error('Failed to stop generation:', error)
        if (this.activeChatId === chatId) {
          this.stopStreamFn?.()
          this.stopStreamFn = null
          this.activeChatId = null
          this.streaming = false
          this.generating = false
          this.pendingInteraction = null
          this.toolResults = []
        }
      })
    },
  },
})
