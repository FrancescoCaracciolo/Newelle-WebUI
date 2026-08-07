import { defineStore } from 'pinia'
import * as api from '../api/stt'

export const useSttStore = defineStore('stt', {
  state: () => ({
    providers: [],
    status: { provider: '', secondary_on: false, secondary_provider: '', wakeword_engine: '' },
    settings: [],
  }),

  actions: {
    async fetchProviders() {
      this.providers = await api.getSttProviders()
    },

    async fetchStatus() {
      this.status = await api.getSttStatus()
    },

    async setProvider(provider) {
      await api.setSttProvider(provider)
      await this.fetchStatus()
      await this.fetchSettings(provider)
    },

    async fetchSettings(provider) {
      const res = await api.getSttSettings(provider)
      this.settings = res.settings
      return res
    },

    async updateSetting(provider, key, value) {
      await api.setSttSettings(provider, { [key]: value })
      await this.fetchSettings(provider)
    },
  },
})
