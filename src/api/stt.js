import getClient from './client'

export function recognizeSpeech(audioBlob) {
  const formData = new FormData()
  formData.append('file', audioBlob, 'recording.wav')
  return getClient().post('/api/stt/recognize', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  }).then(r => r.data)
}

export function getSttProviders() {
  return getClient().get('/api/stt/providers').then(r => r.data)
}

export function getSttStatus() {
  return getClient().get('/api/stt/status').then(r => r.data)
}

export function setSttProvider(provider) {
  return getClient().post('/api/stt/set-provider', { provider }).then(r => r.data)
}

export function getSttSettings(provider) {
  const params = provider ? { provider } : {}
  return getClient().get('/api/stt/settings', { params }).then(r => r.data)
}

export function setSttSettings(provider, settings) {
  return getClient().post('/api/stt/settings', { provider, settings }).then(r => r.data)
}

