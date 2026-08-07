<script setup>
import { ref, onMounted, computed } from 'vue'
import { useExtensionsStore } from '../../stores/extensions'
import { getSettingType } from '../../utils/settingsTypes'

const extensions = useExtensionsStore()

const expanded = ref({})
const providerSettings = ref({})
const busy = ref(false)
const message = ref('')
const fileInput = ref(null)

const currentProvider = computed(() => null)

onMounted(async () => {
  await extensions.fetchExtensions()
})

function toggleExpand(ext) {
  const open = !expanded.value[ext.id]
  expanded.value = { ...expanded.value, [ext.id]: open }
  if (open && ext.has_settings && !extensions.settingsByExtension[ext.id]) {
    loadSettings(ext.id)
  }
}

async function loadSettings(id) {
  await extensions.fetchSettings(id)
  const list = extensions.settingsByExtension[id] || []
  const values = {}
  for (const s of list) values[s.key] = s.value
  providerSettings.value = { ...providerSettings.value, [id]: values }
}

async function updateSetting(extId, key, value) {
  if (!providerSettings.value[extId]) providerSettings.value[extId] = {}
  providerSettings.value[extId][key] = value
  await extensions.updateSetting(extId, key, value)
}

async function toggle(ext) {
  await extensions.setEnabled(ext.id, !ext.enabled)
}

async function remove(ext) {
  if (!confirm(`Remove extension "${ext.name}"?`)) return
  busy.value = true
  try {
    await extensions.deleteExtension(ext.id)
    message.value = 'Extension removed'
  } catch (e) {
    message.value = e.response?.data?.detail || 'Failed to remove extension'
  } finally {
    busy.value = false
  }
}

function pickFile() {
  fileInput.value?.click()
}

async function onFileChanged(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  busy.value = true
  message.value = ''
  try {
    await extensions.addExtension(file)
    message.value = 'Extension added'
  } catch (e) {
    message.value = e.response?.data?.detail || 'Failed to add extension'
  } finally {
    busy.value = false
  }
}

function settingsFor(id) {
  return extensions.settingsByExtension[id] || []
}
</script>

<template>
  <div class="panel">
    <h3>Extensions</h3>
    <p class="panel-desc">Install, enable and configure extensions.</p>

    <div class="actions-row">
      <button class="install-btn" :disabled="busy" @click="pickFile">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="17 8 12 3 7 8"/>
          <line x1="12" y1="3" x2="12" y2="15"/>
        </svg>
        Install from file (.py)
      </button>
      <input ref="fileInput" type="file" accept=".py" class="hidden-input" @change="onFileChanged" />
      <span v-if="message" class="action-message">{{ message }}</span>
    </div>

    <div v-if="!extensions.extensions.length" class="empty">No extensions installed</div>

    <div class="ext-list">
      <div v-for="ext in extensions.extensions" :key="ext.id" class="ext-card">
        <div class="ext-header" @click="ext.has_settings && toggleExpand(ext)">
          <div class="ext-info">
            <div class="ext-name-row">
              <span class="ext-name">{{ ext.name }}</span>
              <span v-if="!ext.installed" class="ext-badge warn" title="Dependencies not installed">not installed</span>
            </div>
            <span v-if="ext.description" class="ext-desc">{{ ext.description }}</span>
          </div>
          <div class="ext-controls" @click.stop>
            <button class="icon-btn danger" title="Remove" :disabled="busy" @click="remove(ext)">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                <path d="M10 11v6M14 11v6"/>
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
              </svg>
            </button>
            <button
              class="toggle-btn"
              :class="{ on: ext.enabled }"
              @click="toggle(ext)"
            >
              <span class="toggle-track">
                <span class="toggle-thumb"></span>
              </span>
            </button>
          </div>
        </div>

        <div v-if="expanded[ext.id] && ext.has_settings" class="ext-settings">
          <div v-if="!settingsFor(ext.id).length" class="setting-hint">No configurable settings.</div>
          <div v-else class="settings-list">
            <div v-for="s in settingsFor(ext.id)" :key="s.key" class="setting-item">
              <div class="setting-info">
                <span class="setting-name">{{ s.title }}</span>
                <span v-if="s.description" class="setting-desc">{{ s.description }}</span>
              </div>
              <div class="setting-control">
                <button
                  v-if="getSettingType(s) === 'toggle'"
                  class="toggle-btn"
                  :class="{ on: !!providerSettings[ext.id]?.[s.key] }"
                  @click="updateSetting(ext.id, s.key, !providerSettings[ext.id]?.[s.key])"
                >
                  <span class="toggle-track">
                    <span class="toggle-thumb"></span>
                  </span>
                </button>
                <input
                  v-else-if="getSettingType(s) === 'entry'"
                  :type="s.password ? 'password' : 'text'"
                  :value="providerSettings[ext.id]?.[s.key] ?? s.default ?? ''"
                  class="setting-input"
                  @change="updateSetting(ext.id, s.key, $event.target.value)"
                />
                <textarea
                  v-else-if="getSettingType(s) === 'multiline'"
                  :value="providerSettings[ext.id]?.[s.key] ?? s.default ?? ''"
                  class="setting-textarea"
                  rows="3"
                  @change="updateSetting(ext.id, s.key, $event.target.value)"
                ></textarea>
                <select
                  v-else-if="getSettingType(s) === 'combo' && s.values"
                  :value="providerSettings[ext.id]?.[s.key] ?? s.default"
                  class="setting-select"
                  @change="updateSetting(ext.id, s.key, $event.target.value)"
                >
                  <option v-for="v in s.values" :key="v[0]" :value="v[0]">{{ v[1] }}</option>
                </select>
                <input
                  v-else-if="getSettingType(s) === 'spin'"
                  type="number"
                  :value="providerSettings[ext.id]?.[s.key] ?? s.default ?? 0"
                  :min="s.min"
                  :max="s.max"
                  :step="s.step || 1"
                  class="setting-input setting-number"
                  @change="updateSetting(ext.id, s.key, Number($event.target.value))"
                />
                <div v-else-if="getSettingType(s) === 'range'" class="range-control">
                  <input
                    type="range"
                    :value="providerSettings[ext.id]?.[s.key] ?? s.default ?? 0"
                    :min="s.min"
                    :max="s.max"
                    :step="1 / Math.pow(10, s['round-digits'] || 0)"
                    class="setting-range"
                    @input="updateSetting(ext.id, s.key, Number($event.target.value))"
                  />
                  <span class="range-value">{{ providerSettings[ext.id]?.[s.key] ?? s.default ?? 0 }}</span>
                </div>
                <span v-else class="setting-hint">Unsupported setting type</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.actions-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.install-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: var(--radius);
  font-size: 13px;
  font-weight: 500;
  color: var(--accent);
  border: 1px solid var(--accent);
  transition: all 0.15s;
}

