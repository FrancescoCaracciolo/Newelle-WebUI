import getClient from './client'

export function getSkills() {
  return getClient().get('/api/skills').then(r => r.data)
}

export function setSkillEnabled(name, enabled) {
  return getClient().post('/api/skills/set-enabled', { name, enabled }).then(r => r.data)
}

export function addSkill(file) {
  const formData = new FormData()
  formData.append('file', file, file.name || 'skill.zip')
  return getClient().post('/api/skills/add', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }).then(r => r.data)
}

export function deleteSkill(name) {
  return getClient().delete(`/api/skills/${encodeURIComponent(name)}`).then(r => r.data)
}
