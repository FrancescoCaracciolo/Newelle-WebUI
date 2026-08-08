<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { useSettingsStore } from '../../stores/settings'

const settings = useSettingsStore()
const editing = ref(false)
const originalName = ref(null)
const draft = ref(null)
const savedSnapshot = ref('')
const activeSection = ref('general')
const busy = ref(false)
const loadingEditor = ref(false)
const loadingOptions = ref(true)
const error = ref('')

const sections = [
  { key: 'general', label: 'General' },
  { key: 'prompts', label: 'Prompts' },
  { key: 'tools', label: 'Tools' },
  { key: 'skills', label: 'Skills' },
]

const states = [
  { value: 'no_change', label: 'No change', short: 'Inherit' },
  { value: 'enable', label: 'Enable', short: 'Enable' },
  { value: 'remove', label: 'Disable', short: 'Disable' },
]

const isBuiltin = computed(() => {
  if (!originalName.value) return false
  return settings.modes.find(mode => mode.name === originalName.value)?.builtin === true
})

const isDirty = computed(() => {
  if (!editing.value || !draft.value) return false
  return JSON.stringify(draft.value) !== savedSnapshot.value
})

const nameError = computed(() => {
  const name = draft.value?.name?.trim() || ''
  if (!name) return 'Enter a mode name.'
  if (isBuiltin.value && name !== originalName.value) {
    return 'Built-in modes cannot be renamed.'
  }
  if (settings.modes.some(mode => mode.name === name && mode.name !== originalName.value)) {
    return `A mode named “${name}” already exists.`
  }
  return ''
})

const canSave = computed(() => isDirty.value && !nameError.value && !busy.value)

