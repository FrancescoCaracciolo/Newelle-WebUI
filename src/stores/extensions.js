import { defineStore } from 'pinia'
import * as api from '../api/extensions'

export const useExtensionsStore = defineStore('extensions', {
  state: () => ({
    extensions: [],
    // settings cache keyed by extension id
    settingsByExtension: {},
  }),

  actions: {
    async fetchExtensions() {
      this.extensions = await api.getExtensions()
    },

    async setEnabled(id, enabled) {
      await api.setExtensionEnabled(id, enabled)
      await this.fetchExtensions()
    },

    async fetchSettings(id) {
      const res = await api.getExtensionSettings(id)
      this.settingsByExtension = { ...this.settingsByExtension, [id]: res.settings }
      return res
    },

    async updateSetting(id, key, value) {
      await api.setExtensionSettings(id, { [key]: value })
      await this.fetchSettings(id)
    },

    async addExtension(file) {
      const res = await api.addExtension(file)
      await this.fetchExtensions()
      return res
    },

    async deleteExtension(id) {
      await api.deleteExtension(id)
      const next = { ...this.settingsByExtension }
      delete next[id]
      this.settingsByExtension = next
      await this.fetchExtensions()
    },
  },
})
