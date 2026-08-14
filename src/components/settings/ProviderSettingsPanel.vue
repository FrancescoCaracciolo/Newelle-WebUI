<script setup>
import { computed, onMounted, ref } from 'vue'
import { useSettingsStore } from '../../stores/settings'
import ExtraSettingsList from './ExtraSettingsList.vue'

const props = defineProps({
  category: { type: String, required: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  enableLabel: { type: String, default: 'Enabled' },
})

const settingsStore = useSettingsStore()
const config = ref(null)
const values = ref({})
const loading = ref(true)
const busy = ref(false)
const error = ref('')
const newFolder = ref('')

const selectedProvider = computed(() =>
  config.value?.providers.find(provider => provider.key === config.value.provider)
)

const displaySettings = computed(() => {
  const hasModelPicker = config.value?.models?.length > 0
  return (config.value?.settings || []).filter(
    setting => !(hasModelPicker && setting.key === 'model')
  )
})

const selectedModel = computed(() => values.value.model || '')

onMounted(load)

function applyConfig(result) {
  config.value = result
  values.value = Object.fromEntries(
    (result.settings || []).map(setting => [setting.key, setting.value])
  )
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    applyConfig(await settingsStore.fetchProviderSettings(props.category))
  } catch (e) {
    error.value = apiError(e, `Failed to load ${props.title.toLowerCase()} settings.`)
  } finally {
    loading.value = false
  }
}

async function update(data) {
  busy.value = true
  error.value = ''
  try {
    applyConfig(await settingsStore.setProviderSettings(props.category, data))
  } catch (e) {
    error.value = apiError(e, 'Failed to save the setting.')
  } finally {
    busy.value = false
  }
}

async function selectProvider(provider) {
  await update({ provider })
}

async function updateSetting(key, value) {
  values.value[key] = value
  await update({ provider: config.value.provider, settings: { [key]: value } })
}

async function runAction(key, action) {
  busy.value = true
  error.value = ''
  try {
    applyConfig(
      await settingsStore.runProviderSettingAction(
        props.category,
        config.value.provider,
        key,
        action
      )
    )
  } catch (e) {
    error.value = apiError(e, 'Failed to run the provider action.')
  } finally {
    busy.value = false
  }
}

async function updateDetails(details) {
  await update({ provider: config.value.provider, details })
}

async function addFolder() {
  const folder = newFolder.value.trim()
  if (!folder) return
  const folders = [...(config.value.details.custom_document_folders || [])]
  if (!folders.includes(folder)) folders.push(folder)
  newFolder.value = ''
  await updateDetails({ custom_document_folders: folders })
}

async function removeFolder(folder) {
  await updateDetails({
    custom_document_folders: config.value.details.custom_document_folders.filter(
      item => item !== folder
    ),
  })
}

function apiError(e, fallback) {
  return e.response?.data?.detail || fallback
}
</script>