onMounted(async () => {
  window.addEventListener('beforeunload', beforeUnload)
  try {
    await Promise.all([
      settings.fetchModes(),
      settings.fetchCurrentMode(),
      settings.fetchModeEditorOptions(),
    ])
  } catch (e) {
    error.value = apiError(e, 'Failed to load mode editor options.')
  } finally {
    loadingOptions.value = false
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', beforeUnload)
})

onBeforeRouteLeave(() => confirmDiscard())

function beforeUnload(event) {
  if (!isDirty.value) return
  event.preventDefault()
  event.returnValue = ''
}

function confirmDiscard() {
  return !isDirty.value || confirm('Discard your unsaved mode changes?')
}

defineExpose({ confirmDiscard })

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function editorDraft(mode = null) {
  return {
    name: mode?.name || '',
    description: mode?.description || '',
    icon: mode?.icon || 'applications-system-symbolic',
    tools: clone(mode?.tools || {}),
    skills: clone(mode?.skills || {}),
    prompts: clone(mode?.prompts || {}),
  }
}

function beginDraft(value, name = null) {
  originalName.value = name
  draft.value = editorDraft(value)
  savedSnapshot.value = JSON.stringify(draft.value)
  activeSection.value = 'general'
  error.value = ''
  editing.value = true
}

function createMode() {
  if (!confirmDiscard()) return
  beginDraft()
}

async function editMode(mode) {
  if (!confirmDiscard()) return
  loadingEditor.value = true
  error.value = ''
  try {
    const fullMode = await settings.fetchMode(mode.name)
    beginDraft(fullMode, mode.name)
  } catch (e) {
    error.value = apiError(e, 'Failed to load the mode.')
  } finally {
    loadingEditor.value = false
  }
}

function cancelEdit() {
  if (!confirmDiscard()) return
  closeEditor()
}

function closeEditor() {
  editing.value = false
  originalName.value = null
  draft.value = null
  savedSnapshot.value = ''
  error.value = ''
}

function stateFor(target, key) {
  return draft.value?.[target]?.[key] || 'no_change'
}

function setState(target, key, state) {
  draft.value[target][key] = state
}

function promptConfig(key) {
  if (!draft.value.prompts[key]) draft.value.prompts[key] = { state: 'no_change' }
  return draft.value.prompts[key]
}

function setPromptState(key, state) {
  promptConfig(key).state = state
}

function promptText(prompt) {
  const config = draft.value.prompts[prompt.key]
  return config && Object.hasOwn(config, 'override')
    ? config.override
    : prompt.profile_text
}

function setPromptText(prompt, text) {
  const config = promptConfig(prompt.key)
  if (text === prompt.profile_text) delete config.override
  else config.override = text
}

function resetPrompt(prompt) {
  const config = promptConfig(prompt.key)
  delete config.override
}

function groupState(group) {
  if (!group.tools.length) return 'no_change'
  const values = new Set(group.tools.map(tool => stateFor('tools', tool.name)))
  return values.size === 1 ? [...values][0] : 'mixed'
}

function setGroupState(group, state) {
  for (const tool of group.tools) setState('tools', tool.name, state)
}

function cleanStateMap(values) {
  return Object.fromEntries(
    Object.entries(values).filter(([, state]) => state === 'enable' || state === 'remove')
  )
}

function cleanPrompts(values) {
  const result = {}
  for (const [key, config] of Object.entries(values)) {
    const state = states.some(item => item.value === config.state)
      ? config.state
      : 'no_change'
    const cleaned = { state }
    if (Object.hasOwn(config, 'override')) cleaned.override = config.override
    if (state !== 'no_change' || Object.hasOwn(cleaned, 'override')) result[key] = cleaned
  }
  return result
}

function payload() {
  return {
    name: draft.value.name.trim(),
    description: draft.value.description,
    icon: draft.value.icon.trim() || 'applications-system-symbolic',
    tools: cleanStateMap(draft.value.tools),
    skills: cleanStateMap(draft.value.skills),
    prompts: cleanPrompts(draft.value.prompts),
  }
}

async function saveMode() {
  if (!canSave.value) return
  busy.value = true
  error.value = ''
  try {
    if (originalName.value) await settings.updateMode(originalName.value, payload())
    else await settings.createMode(payload())
    closeEditor()
  } catch (e) {
    error.value = apiError(e, 'Failed to save the mode.')
  } finally {
    busy.value = false
  }
}

async function deleteMode() {
  if (!originalName.value || isBuiltin.value) return
  if (!confirm(`Delete mode “${originalName.value}”?`)) return
  busy.value = true
  error.value = ''
  try {
    await settings.deleteMode(originalName.value)
    closeEditor()
  } catch (e) {
    error.value = apiError(e, 'Failed to delete the mode.')
  } finally {
    busy.value = false
  }
}

async function switchMode(name) {
  error.value = ''
  try {
    await settings.setActiveMode(name)
  } catch (e) {
    error.value = apiError(e, 'Failed to switch modes.')
  }
}

function apiError(e, fallback) {
  const detail = e.response?.data?.detail
  if (Array.isArray(detail)) return detail.map(item => item.msg).join(' ')
  return detail || fallback
}
</script>

<template>
  <div class="panel modes-panel">
    <div class="panel-heading">
      <div>
        <h3>Modes</h3>
        <p class="panel-desc">
          Overlay the active profile with prompt, tool, and skill behavior.
        </p>
      </div>
      <button class="create-btn" :disabled="busy || loadingEditor || loadingOptions" @click="createMode">
        {{ loadingOptions ? 'Loading…' : 'Create mode' }}
      </button>
    </div>

    <p v-if="error && !editing" class="form-error" role="alert">{{ error }}</p>

    <div class="mode-layout" :class="{ 'has-editor': editing }">
      <div class="mode-list" aria-label="Available modes">
        <div
          v-for="mode in settings.modes"
          :key="mode.name"
          class="mode-card"
          :class="{ active: mode.current, selected: originalName === mode.name }"
        >
          <div class="mode-icon" :title="mode.icon" aria-hidden="true">◇</div>
          <div class="item-info">
            <div class="mode-name-row">
              <span class="item-name">{{ mode.name }}</span>
              <span v-if="mode.current" class="badge">Active</span>
              <span v-if="mode.builtin" class="builtin-badge">Built-in</span>
            </div>
            <span v-if="mode.description" class="item-desc">{{ mode.description }}</span>
            <code v-if="mode.icon" class="icon-name">{{ mode.icon }}</code>
          </div>
          <div class="item-actions">
            <button
              v-if="!mode.current"
              class="action-btn"
              :disabled="busy"
              @click="switchMode(mode.name)"
            >
              Switch
            </button>
            <button class="action-btn" :disabled="busy || loadingEditor" @click="editMode(mode)">
              Edit
            </button>
          </div>
        </div>
      </div>

      <form v-if="editing && draft" class="mode-editor" @submit.prevent="saveMode">
        <div class="editor-header">
          <div>
            <h4>{{ originalName ? `Edit ${originalName}` : 'Create mode' }}</h4>
            <span v-if="isDirty" class="unsaved-label">Unsaved changes</span>
          </div>
          <button type="button" class="close-btn" aria-label="Close editor" @click="cancelEdit">×</button>
        </div>

        <nav class="editor-tabs" aria-label="Mode editor sections">
          <button
            v-for="section in sections"
            :key="section.key"
            type="button"
            :class="{ active: activeSection === section.key }"
            @click="activeSection = section.key"
          >
            {{ section.label }}
          </button>
        </nav>

        <div class="editor-content">
          <section v-show="activeSection === 'general'" class="editor-section">
            <div class="field">
              <label for="mode-name">Name</label>
              <input id="mode-name" v-model="draft.name" :disabled="isBuiltin" autocomplete="off" />
              <span v-if="nameError" class="field-error">{{ nameError }}</span>
              <span v-else-if="isBuiltin" class="field-help">Built-in mode names are fixed.</span>
            </div>
            <div class="field">
              <label for="mode-description">Description</label>
              <input id="mode-description" v-model="draft.description" autocomplete="off" />
            </div>
            <div class="field">
              <label for="mode-icon">Symbolic icon</label>
              <input id="mode-icon" v-model="draft.icon" list="mode-icons" autocomplete="off" />
              <datalist id="mode-icons">
                <option v-for="icon in settings.modeEditorOptions.icons" :key="icon" :value="icon" />
              </datalist>
              <span class="field-help">Choose a supported symbolic icon or keep an unavailable saved name.</span>
            </div>
          </section>

          <section v-show="activeSection === 'prompts'" class="editor-section">
            <p class="section-help">Force each prompt on or off, and optionally replace its profile text.</p>
            <div v-if="loadingOptions" class="empty">Loading prompts…</div>
            <div v-else-if="!settings.modeEditorOptions.prompts.length" class="empty">No prompts available</div>
            <article
              v-for="prompt in settings.modeEditorOptions.prompts"
              :key="prompt.key"
              class="override-card prompt-card"
            >
              <div class="override-heading">
                <div>
                  <h5>{{ prompt.name }}</h5>
                  <p>{{ prompt.description }}</p>
                </div>
                <div class="state-control" :aria-label="`${prompt.name} behavior`">
                  <button
                    v-for="state in states"
                    :key="state.value"
                    type="button"
                    :class="[state.value, { active: (draft.prompts[prompt.key]?.state || 'no_change') === state.value }]"
                    :title="state.label"
                    @click="setPromptState(prompt.key, state.value)"
                  >
                    {{ state.short }}
                  </button>
                </div>
              </div>
              <div class="prompt-editor-heading">
                <span>{{ Object.hasOwn(draft.prompts[prompt.key] || {}, 'override') ? 'Mode-specific text' : 'Using profile text' }}</span>
                <button
                  type="button"
                  class="text-btn"
                  :disabled="!Object.hasOwn(draft.prompts[prompt.key] || {}, 'override')"
                  @click="resetPrompt(prompt)"
                >
                  Use profile text
                </button>
              </div>
              <textarea
                :value="promptText(prompt)"
                rows="6"
                @input="setPromptText(prompt, $event.target.value)"
              ></textarea>
            </article>
          </section>

          <section v-show="activeSection === 'tools'" class="editor-section">
            <p class="section-help">Set a group at once, then refine individual tools.</p>
            <div v-if="loadingOptions" class="empty">Loading tools…</div>
            <div v-else-if="!settings.modeEditorOptions.tools.length" class="empty">No tools available</div>
            <article v-for="group in settings.modeEditorOptions.tools" :key="group.name" class="tool-group">
              <div class="group-heading">
                <div>
                  <h5>{{ group.title }}</h5>
                  <span>{{ group.tools.length }} {{ group.tools.length === 1 ? 'tool' : 'tools' }}</span>
                </div>
                <div class="state-control group-control" :class="{ mixed: groupState(group) === 'mixed' }">
                  <span v-if="groupState(group) === 'mixed'" class="mixed-label">Mixed</span>
                  <button
                    v-for="state in states"
                    :key="state.value"
                    type="button"
                    :class="[state.value, { active: groupState(group) === state.value }]"
                    :title="`Apply ${state.label.toLowerCase()} to ${group.title}`"
                    @click="setGroupState(group, state.value)"
                  >
                    {{ state.short }}
                  </button>
                </div>
              </div>
              <div v-for="tool in group.tools" :key="tool.name" class="override-row">
                <div class="override-copy">
                  <strong>{{ tool.title }}</strong>
                  <span>{{ tool.description }}</span>
                </div>
                <div class="state-control">
                  <button
                    v-for="state in states"
                    :key="state.value"
                    type="button"
                    :class="[state.value, { active: stateFor('tools', tool.name) === state.value }]"
                    :title="state.label"
                    @click="setState('tools', tool.name, state.value)"
                  >
                    {{ state.short }}
                  </button>
                </div>
              </div>
            </article>
          </section>

          <section v-show="activeSection === 'skills'" class="editor-section">
            <p class="section-help">Override which installed skills are available in this mode.</p>
            <div v-if="loadingOptions" class="empty">Loading skills…</div>
            <div v-else-if="!settings.modeEditorOptions.skills.length" class="empty">No skills available</div>
            <div
              v-for="skill in settings.modeEditorOptions.skills"
              :key="skill.name"
              class="override-row standalone"
            >
              <div class="override-copy">
                <strong>{{ skill.name }}</strong>
                <span>{{ skill.description }}</span>
              </div>
              <div class="state-control">
                <button
                  v-for="state in states"
                  :key="state.value"
                  type="button"
                  :class="[state.value, { active: stateFor('skills', skill.name) === state.value }]"
                  :title="state.label"
                  @click="setState('skills', skill.name, state.value)"
                >
                  {{ state.short }}
                </button>
              </div>
            </div>
          </section>
        </div>

        <p v-if="error" class="form-error editor-error" role="alert">{{ error }}</p>
        <div class="editor-actions">
          <button
            v-if="originalName && !isBuiltin"
            type="button"
            class="delete-btn"
            :disabled="busy"
            @click="deleteMode"
          >
            Delete
          </button>
          <span class="action-spacer"></span>
          <button type="button" class="secondary-btn" :disabled="busy" @click="cancelEdit">Cancel</button>
          <button type="submit" class="save-btn" :disabled="!canSave">
            {{ busy ? 'Saving…' : 'Save' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<style scoped>
.panel-heading,
.editor-header,
.override-heading,
.group-heading,
.editor-actions,
.mode-name-row,
.prompt-editor-heading {
  display: flex;
  align-items: center;
}

.panel-heading {
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.panel-heading .panel-desc {
  margin-bottom: 0;
}

.mode-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}

.mode-layout.has-editor {
  grid-template-columns: minmax(240px, 0.72fr) minmax(420px, 1.6fr);
  align-items: start;
}

.mode-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.mode-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg-secondary);
}

.mode-card.active {
  border-left: 3px solid var(--accent);
  background: var(--accent-dim);
}

.mode-card.selected {
  border-color: var(--accent);
}

.mode-icon {
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  border-radius: 50%;
  background: var(--bg-tertiary);
  color: var(--accent);
  font-size: 18px;
}

.mode-name-row {
  gap: 6px;
  flex-wrap: wrap;
}

.badge,
.builtin-badge {
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10px;
  line-height: 16px;
}

.badge {
  color: #fff;
  background: var(--accent);
}

.builtin-badge {
  color: var(--text-secondary);
  background: var(--bg-tertiary);
}

.icon-name {
  color: var(--text-muted);
  font-size: 10px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mode-editor {
  min-width: 0;
  border: 1px solid var(--border-light);
  border-radius: var(--radius-lg);
  background: var(--bg-secondary);
  overflow: hidden;
}

.editor-header {
  justify-content: space-between;
  min-height: 58px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--border);
}

.editor-header h4 {
  font-size: 15px;
  font-weight: 600;
}

.unsaved-label {
  color: var(--yellow);
  font-size: 11px;
}

.close-btn {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  color: var(--text-secondary);
  font-size: 22px;
}

.close-btn:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.editor-tabs {
  display: flex;
  padding: 8px;
  gap: 4px;
  border-bottom: 1px solid var(--border);
  overflow-x: auto;
}

.editor-tabs button {
  flex: 1 0 auto;
  padding: 6px 12px;
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  font-size: 12px;
}

.editor-tabs button:hover {
  background: var(--bg-tertiary);
}

.editor-tabs button.active {
  color: var(--accent);
  background: var(--accent-dim);
}

.editor-content {
  max-height: min(64vh, 680px);
  min-height: 300px;
  overflow-y: auto;
}

.editor-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.field label,
.override-card h5,
.tool-group h5 {
  font-size: 12px;
  font-weight: 600;
}

.field-help,
.field-error,
.section-help,
.group-heading span,
.override-heading p {
  font-size: 11px;
}

.field-help,
.section-help,
.group-heading span,
.override-heading p {
  color: var(--text-muted);
}

.field-error,
.form-error {
  color: var(--red);
}

.form-error {
  padding: 8px 10px;
  border: 1px solid var(--red);
  border-radius: var(--radius);
  background: var(--red-dim);
  font-size: 12px;
}

.editor-error {
  margin: 0 16px 12px;
}

.override-card,
.tool-group,
.override-row.standalone {
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg-primary);
}

