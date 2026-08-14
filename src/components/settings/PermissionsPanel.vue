<script setup>
import { computed, onMounted, ref } from 'vue'
import { useSettingsStore } from '../../stores/settings'

const settingsStore = useSettingsStore()
const busy = ref(false)
const loading = ref(true)
const error = ref('')
const newFilePath = ref('')
const newCommandPattern = ref('')
const newSecurityPath = ref('')

const permissions = computed(() => settingsStore.permissions)
const actions = [
  { value: 'allow', label: 'Allow' },
  { value: 'ask', label: 'Ask' },
  { value: 'block', label: 'Block' },
]
const securityLevels = [
  { value: 'yolo', label: 'YOLO' },
  { value: 'trusted', label: 'Trusted' },
  { value: 'sandboxed', label: 'Sandboxed' },
  { value: 'restricted', label: 'Restricted' },
]

onMounted(async () => {
  try {
    await settingsStore.fetchPermissions()
  } catch (e) {
    error.value = apiError(e, 'Failed to load permission settings.')
  } finally {
    loading.value = false
  }
})

async function save(data) {
  busy.value = true
  error.value = ''
  try {
    await settingsStore.setPermissions(data)
  } catch (e) {
    error.value = apiError(e, 'Failed to save permission settings.')
  } finally {
    busy.value = false
  }
}

function changedRules(source, index, key, value) {
  return source.map((rule, ruleIndex) =>
    ruleIndex === index ? { ...rule, [key]: value } : { ...rule }
  )
}

function displayPath(path) {
  if (path === '*') return 'All files'
  if (path === '{{main_path}}') return 'Current work directory'
  return path
}

function isBuiltInFileRule(path) {
  return path === '*' || path === '{{main_path}}'
}

async function addFileRule() {
  const path = newFilePath.value.trim()
  if (!path) return
  const rules = [...permissions.value.file_rules, { path, read: 'allow', write: 'ask' }]
  newFilePath.value = ''
  await save({ file_rules: rules })
}

async function addCommandRule() {
  const pattern = newCommandPattern.value.trim()
  if (!pattern) return
  const rules = [...permissions.value.command_rules, { pattern, action: 'ask' }]
  newCommandPattern.value = ''
  await save({ command_rules: rules })
}

async function addPathRule() {
  const path = newSecurityPath.value.trim()
  if (!path) return
  const rules = [...permissions.value.path_rules, { path, level: 'trusted' }]
  newSecurityPath.value = ''
  await save({ path_rules: rules })
}

async function removeRule(section, index, label) {
  if (!confirm(`Remove the rule for “${label}”?`)) return
  await save({ [section]: permissions.value[section].filter((_, i) => i !== index) })
}

function apiError(e, fallback) {
  return e.response?.data?.detail || fallback
}
</script>

