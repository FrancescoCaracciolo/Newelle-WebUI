import { defineStore } from 'pinia'
import * as api from '../api/skills'

export const useSkillsStore = defineStore('skills', {
  state: () => ({
    skills: [],
  }),

  actions: {
    async fetchSkills() {
      this.skills = await api.getSkills()
    },

    async setEnabled(name, enabled) {
      await api.setSkillEnabled(name, enabled)
      await this.fetchSkills()
    },

    async addSkill(file) {
      const res = await api.addSkill(file)
      await this.fetchSkills()
      return res
    },

    async deleteSkill(name) {
      await api.deleteSkill(name)
      await this.fetchSkills()
    },
  },
})