.install-btn:hover:not(:disabled) {
  background: var(--accent-dim);
}

.install-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.hidden-input {
  display: none;
}

.action-message {
  font-size: 12px;
  color: var(--text-muted);
}

.ext-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ext-card {
  background: var(--bg-secondary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
}

.ext-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  cursor: default;
}

.ext-header:has(.ext-controls) {
  cursor: default;
}

.ext-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ext-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ext-name {
  font-size: 13px;
  font-weight: 500;
}

.ext-badge {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 999px;
  font-weight: 500;
}

.ext-badge.warn {
  background: var(--red-dim);
  color: var(--red);
}

.ext-desc {
  font-size: 12px;
  color: var(--text-muted);
}

.ext-controls {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.icon-btn {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-sm);
  color: var(--text-muted);
  transition: all 0.15s;
}

.icon-btn:hover:not(:disabled) {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.icon-btn.danger:hover:not(:disabled) {
  background: var(--red-dim);
  color: var(--red);
}

.icon-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.ext-settings {
  border-top: 1px solid var(--border);
  padding: 12px 14px;
  background: var(--bg-tertiary);
}

/* shared setting-row styles (same scale as TtsPanel/LLMPanel) */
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
  background: var(--bg-tertiary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--text-primary);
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
  background: var(--bg-tertiary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--text-primary);
}

.setting-select {
  width: 220px;
  padding: 6px 10px;
  font-size: 13px;
  background: var(--bg-tertiary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  color: var(--text-primary);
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

.setting-hint {
  font-size: 12px;
  color: var(--text-muted);
}

/* shared toggle (same scale as TtsPanel/ToolsPanel) */
.toggle-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2px;
  width: 38px;
  height: 22px;
}

.toggle-track {
  width: 34px;
  height: 18px;
  background: var(--bg-hover);
  border-radius: 999px;
  position: relative;
  transition: background 0.15s;
}

.toggle-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 14px;
  height: 14px;
  background: var(--text-secondary);
  border-radius: 50%;
  transition: transform 0.15s, background 0.15s;
}

.toggle-btn.on .toggle-track {
  background: var(--accent);
}

.toggle-btn.on .toggle-thumb {
  transform: translateX(16px);
  background: #fff;
}

@media (max-width: 768px) {
  .setting-item {
    flex-direction: column;
  }
  .setting-input,
  .setting-textarea,
  .setting-select {
    width: 100%;
  }
}
</style>
