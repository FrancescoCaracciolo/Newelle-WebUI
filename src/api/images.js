import getClient, { getClientBaseURL, getClientApiKey } from './client'

export function uploadChatImage(chatId, file) {
  const formData = new FormData()
  formData.append('file', file, file.name || 'image')
  return getClient().post(`/api/chats/${chatId}/images`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }).then(r => r.data)
}

/**
 * Build the URL to fetch a chat image for use in an <img :src>.
 *
 * The backend only serves a path that is referenced by an ```image``` block
 * inside the chat's history, so this endpoint is intentionally scoped per
 * chat. ``path`` is the filesystem path returned by uploadChatImage (or any
 * path embedded by tools/models in an image codeblock). The optional API key
 * is appended as a query param so the request authenticates when used
 * directly in an <img> tag (which cannot send Authorization headers).
 */
export function chatImageUrl(chatId, path) {
  const base = getClientBaseURL().replace(/\/$/, '')
  const params = new URLSearchParams({ path })
  const apiKey = getClientApiKey()
  if (apiKey) params.append('api_key', apiKey)
  return `${base}/api/chats/${chatId}/image?${params.toString()}`
}
