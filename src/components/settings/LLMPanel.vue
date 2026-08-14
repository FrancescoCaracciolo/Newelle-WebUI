<script setup>
import { ref, onMounted, watch, computed } from 'vue'
import { useSettingsStore } from '../../stores/settings'
import { getSettingType } from '../../utils/settingsTypes'

const settings = useSettingsStore()

const selectedProvider = ref('')
const selectedModel = ref('')
const loadingModels = ref(false)
const providerSettings = ref({})

// LLM duplication
const showDuplicateDialog = ref(false)
const duplicable = ref([])
const duplicateForm = ref({ source: '', title: '', key: '', description: '' })
const duplicateValues = ref({})
const duplicating = ref(false)
const duplicateError = ref('')

const currentProvider = computed(() =>
  settings.llmProviders.find(p => p.key === selectedProvider.value)
)

onMounted(async () => {
  await Promise.all([
    settings.fetchLlmProviders(),
    settings.fetchLlmStatus(),
  ])
  selectedProvider.value = settings.llmStatus.provider
  selectedModel.value = settings.llmStatus.model
  await loadModelsAndSettings()
})

watch(selectedProvider, async (newVal, oldVal) => {
  if (oldVal && newVal !== oldVal) {
    await settings.setLlmProvider(newVal)
    selectedModel.value = settings.llmStatus.model
    await loadModelsAndSettings()
  }
})

async function loadModelsAndSettings() {
  if (!selectedProvider.value) return
  loadingModels.value = true
  try {
    await Promise.all([
      settings.fetchLlmModels(selectedProvider.value),
      settings.fetchLlmSettings(selectedProvider.value),
    ])
    // Build local settings values
    providerSettings.value = {}
    for (const s of settings.llmSettings) {
      providerSettings.value[s.key] = s.value
    }
  } finally {
    loadingModels.value = false
  }
}

async function changeModel(model) {
  selectedModel.value = model
  await settings.setLlmModel(model, selectedProvider.value)
}

async function updateSetting(key, value) {
  providerSettings.value[key] = value
  await settings.setLlmSettings(selectedProvider.value, { [key]: value })
}

function suggestDuplicateKey(source) {
  const existing = new Set(settings.llmProviders.map(p => p.key))
  if (!existing.has(`${source}_copy`)) return `${source}_copy`
  let i = 2
  while (existing.has(`${source}_copy_${i}`)) i++
  return `${source}_copy_${i}`
}

async function openDuplicateDialog() {
  duplicateError.value = ''
  duplicating.value = false
  try {
    const { getDuplicableLlms } = await import('../../api/settings')
    duplicable.value = await getDuplicableLlms()
  } catch (error) {
    duplicateError.value = 'Failed to load duplicable providers'
  }
  const source = duplicable.value.find(d => d.key === selectedProvider.value)?.key || duplicable.value[0]?.key || ''
  resetDuplicateForm(source)
  showDuplicateDialog.value = true
}

function resetDuplicateForm(source) {
  const descriptor = duplicable.value.find(d => d.key === source)
  duplicateForm.value = {
    source,
    title: descriptor ? `${descriptor.title} Copy` : '',
    key: suggestDuplicateKey(source),
    description: '',
  }
  duplicateValues.value = {}
  for (const s of descriptor?.settings || []) {
    duplicateValues.value[s.key] = s.value ?? s.default ?? ''
  }
}

function onDuplicateSourceChange() {
  resetDuplicateForm(duplicateForm.value.source)
}

async function confirmDuplicate() {
  duplicateError.value = ''
  duplicating.value = true
  try {
    await settings.duplicateLlm({
      source: duplicateForm.value.source,
      key: duplicateForm.value.key.trim(),
      title: duplicateForm.value.title.trim(),
      description: duplicateForm.value.description.trim(),
      values: duplicateValues.value,
    })
    showDuplicateDialog.value = false
    selectedProvider.value = duplicateForm.value.key.trim()
  } catch (error) {
    duplicateError.value = error?.response?.data?.detail || error?.message || 'Failed to duplicate provider'
  } finally {
    duplicating.value = false
  }
}

async function deleteDuplicated() {
  if (!currentProvider.value?.duplicated) return
  if (!confirm(`Delete "${currentProvider.value.title}"?`)) return
  try {
    await settings.deleteLlmProvider(currentProvider.value.key)
    selectedProvider.value = settings.llmStatus.provider
  } catch (error) {
    alert(error?.response?.data?.detail || 'Failed to delete provider')
  }
}
</script>