.override-card {
  padding: 12px;
}

.override-heading,
.group-heading {
  justify-content: space-between;
  gap: 12px;
}

.prompt-editor-heading {
  justify-content: space-between;
  margin: 12px 0 5px;
  color: var(--text-muted);
  font-size: 11px;
}

.prompt-card textarea {
  min-height: 120px;
  resize: vertical;
  line-height: 1.45;
}

.text-btn {
  color: var(--accent);
  font-size: 11px;
}

.text-btn:hover:not(:disabled) {
  text-decoration: underline;
}

.state-control {
  display: inline-flex;
  flex: 0 0 auto;
  padding: 2px;
  gap: 2px;
  border: 1px solid var(--border-light);
  border-radius: 6px;
  background: var(--bg-secondary);
}

.state-control button {
  padding: 4px 7px;
  border-radius: 4px;
  color: var(--text-muted);
  font-size: 10px;
}

.state-control button:hover {
  color: var(--text-primary);
  background: var(--bg-hover);
}

.state-control button.no_change.active {
  color: var(--text-primary);
  background: var(--bg-active);
}

.state-control button.enable.active {
  color: var(--green);
  background: var(--green-dim);
}

.state-control button.remove.active {
  color: var(--red);
  background: var(--red-dim);
}

.group-control {
  position: relative;
}

