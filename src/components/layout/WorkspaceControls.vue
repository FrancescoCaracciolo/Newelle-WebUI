<script setup>
import { ref, computed } from 'vue'
import { useWorkspacesStore } from '../../stores/workspaces'
import { useSettingsStore } from '../../stores/settings'
import { useMessagesStore } from '../../stores/messages'

defineProps({ manageOnly: Boolean })
const workspaces = useWorkspacesStore()
const settings = useSettingsStore()
const messages = useMessagesStore()
const dialog = ref(null)
const editingId = ref(null)
const form = ref({ name: '', path: '', profile: null, mode: 'Normal' })
const disabled = computed(() => workspaces.busy || messages.generating)

async function edit(workspace = null) {
  try {
    await Promise.all([settings.fetchProfiles(), settings.fetchModes()])
    editingId.value = workspace?.id ?? null
    form.value = { name: workspace?.name || '', path: workspace?.path || workspaces.active?.path || '~',
      profile: workspace?.profile || null, mode: workspace?.mode || settings.currentMode || 'Normal' }
    workspaces.error = ''
    dialog.value?.showModal()
  } catch (error) {
    workspaces.error = error.response?.data?.detail || 'Could not load workspace settings.'
  }
}
async function save() {
  if (await workspaces.save(editingId.value, form.value)) dialog.value?.close()
}
async function remove() {
  if (confirm('Delete this workspace? Its chats and folders will move to Default.') &&
      await workspaces.remove(editingId.value)) dialog.value?.close()
}
</script>

<template>
  <section class="workspace-controls">
    <div v-if="!manageOnly && !settings.settings['hide-workspaces']" class="workspace-select">
      <img v-if="workspaces.active?.picture" :src="`data:image/png;base64,${workspaces.active.picture}`" alt="" />
      <span v-else class="workspace-initial" aria-hidden="true">{{ workspaces.active?.name?.slice(0, 1) }}</span>
      <select aria-label="Workspace" :value="workspaces.activeId" :disabled="disabled" @change="workspaces.switchTo($event.target.value)">
        <option v-for="workspace in workspaces.workspaces" :key="workspace.id" :value="workspace.id">{{ workspace.name }}</option>
      </select>
      <button title="Edit workspace" :disabled="disabled" @click="edit(workspaces.active)">Edit</button>
    </div>
    <template v-if="manageOnly">
      <div v-for="workspace in workspaces.workspaces" :key="workspace.id" class="workspace-manage">
        <button :disabled="disabled" @click="workspaces.switchTo(workspace.id)">{{ workspace.name }}{{ workspace.id === workspaces.activeId ? ' (active)' : '' }}</button>
        <button :disabled="disabled" @click="edit(workspace)">Edit</button>
      </div>
    </template>
    <button v-if="manageOnly || !settings.settings['hide-workspaces']" class="new-workspace" :disabled="disabled" @click="edit()">New Workspace</button>
    <p v-if="workspaces.error" class="form-error" role="alert">{{ workspaces.error }}</p>
    <dialog ref="dialog" class="workspace-dialog" @cancel="workspaces.busy && $event.preventDefault()">
      <form @submit.prevent="save">
        <h3>{{ editingId ? 'Edit Workspace' : 'New Workspace' }}</h3>
        <label>Name<input v-model="form.name" required :disabled="disabled" /></label>
        <label>Main path<input v-model="form.path" required :disabled="disabled" /></label>
        <label>Profile<select v-model="form.profile" :disabled="disabled">
          <option :value="null">No linked profile</option>
          <option v-for="profile in settings.profiles" :key="profile.name" :value="profile.name">{{ profile.name }}</option>
        </select></label>
        <label>Mode<select v-model="form.mode" :disabled="disabled">
          <option v-for="mode in settings.modes" :key="mode.name" :value="mode.name">{{ mode.name }}</option>
        </select></label>
        <p v-if="workspaces.error" class="form-error" role="alert">{{ workspaces.error }}</p>
        <div class="workspace-actions">
          <button v-if="editingId && editingId !== 'default'" type="button" class="danger" :disabled="disabled" @click="remove">Delete</button>
          <button type="button" :disabled="workspaces.busy" @click="dialog.close()">Cancel</button>
          <button type="submit" :disabled="disabled || !form.name.trim()">Save</button>
        </div>
      </form>
    </dialog>
  </section>
</template>

<style scoped>
.workspace-controls { padding: 10px 12px; border-bottom: 1px solid var(--border); }
.workspace-select, .workspace-manage { display: flex; align-items: center; gap: 8px; min-width: 0; }
.workspace-select select { flex: 1; min-width: 0; width: 0; }
.workspace-select img, .workspace-initial { width: 28px; height: 28px; border-radius: 50%; object-fit: cover; flex-shrink: 0; }
.workspace-initial { display: grid; place-items: center; background: var(--accent-dim); color: var(--accent); }
.workspace-manage > :first-child { flex: 1; text-align: left; overflow-wrap: anywhere; }
button { padding: 7px 9px; border-radius: 6px; }
button:hover { background: var(--bg-hover); }
.new-workspace { font-size: 12px; margin-top: 4px; }
.form-error { color: var(--red); font-size: 13px; overflow-wrap: anywhere; }
.workspace-dialog { margin: auto; width: min(420px, calc(100vw - 32px)); max-height: calc(100dvh - 32px); overflow: auto; padding: 24px; border: 1px solid var(--border); border-radius: 8px; color: var(--text-primary); background: var(--bg-secondary); }
.workspace-dialog::backdrop { background: #0008; }
form, label { display: flex; flex-direction: column; gap: 8px; }
form { gap: 16px; }
input, select { max-width: 100%; padding: 8px; background: var(--bg-primary); color: var(--text-primary); border: 1px solid var(--border); border-radius: 6px; }
.workspace-actions { display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; }
.danger { color: var(--red); margin-right: auto; }
</style>