<template>
  <div class="panel">
    <h3>LLM</h3>
    <p class="panel-desc">Configure the language model provider and settings.</p>

    <!-- Provider Selection -->
    <div class="setting-group">
      <label class="setting-label">Provider</label>
      <div class="provider-row">
        <select v-model="selectedProvider" class="setting-select">
          <option v-for="p in settings.llmProviders" :key="p.key" :value="p.key">
            {{ p.title }}
          </option>
        </select>
        <button
          class="icon-btn"
          title="Duplicate LLM provider"
          @click="openDuplicateDialog"
        >+</button>
        <button
          v-if="currentProvider?.duplicated"
          class="icon-btn icon-btn-danger"
          title="Delete duplicated provider"
          @click="deleteDuplicated"
        >✕</button>
      </div>
      <span v-if="currentProvider?.description" class="setting-hint">{{ currentProvider.description }}</span>
    </div>

    <!-- Duplicate LLM Dialog -->
    <div v-if="showDuplicateDialog" class="modal-overlay" @click.self="showDuplicateDialog = false">
      <div class="modal">
        <h4 class="modal-title">Duplicate LLM</h4>
        <p v-if="!duplicable.length" class="modal-hint">No duplicable providers available.</p>
        <template v-else>
          <div class="setting-group">
            <label class="setting-label">Source</label>
            <select v-model="duplicateForm.source" class="setting-select" @change="onDuplicateSourceChange">
              <option v-for="d in duplicable" :key="d.key" :value="d.key">{{ d.title }}</option>
            </select>
          </div>
          <div class="setting-group">
            <label class="setting-label">Name</label>
            <input v-model="duplicateForm.title" type="text" class="setting-input wide" />
          </div>
          <div class="setting-group">
            <label class="setting-label">Key</label>
            <input v-model="duplicateForm.key" type="text" class="setting-input wide" />
            <span class="setting-hint">Letters, numbers, '.', '_' and '-' only.</span>
          </div>
          <div class="setting-group">
            <label class="setting-label">Description</label>
            <input v-model="duplicateForm.description" type="text" class="setting-input wide" />
          </div>
          <div
            v-for="s in duplicable.find(d => d.key === duplicateForm.source)?.settings || []"
            :key="s.key"
            class="setting-group"
          >
            <label class="setting-label">{{ s.title }}</label>
            <select
              v-if="getSettingType(s) === 'combo' && s.values"
              v-model="duplicateValues[s.key]"
              class="setting-select"
            >
              <option v-for="v in s.values" :key="v[1]" :value="v[1]">{{ v[0] }}</option>
            </select>
            <input
              v-else-if="getSettingType(s) === 'toggle'"
              v-model="duplicateValues[s.key]"
              type="checkbox"
              class="setting-checkbox"
            />
            <input
              v-else-if="getSettingType(s) === 'spin' || getSettingType(s) === 'range'"
              v-model.number="duplicateValues[s.key]"
              type="number"
              class="setting-input"
              :min="s.min"
              :max="s.max"
              :step="s.step || 1"
            />
            <textarea
              v-else-if="getSettingType(s) === 'multiline'"
              v-model="duplicateValues[s.key]"
              class="setting-textarea wide"
              rows="3"
            ></textarea>
            <input
              v-else
              v-model="duplicateValues[s.key]"
              :type="s.password ? 'password' : 'text'"
              class="setting-input wide"
            />
            <span v-if="s.description" class="setting-hint">{{ s.description }}</span>
          </div>
        </template>
        <p v-if="duplicateError" class="modal-error">{{ duplicateError }}</p>
        <div class="modal-actions">
          <button class="btn" :disabled="duplicating" @click="showDuplicateDialog = false">Cancel</button>
          <button
            class="btn btn-primary"
            :disabled="duplicating || !duplicable.length || !duplicateForm.title.trim() || !duplicateForm.key.trim()"
            @click="confirmDuplicate"
          >{{ duplicating ? 'Duplicating...' : 'Duplicate' }}</button>
        </div>
      </div>
    </div>

    <!-- Model Selection -->
    <div class="setting-group">
      <label class="setting-label">Model</label>
      <div class="model-row">
        <select
          v-model="selectedModel"
          class="setting-select"
          :disabled="loadingModels"
          @change="changeModel(selectedModel)"
        >
          <option v-if="loadingModels" disabled value="">Loading...</option>
          <option v-for="m in settings.llmModels" :key="m.id" :value="m.id">
            {{ m.name }}
          </option>
        </select>
      </div>
    </div>

    <!-- Provider-specific settings -->
    <div v-if="settings.llmSettings.length" class="provider-settings">
      <h4 class="settings-section-title">Provider Settings</h4>
      <div class="settings-list">
        <div v-for="s in settings.llmSettings" :key="s.key" class="setting-item">
          <div class="setting-info">
            <span class="setting-name">{{ s.title }}</span>
            <span v-if="s.description" class="setting-desc">{{ s.description }}</span>
          </div>
          <div class="setting-control">
            <!-- Toggle -->
            <button
              v-if="getSettingType(s) === 'toggle'"
              class="toggle-btn"
              :class="{ on: !!providerSettings[s.key] }"
              @click="updateSetting(s.key, !providerSettings[s.key])"
            >
              <span class="toggle-track">
                <span class="toggle-thumb"></span>
              </span>
            </button>
            <!-- Entry / Password -->
            <input
              v-else-if="getSettingType(s) === 'entry'"
              :type="s.password ? 'password' : 'text'"
              :value="providerSettings[s.key] ?? s.default ?? ''"
              class="setting-input"
              @change="updateSetting(s.key, $event.target.value)"
            />
            <!-- Multiline -->
            <textarea
              v-else-if="getSettingType(s) === 'multiline'"
              :value="providerSettings[s.key] ?? s.default ?? ''"
              class="setting-textarea"
              rows="3"
              @change="updateSetting(s.key, $event.target.value)"
            ></textarea>
            <!-- Combo / Select -->
            <select
              v-else-if="getSettingType(s) === 'combo' && s.values"
              :value="providerSettings[s.key] ?? s.default"
              class="setting-select"
              @change="updateSetting(s.key, $event.target.value)"
            >
              <option v-for="v in s.values" :key="v[1]" :value="v[1]">{{ v[0] }}</option>
            </select>
            <!-- Spin (number) -->
            <input
              v-else-if="getSettingType(s) === 'spin'"
              type="number"
              :value="providerSettings[s.key] ?? s.default ?? 0"
              :min="s.min"
              :max="s.max"
              :step="s.step || 1"
              class="setting-input setting-number"
              @change="updateSetting(s.key, Number($event.target.value))"
            />
            <!-- Range / Scale -->
            <div v-else-if="getSettingType(s) === 'range'" class="range-control">
              <input
                type="range"
                :value="providerSettings[s.key] ?? s.default ?? 0"
                :min="s.min"
                :max="s.max"
                :step="1 / Math.pow(10, s['round-digits'] || 0)"
                class="setting-range"
                @input="updateSetting(s.key, Number($event.target.value))"
              />
              <span class="range-value">{{ providerSettings[s.key] ?? s.default ?? 0 }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.setting-group {
  margin-bottom: 16px;
}

.setting-label {
  display: block;
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 4px;
  color: var(--text-secondary);
}

.setting-select {
  width: 100%;
  padding: 8px 12px;
  background: var(--bg-tertiary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--text-primary);
  font-size: 13px;
  outline: none;
  appearance: none;
  cursor: pointer;
  background-image: url("data:image/svg+xml,%3Csvg width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 10px center;
  padding-right: 30px;
}

.setting-select:focus {
  border-color: var(--accent);
}

.setting-select:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.setting-hint {
  display: block;
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 4px;
}

.model-row {
  display: flex;
  gap: 8px;
}

.provider-row {
  display: flex;
  gap: 8px;
  align-items: center;
}

.provider-row .setting-select {
  flex: 1;
}

.icon-btn {
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-tertiary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--text-primary);
  font-size: 16px;
  cursor: pointer;
}

.icon-btn:hover {
  border-color: var(--accent);
}

.icon-btn-danger:hover {
  border-color: #e05b5b;
  color: #e05b5b;
}

.setting-input.wide,
.setting-textarea.wide {
  width: 100%;
}

.setting-checkbox {
  accent-color: var(--accent);
}

.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.modal {
  width: 420px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 64px);
  overflow-y: auto;
  background: var(--bg-secondary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 18px;
}

.modal-title {
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 12px;
}

.modal-hint {
  font-size: 13px;
  color: var(--text-muted);
}

.modal-error {
  font-size: 13px;
  color: #e05b5b;
  margin: 8px 0 0;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 16px;
}

.btn {
  padding: 7px 14px;
  font-size: 13px;
  background: var(--bg-tertiary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--text-primary);
  cursor: pointer;
}

.btn-primary {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.provider-settings {
  margin-top: 20px;
  border-top: 1px solid var(--border);
  padding-top: 16px;
}

.settings-section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-secondary);
  margin-bottom: 12px;
}

.settings-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.setting-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  background: var(--bg-secondary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.setting-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.setting-name {
  font-size: 13px;
  font-weight: 500;
}

.setting-desc {
  font-size: 12px;
  color: var(--text-muted);
}

.setting-control {
  flex-shrink: 0;
  display: flex;
  align-items: center;
}

.setting-input {
  width: 220px;
  padding: 6px 10px;
  font-size: 13px;
}

.setting-number {
  width: 100px;
}

.setting-textarea {
  width: 220px;
  padding: 6px 10px;
  font-size: 13px;
  resize: vertical;
  min-height: 60px;
}

.setting-range {
  width: 140px;
  accent-color: var(--accent);
}

.range-control {
  display: flex;
  align-items: center;
  gap: 8px;
}

.range-value {
  font-size: 12px;
  color: var(--text-secondary);
  min-width: 40px;
  text-align: right;
}

@media (max-width: 768px) {
  .setting-item {
    flex-direction: column;
  }
  .setting-input,
  .setting-textarea {
    width: 100%;
  }
}
</style>