.mixed-label {
  position: absolute;
  right: 0;
  top: -17px;
  color: var(--yellow);
  font-size: 9px;
}

.group-heading {
  min-height: 54px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border);
}

.override-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 12px;
  border-bottom: 1px solid var(--border);
}

.override-row:last-child {
  border-bottom: 0;
}

.override-row.standalone {
  border-bottom: 1px solid var(--border);
}

.override-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.override-copy strong {
  font-size: 12px;
  font-weight: 500;
}

.override-copy span {
  color: var(--text-muted);
  font-size: 10px;
  overflow-wrap: anywhere;
}

.editor-actions {
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--border);
}

.action-spacer {
  flex: 1;
}

.save-btn,
.secondary-btn,
.delete-btn {
  padding: 6px 14px;
  border-radius: var(--radius);
  font-size: 12px;
}

.save-btn {
  color: #fff;
  background: var(--accent);
}

.secondary-btn {
  color: var(--text-secondary);
  border: 1px solid var(--border-light);
}

.delete-btn {
  color: var(--red);
  border: 1px solid var(--red);
}

.delete-btn:hover:not(:disabled) {
  background: var(--red-dim);
}

@media (max-width: 980px) {
  .mode-layout.has-editor {
    grid-template-columns: 1fr;
  }

  .mode-editor {
    order: -1;
  }
}

@media (max-width: 620px) {
  .panel-heading,
  .mode-card,
  .override-heading,
  .group-heading,
  .override-row {
    align-items: stretch;
    flex-direction: column;
  }

  .panel-heading .create-btn,
  .state-control {
    width: 100%;
  }

  .state-control button {
    flex: 1;
  }

  .mode-card .item-actions {
    justify-content: flex-end;
  }

  .editor-content {
    max-height: none;
  }

  .editor-actions {
    position: sticky;
    bottom: 0;
    background: var(--bg-secondary);
  }
}
</style>