<template>
  <div class="panel permissions-panel">
    <h3>Permissions</h3>
    <p class="panel-desc">Control file access, command execution, and directory trust.</p>
    <div v-if="loading" class="empty">Loading permissions…</div>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>

    <template v-if="permissions">
      <section class="permission-section">
        <h4>Command execution</h4>
        <div class="setting-row">
          <div>
            <strong>Auto-run commands</strong>
            <span>Allow commands to run automatically when permission rules permit them.</span>
          </div>
          <button
            type="button"
            class="toggle-btn"
            :class="{ on: permissions.auto_run }"
            :disabled="busy"
            @click="save({ auto_run: !permissions.auto_run })"
          >
            <span class="toggle-track"><span class="toggle-thumb"></span></span>
          </button>
        </div>
        <div class="setting-row">
          <div>
            <strong>Maximum commands per request</strong>
            <span>Limit commands produced after one user request.</span>
          </div>
          <input
            type="number"
            :value="permissions.max_run_times"
            min="0"
            max="30"
            :disabled="busy"
            @change="save({ max_run_times: Number($event.target.value) })"
          />
        </div>
        <div class="setting-row">
          <div>
            <strong>Unknown command behavior</strong>
            <span>Action used when no custom or built-in pattern matches.</span>
          </div>
          <select
            :value="permissions.default_action"
            :disabled="busy"
            @change="save({ default_action: $event.target.value })"
          >
            <option v-for="action in actions" :key="action.value" :value="action.value">{{ action.label }}</option>
          </select>
        </div>
      </section>

      <section class="permission-section">
        <div class="section-heading">
          <div>
            <h4>File permissions</h4>
            <p>Choose whether the agent may read or write each path.</p>
          </div>
        </div>
        <div class="add-row">
          <input v-model="newFilePath" placeholder="/path/to/directory" :disabled="busy" @keydown.enter.prevent="addFileRule" />
          <button type="button" class="create-btn" :disabled="busy || !newFilePath.trim()" @click="addFileRule">Add rule</button>
        </div>
        <div v-for="(rule, index) in permissions.file_rules" :key="`${rule.path}-${index}`" class="rule-row">
          <div class="rule-copy">
            <strong>{{ displayPath(rule.path) }}</strong>
            <code v-if="!isBuiltInFileRule(rule.path)">{{ rule.path }}</code>
          </div>
          <label>
            <span>Read</span>
            <select
              :value="rule.read"
              :disabled="busy"
              @change="save({ file_rules: changedRules(permissions.file_rules, index, 'read', $event.target.value) })"
            >
              <option v-for="action in actions" :key="action.value" :value="action.value">{{ action.label }}</option>
            </select>
          </label>
          <label>
            <span>Write</span>
            <select
              :value="rule.write"
              :disabled="busy"
              @change="save({ file_rules: changedRules(permissions.file_rules, index, 'write', $event.target.value) })"
            >
              <option v-for="action in actions" :key="action.value" :value="action.value">{{ action.label }}</option>
            </select>
          </label>
          <button
            v-if="!isBuiltInFileRule(rule.path)"
            type="button"
            class="action-btn danger"
            :disabled="busy"
            @click="removeRule('file_rules', index, rule.path)"
          >
            Remove
          </button>
        </div>
      </section>

      <section class="permission-section">
        <h4>Command pattern rules</h4>
        <p class="section-desc">Regular expressions override the default behavior for matching commands.</p>
        <div class="add-row">
          <input v-model="newCommandPattern" placeholder="Regular expression" :disabled="busy" @keydown.enter.prevent="addCommandRule" />
          <button type="button" class="create-btn" :disabled="busy || !newCommandPattern.trim()" @click="addCommandRule">Add rule</button>
        </div>
        <div v-if="!permissions.command_rules.length" class="empty compact-empty">No custom command rules</div>
        <div v-for="(rule, index) in permissions.command_rules" :key="index" class="rule-row command-rule">
          <input
            :value="rule.pattern"
            class="pattern-input"
            :disabled="busy"
            @change="save({ command_rules: changedRules(permissions.command_rules, index, 'pattern', $event.target.value) })"
          />
          <select
            :value="rule.action"
            :disabled="busy"
            @change="save({ command_rules: changedRules(permissions.command_rules, index, 'action', $event.target.value) })"
          >
            <option v-for="action in actions" :key="action.value" :value="action.value">{{ action.label }}</option>
          </select>
          <button type="button" class="action-btn danger" :disabled="busy" @click="removeRule('command_rules', index, rule.pattern)">
            Remove
          </button>
        </div>
      </section>

      <section class="permission-section">
        <h4>Path security levels</h4>
        <p class="section-desc">Directory trust affects whether otherwise permitted commands can auto-run.</p>
        <div class="add-row">
          <input v-model="newSecurityPath" placeholder="/path/to/directory" :disabled="busy" @keydown.enter.prevent="addPathRule" />
          <button type="button" class="create-btn" :disabled="busy || !newSecurityPath.trim()" @click="addPathRule">Add path</button>
        </div>
        <div v-for="(rule, index) in permissions.path_rules" :key="`${rule.path}-${index}`" class="rule-row path-rule">
          <input
            :value="rule.path"
            :disabled="busy"
            @change="save({ path_rules: changedRules(permissions.path_rules, index, 'path', $event.target.value) })"
          />
          <select
            :value="rule.level"
            :disabled="busy"
            @change="save({ path_rules: changedRules(permissions.path_rules, index, 'level', $event.target.value) })"
          >
            <option v-for="level in securityLevels" :key="level.value" :value="level.value">{{ level.label }}</option>
          </select>
          <button type="button" class="action-btn danger" :disabled="busy" @click="removeRule('path_rules', index, rule.path)">
            Remove
          </button>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.permissions-panel {
  max-width: 1000px;
}

.permission-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--border);
}

.permission-section:first-of-type {
  margin-top: 0;
  padding-top: 0;
  border-top: 0;
}

.permission-section h4 {
  color: var(--text-secondary);
  font-size: 13px;
}

.section-desc,
.section-heading p {
  color: var(--text-muted);
  font-size: 11px;
}

.setting-row,
.rule-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg-secondary);
}

.setting-row {
  justify-content: space-between;
}

.setting-row > div,
.rule-copy {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
}

.setting-row strong,
.rule-row strong {
  font-size: 12px;
}

.setting-row span,
.rule-row label > span,
.rule-row code {
  color: var(--text-muted);
  font-size: 10px;
}

.setting-row input,
.setting-row select,
.rule-row select {
  width: 140px;
}

.rule-row label {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.add-row {
  display: flex;
  gap: 8px;
  margin-bottom: 2px;
}

.add-row input,
.pattern-input,
.path-rule input {
  flex: 1;
}

.command-rule .pattern-input,
.path-rule input {
  min-width: 0;
}

.compact-empty {
  padding: 16px;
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

@media (max-width: 720px) {
  .setting-row,
  .rule-row,
  .add-row {
    align-items: stretch;
    flex-direction: column;
  }

  .setting-row input,
  .setting-row select,
  .rule-row select,
  .rule-row label,
  .create-btn {
    width: 100%;
  }
}
</style>
