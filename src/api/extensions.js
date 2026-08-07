import getClient from './client'

export function getExtensions() {
  return getClient().get('/api/extensions').then(r => r.data)
}

export function getExtensionSettings(extensionId) {
  return getClient().get(`/api/extensions/${extensionId}/settings`).then(r => r.data)
}

export function setExtensionSettings(extensionId, settings) {
  return getClient().post(`/api/extensions/${extensionId}/settings`, { settings }).then(r => r.data)
}

export function setExtensionEnabled(extensionId, enabled) {
  return getClient().post(`/api/extensions/${extensionId}/set-enabled`, {
    extension_id: extensionId,
    enabled,
  }).then(r => r.data)
}

export function addExtension(file) {
  const formData = new FormData()
  formData.append('file', file, file.name || 'extension.py')
  return getClient().post('/api/extensions/add', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }).then(r => r.data)
}

export function deleteExtension(extensionId) {
  return getClient().delete(`/api/extensions/${extensionId}`).then(r => r.data)
}
