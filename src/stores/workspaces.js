import { defineStore } from 'pinia'
import * as api from '../api/workspaces'
import { useChatsStore } from './chats'
import { useFoldersStore } from './folders'
import { useMessagesStore } from './messages'
import { useSettingsStore } from './settings'

export const useWorkspacesStore = defineStore('workspaces', {
  state: () => ({ workspaces: [], activeId: null, busy: false, error: '', revision: 0 }),
  getters: {
    active: state => state.workspaces.find(w => w.id === state.activeId),
  },
  actions: {
    async fetch() {
      const revision = this.revision
      const data = await api.listWorkspaces()
      if (this.busy || revision !== this.revision) return
      const changed = this.activeId !== null && this.activeId !== data.active_workspace_id
      this.workspaces = data.workspaces
      this.activeId = data.active_workspace_id
      if (changed) {
        this.busy = true
        try { await this.refreshContext() }
        finally { this.busy = false }
      }
    },
    async refreshContext() {
      const chats = useChatsStore()
      const messages = useMessagesStore()
      const settings = useSettingsStore()
      const previousChatId = chats.currentChatId
      await Promise.all([chats.fetchChats(), useFoldersStore().fetchFolders(),
        settings.fetchSettings(), settings.fetchCurrentProfile(), settings.fetchLlmStatus(),
        settings.fetchCurrentMode(), settings.fetchModes(), settings.fetchTools()])
      const selected = this.active?.selected_chat
      const id = chats.chats.some(c => c.id === previousChatId) ? previousChatId
        : chats.chats.some(c => c.id === selected) ? selected : chats.chats.find(c => !c.call)?.id
      chats.currentChatId = id ?? null
      messages.setMessages(id != null ? await chats.fetchHistory(id) : [])
      this.revision++
    },
    async mutate(operation) {
      if (this.busy || useMessagesStore().generating) {
        this.error = 'Finish or stop the response before changing workspaces.'
        return false
      }
      this.busy = true
      this.error = ''
      try {
        const data = await operation()
        this.workspaces = data.workspaces
        this.activeId = data.active_workspace_id
        await this.refreshContext()
        return true
      } catch (error) {
        this.error = error.response?.data?.detail || error.message || 'Workspace change failed.'
        return false
      } finally {
        this.busy = false
      }
    },
    switchTo(id) { return this.mutate(() => api.switchWorkspace(id)) },
    changePath(path) { return this.mutate(() => api.setWorkspacePath(this.activeId, path)) },
    save(id, data) { return this.mutate(() => id ? api.editWorkspace(id, data) : api.createWorkspace(data)) },
    remove(id) { return this.mutate(() => api.deleteWorkspace(id)) },
    move(chatId, id) { return this.mutate(() => api.moveChat(chatId, id)) },
  },
})