<template>
  <div class="panel provider-panel">
    <h3>{{ title }}</h3>
    <p class="panel-desc">{{ description }}</p>

    <div v-if="loading" class="empty">Loading settings…</div>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>

    <template v-if="config">
      <div v-if="config.enabled !== null" class="primary-toggle setting-card">
        <div>
          <strong>{{ enableLabel }}</strong>
          <span>Enable or disable this capability for the active profile.</span>
        </div>
        <button
          type="button"
          class="toggle-btn"
          :class="{ on: config.enabled }"
          :disabled="busy"
          @click="update({ provider: config.provider, enabled: !config.enabled })"
        >
          <span class="toggle-track"><span class="toggle-thumb"></span></span>
        </button>
      </div>

      <div class="setting-group">
        <label for="provider-select" class="setting-label">Provider</label>
        <select
          id="provider-select"
          :value="config.provider"
          class="setting-select"
          :disabled="busy"
          @change="selectProvider($event.target.value)"
        >
          <option v-for="provider in config.providers" :key="provider.key" :value="provider.key">
            {{ provider.title }}
          </option>
        </select>
        <span v-if="selectedProvider?.description" class="setting-hint">
          {{ selectedProvider.description }}
        </span>
      </div>

      <div v-if="config.models?.length" class="setting-group">
        <label for="secondary-model" class="setting-label">Model</label>
        <select
          id="secondary-model"
          :value="selectedModel"
          class="setting-select"
          :disabled="busy"
          @change="updateSetting('model', $event.target.value)"
        >
          <option v-for="model in config.models" :key="model.id" :value="model.id">
            {{ model.name }}
          </option>
        </select>
      </div>

      <div v-if="category === 'secondary-llm'" class="setting-card primary-toggle">
        <div>
          <strong>Use for vision</strong>
          <span>Route chats containing images or video through the secondary model.</span>
        </div>
        <button
          type="button"
          class="toggle-btn"
          :class="{ on: config.details.use_for_vision }"
          :disabled="busy"
          @click="updateDetails({ use_for_vision: !config.details.use_for_vision })"
        >
          <span class="toggle-track"><span class="toggle-thumb"></span></span>
        </button>
      </div>

      <section v-if="category === 'rag'" class="special-section">
        <h4>Document sources</h4>
        <div class="setting-card primary-toggle">
          <div>
            <strong>Read unsupported chat documents</strong>
            <span>Use RAG when the selected LLM cannot read an attached document directly.</span>
          </div>
          <button
            type="button"
            class="toggle-btn"
            :class="{ on: config.details.use_for_unsupported }"
            :disabled="busy"
            @click="updateDetails({ use_for_unsupported: !config.details.use_for_unsupported })"
          >
            <span class="toggle-track"><span class="toggle-thumb"></span></span>
          </button>
        </div>
        <div class="setting-card">
          <div>
            <strong>Maximum context tokens</strong>
            <span>Use the full document below this limit; otherwise retrieve relevant chunks.</span>
          </div>
          <input
            type="number"
            :value="config.details.documents_context_limit"
            min="0"
            max="50000"
            step="100"
            :disabled="busy"
            class="number-input"
            @change="updateDetails({ documents_context_limit: Number($event.target.value) })"
          />
        </div>
        <div class="document-path">
          <span>Default document folder</span>
          <code>{{ config.details.documents_path }}</code>
        </div>
        <div class="folder-editor">
          <label class="setting-label" for="custom-document-folder">Additional folders</label>
          <div class="folder-add-row">
            <input
              id="custom-document-folder"
              v-model="newFolder"
              placeholder="/absolute/path/to/documents"
              :disabled="busy"
              @keydown.enter.prevent="addFolder"
            />
            <button type="button" class="create-btn" :disabled="busy || !newFolder.trim()" @click="addFolder">Add</button>
          </div>
          <div v-if="!config.details.custom_document_folders?.length" class="empty compact-empty">
            No additional folders
          </div>
          <div v-for="folder in config.details.custom_document_folders" :key="folder" class="folder-row">
            <code>{{ folder }}</code>
            <button type="button" class="action-btn danger" :disabled="busy" @click="removeFolder(folder)">Remove</button>
          </div>
        </div>
      </section>

      <section v-if="displaySettings.length" class="provider-settings">
        <h4>Provider settings</h4>
        <ExtraSettingsList
          :settings="displaySettings"
          :values="values"
          :disabled="busy"
          @update="updateSetting"
          @action="runAction"
        />
      </section>
    </template>
  </div>
</template>

<style scoped>
.provider-panel {
  max-width: 980px;
}

.setting-group {
  margin-bottom: 16px;
}

.setting-label {
  display: block;
  margin-bottom: 5px;
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 500;
}

.setting-select {
  width: 100%;
  padding: 8px 30px 8px 12px;
  color: var(--text-primary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  outline: none;
  background: var(--bg-tertiary);
}

.setting-hint {
  display: block;
  margin-top: 5px;
  color: var(--text-muted);
  font-size: 11px;
}

.setting-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 11px 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg-secondary);
}

.primary-toggle {
  margin-bottom: 16px;
}

.setting-card > div {
  display: flex;
  flex-direction: column;
}

.setting-card strong,
.document-path > span {
  font-size: 13px;
  font-weight: 500;
}

.setting-card span {
  color: var(--text-muted);
  font-size: 11px;
}

.provider-settings,
.special-section {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--border);
}

.provider-settings h4,
.special-section h4 {
  margin-bottom: 10px;
  color: var(--text-secondary);
  font-size: 13px;
}

.special-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.number-input {
  width: 120px;
}

.document-path {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 14px;
}

.document-path code,
.folder-row code {
  color: var(--text-secondary);
  font-size: 11px;
  overflow-wrap: anywhere;
}

.folder-add-row,
.folder-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.folder-add-row input {
  flex: 1;
}

.folder-row {
  justify-content: space-between;
  margin-top: 6px;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg-secondary);
}

.compact-empty {
  padding: 14px;
}

.form-error {
  margin-bottom: 12px;
  padding: 8px 10px;
  color: var(--red);
  border: 1px solid var(--red);
  border-radius: var(--radius);
  background: var(--red-dim);
  font-size: 12px;
}

@media (max-width: 650px) {
  .setting-card,
  .folder-add-row {
    align-items: stretch;
    flex-direction: column;
  }

  .number-input {
    width: 100%;
  }
}
</style>
