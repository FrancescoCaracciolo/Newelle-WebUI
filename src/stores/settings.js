import { defineStore } from 'pinia'
import * as api from '../api/settings'
import { useSkillsStore } from './skills'

export const useSettingsStore = defineStore('settings', {
  state: () => ({
    prompts: [],
    tools: [],
    commands: [],
    interfaces: [],
    settings: {},
    scheduledTasks: [],
    loading: false,
    llmProviders: [],
    llmStatus: { provider: '', model: '', secondary_on: false, secondary_provider: '', secondary_model: '' },
    llmModels: [],
    llmSettings: [],
    profiles: [],
    currentProfile: '',
    modes: [],
    currentMode: '',
    modeEditorOptions: { prompts: [], tools: [], skills: [], icons: [], states: [] },
    providerSettings: {},
    permissions: null,
  }),

  actions: {
    async fetchPrompts() {
      this.prompts = await api.getPrompts()
    },

    async setPromptActive(key, active) {
      await api.setPromptActive(key, active)
      await this.fetchPrompts()
    },

    async setCustomPrompt(key, text) {
      await api.setCustomPrompt(key, text)
      await this.fetchPrompts()
    },

    async deleteCustomPrompt(key) {
      await api.deleteCustomPrompt(key)
      await this.fetchPrompts()
    },

    async fetchTools() {
      this.tools = await api.getTools()
    },

    async setToolEnabled(name, enabled) {
      await api.setToolEnabled(name, enabled)
      await this.fetchTools()
    },

    async fetchInterfaces() {
      this.interfaces = await api.getInterfaces()
    },

    async setInterfaceEnabled(key, enabled) {
      await api.setInterfaceEnabled(key, enabled)
      await this.fetchInterfaces()
    },

    async startInterface(key) {
      await api.startInterface(key)
      await this.fetchInterfaces()
    },

    async stopInterface(key) {
      await api.stopInterface(key)
      await this.fetchInterfaces()
    },

    async fetchInterfaceSettings(key) {
      return await api.getInterfaceSettings(key)
    },

    async setInterfaceSettings(key, values) {
      await api.setInterfaceSettings(key, values)
      return await this.fetchInterfaceSettings(key)
    },

    async runInterfaceSettingAction(interfaceKey, key, action = 'primary') {
      await api.runInterfaceSettingAction(interfaceKey, key, action)
      return await this.fetchInterfaceSettings(interfaceKey)
    },

    async fetchSettings() {
      this.settings = await api.getSettings()
    },

    async patchSettings(settings) {
      await api.patchSettings(settings)
      await this.fetchSettings()
    },

    async fetchScheduledTasks() {
      this.scheduledTasks = await api.getScheduledTasks()
    },

    async createScheduledTask(data) {
      await api.createScheduledTask(data)
      await this.fetchScheduledTasks()
    },

    async deleteScheduledTask(taskId) {
      await api.deleteScheduledTask(taskId)
      await this.fetchScheduledTasks()
    },

    async setScheduledTaskEnabled(taskId, enabled) {
      await api.setScheduledTaskEnabled(taskId, enabled)
      await this.fetchScheduledTasks()
    },

    // LLM actions
    async fetchLlmProviders() {
      this.llmProviders = await api.getLlmProviders()
    },

    async fetchLlmStatus() {
      this.llmStatus = await api.getLlmStatus()
    },

    async fetchLlmModels(provider) {
      const res = await api.getLlmModels(provider)
      this.llmModels = res.models
      return res
    },

    async setLlmProvider(provider) {
      await api.setLlmProvider(provider)
      await this.fetchLlmStatus()
      await this.fetchLlmModels(provider)
    },

    async setLlmModel(model, provider) {
      await api.setLlmModel(model, provider)
      await this.fetchLlmStatus()
    },

    async fetchLlmSettings(provider) {
      const res = await api.getLlmSettings(provider)
      this.llmSettings = res.settings
      return res
    },

    async setLlmSettings(provider, settings) {
      await api.setLlmSettings(provider, settings)
      await this.fetchLlmSettings(provider)
      await this.fetchLlmStatus()
    },

    async duplicateLlm(data) {
      const res = await api.duplicateLlm(data)
      await this.fetchLlmProviders()
      await this.fetchLlmStatus()
      return res
    },

    async deleteLlmProvider(key) {
      const res = await api.deleteLlmProvider(key)
      await this.fetchLlmProviders()
      await this.fetchLlmStatus()
      return res
    },

    async fetchProviderSettings(category, provider = null) {
      const result = await api.getProviderSettings(category, provider)
      this.providerSettings[category] = result
      return result
    },

    async setProviderSettings(category, data) {
      const result = await api.setProviderSettings(category, data)
      this.providerSettings[category] = result
      return result
    },

    async runProviderSettingAction(category, provider, key, action = 'primary') {
      await api.runProviderSettingAction(category, provider, key, action)
      return await this.fetchProviderSettings(category, provider)
    },

    async fetchPermissions() {
      this.permissions = await api.getPermissions()
      return this.permissions
    },

    async setPermissions(values) {
      this.permissions = await api.setPermissions(values)
      return this.permissions
    },

    async fetchProfiles() {
      this.profiles = await api.getProfiles()
    },

    async fetchCurrentProfile() {
      const res = await api.getCurrentProfile()
      this.currentProfile = res.profile
    },

    async switchProfile(name) {
      await api.switchProfile(name)
      this.currentProfile = name
      await Promise.all([
        this.fetchSettings(),
        this.fetchLlmStatus(),
        this.fetchProfiles(),
        this.fetchTools(),
      ])
    },

    async createProfile(data) {
      await api.createProfile(data)
      await this.fetchProfiles()
    },

    async deleteProfile(name) {
      await api.deleteProfile(name)
      await this.fetchProfiles()
    },

    async updateCurrentProfile() {
      await api.updateCurrentProfile()
      await this.fetchProfiles()
    },

    async exportProfile(name) {
      return await api.exportProfile(name)
    },

    async importProfile(data) {
      await api.importProfile(data)
      await this.fetchProfiles()
    },

    async fetchModes() {
      this.modes = await api.getModes()
    },

    async fetchCurrentMode() {
      const res = await api.getCurrentMode()
      this.currentMode = res.mode
    },

    async fetchMode(name) {
      return await api.getMode(name)
    },

    async fetchModeEditorOptions() {
      let options = null
      try {
        options = await api.getModeEditorOptions()
      } catch (_error) {
        // Older/running API processes may not have the aggregate endpoint yet.
        // The established settings endpoints contain the same live catalog and
        // make a safe compatibility fallback.
      }

      const hasPrompts = Array.isArray(options?.prompts) && options.prompts.length > 0
      const hasTools = Array.isArray(options?.tools) && options.tools.length > 0
      const hasSkills = Array.isArray(options?.skills) && options.skills.length > 0
      const skillsStore = useSkillsStore()

      let fallbackPrompts = []
      let fallbackTools = []
      if (!hasPrompts || !hasTools) {
        const [prompts, tools] = await Promise.all([
          api.getPrompts(),
          api.getTools(),
        ])
        fallbackPrompts = prompts.map(prompt => ({
          key: prompt.key,
          name: prompt.name,
          description: prompt.description || '',
          profile_text: prompt.text || '',
        }))

        const groups = new Map()
        for (const tool of tools) {
          const groupName = tool.tools_group || ''
          if (!groups.has(groupName)) groups.set(groupName, [])
          groups.get(groupName).push({
            name: tool.name,
            title: tool.title || tool.name,
            description: tool.description || '',
            icon: tool.icon_name || null,
          })
        }
        fallbackTools = [...groups.entries()].map(([name, groupedTools]) => ({
          name,
          title: name || 'Other',
          tools: groupedTools,
        }))
      }

      if (!hasSkills) await skillsStore.fetchSkills()

      this.modeEditorOptions = {
        prompts: hasPrompts ? options.prompts : fallbackPrompts,
        tools: hasTools ? options.tools : fallbackTools,
        skills: hasSkills
          ? options.skills
          : skillsStore.skills.map(skill => ({
              name: skill.name,
              description: skill.description || '',
            })),
        icons: Array.isArray(options?.icons) && options.icons.length
          ? options.icons
          : ['applications-system-symbolic'],
        states: Array.isArray(options?.states) && options.states.length
          ? options.states
          : ['enable', 'remove', 'no_change'],
      }
      return this.modeEditorOptions
    },

    async refreshModeState() {
      await Promise.all([
        this.fetchModes(),
        this.fetchCurrentMode(),
        this.fetchModeEditorOptions(),
        this.fetchTools(),
        this.fetchPrompts(),
      ])
      await useSkillsStore().fetchSkills()
    },

    async createMode(data) {
      const mode = await api.createMode(data)
      await this.refreshModeState()
      return mode
    },

    async updateMode(name, data) {
      const mode = await api.updateMode(name, data)
      await this.refreshModeState()
      return mode
    },

    async deleteMode(name) {
      const result = await api.deleteMode(name)
      await this.refreshModeState()
      return result
    },

    async setActiveMode(name) {
      await api.setActiveMode(name)
      await this.refreshModeState()
    },
  },
})
