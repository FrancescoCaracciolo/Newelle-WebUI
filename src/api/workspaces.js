import getClient from './client'

export const listWorkspaces = () => getClient().get('/api/workspaces').then(r => r.data)
export const createWorkspace = data => getClient().post('/api/workspaces', data).then(r => r.data)
export const editWorkspace = (id, data) => getClient().patch(`/api/workspaces/${id}`, data).then(r => r.data)
export const switchWorkspace = id => getClient().post(`/api/workspaces/${id}/switch`).then(r => r.data)
export const setWorkspacePath = (id, path) => getClient().post(`/api/workspaces/${id}/path`, { path }).then(r => r.data)
export const deleteWorkspace = id => getClient().delete(`/api/workspaces/${id}`).then(r => r.data)
export const moveChat = (chatId, id) => getClient().post(`/api/chats/${chatId}/workspace`, { workspace_id: id }).then(r => r.data)
