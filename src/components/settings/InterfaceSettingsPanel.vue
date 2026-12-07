<script setup>
import { computed, onMounted, ref } from 'vue'
import { useSettingsStore } from '../../stores/settings'
import WorkspaceControls from '../layout/WorkspaceControls.vue'

const settingsStore = useSettingsStore()
const busy = ref(false)
const loading = ref(true)
const error = ref('')

const values = computed(() => settingsStore.settings || {})

const chatToggles = [
  ['hide-workspaces', 'Hide workspace selector', 'Hide the workspace dropdown in the sidebar.'],
  ['display-latex', 'Display LaTeX', 'Render LaTeX formulas in chat messages.'],
  ['expand-reasoning', 'Expand reasoning by default', 'Keep reasoning details expanded when a response finishes.'],
  ['compact-mode', 'Compact tool calls', 'Group tool calls from each agent iteration into one expandable block.'],
  ['send-on-enter', 'Send with Enter', 'Use Ctrl+Enter for a newline when this is enabled.'],
  ['reverse-order', 'Newest chats first', 'Show the most recent chats at the top of the chat list.'],
  ['hide-history-on-launch', 'Hide history on launch', 'Start with the history sidebar hidden.'],
  ['remember-profile', 'Remember profile per chat', 'Restore the profile used for the last generation when switching chats.'],
]

onMounted(async () => {
  try {
    await settingsStore.fetchSettings()
  } catch (e) {
    error.value = apiError(e, 'Failed to load interface settings.')
  } finally {
    loading.value = false
  }
})

async function update(key, value) {
  busy.value = true
  error.value = ''
  try {
    await settingsStore.patchSettings({ [key]: value })
  } catch (e) {
    error.value = apiError(e, 'Failed to save the interface setting.')
  } finally {
    busy.value = false
  }
}

function apiError(e, fallback) {
  return e.response?.data?.detail || fallback
}
</script>

<template>
  <div class="panel interface-settings-panel">
    <h3>Interface Settings</h3>
    <p class="panel-desc">Customize chat appearance, input behavior, identity, and browser defaults.</p>
    <div v-if="loading" class="empty">Loading interface settings…</div>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>

    <template v-if="!loading">
      <section class="settings-section">
        <h4>Workspaces</h4>
        <WorkspaceControls manage-only />
      </section>
      <section class="settings-section">
        <h4>Appearance</h4>
        <div class="setting-row">
          <div><strong>Interface size</strong><span>Scale the desktop interface from 100% to 250%.</span></div>
          <div class="number-with-unit">
            <input type="number" :value="values.zoom" min="100" max="250" step="10" :disabled="busy" @change="update('zoom', Number($event.target.value))" />
            <span>%</span>
          </div>
        </div>
        <div class="font-grid">
          <label>
            <span>Chat font family</span>
            <input :value="values['font-family']" placeholder="System default" :disabled="busy" @change="update('font-family', $event.target.value)" />
          </label>
          <label>
            <span>Chat font size</span>
            <input type="number" :value="values['font-size']" min="0" max="48" :disabled="busy" @change="update('font-size', Number($event.target.value))" />
          </label>
          <label>
            <span>Chat line height</span>
            <input type="number" :value="values['line-height']" min="1" max="3" step="0.05" :disabled="busy" @change="update('line-height', Number($event.target.value))" />
          </label>
          <label>
            <span>Monospace font family</span>
            <input :value="values['monospace-font-family']" placeholder="System default" :disabled="busy" @change="update('monospace-font-family', $event.target.value)" />
          </label>
          <label>
            <span>Monospace font size</span>
            <input type="number" :value="values['monospace-font-size']" min="0" max="48" :disabled="busy" @change="update('monospace-font-size', Number($event.target.value))" />
          </label>
          <label>
            <span>Monospace line height</span>
            <input type="number" :value="values['monospace-line-height']" min="1" max="3" step="0.05" :disabled="busy" @change="update('monospace-line-height', Number($event.target.value))" />
          </label>
        </div>
      </section>

      <section class="settings-section">
        <h4>Chat behavior</h4>
        <div v-for="toggle in chatToggles" :key="toggle[0]" class="setting-row">
          <div><strong>{{ toggle[1] }}</strong><span>{{ toggle[2] }}</span></div>
          <button type="button" class="toggle-btn" :class="{ on: values[toggle[0]] }" :disabled="busy" @click="update(toggle[0], !values[toggle[0]])">
            <span class="toggle-track"><span class="toggle-thumb"></span></span>
          </button>
        </div>
        <div class="setting-row">
          <div><strong>Show chat safety warning</strong><span>Display the AI safety notice above the conversation.</span></div>
          <button type="button" class="toggle-btn" :class="{ on: !values['hide-warning'] }" :disabled="busy" @click="update('hide-warning', !values['hide-warning'])">
            <span class="toggle-track"><span class="toggle-thumb"></span></span>
          </button>
        </div>
      </section>

      <section class="settings-section">
        <h4>Identity and automation</h4>
        <div class="setting-row">
          <div><strong>Username</strong><span>Label displayed before your messages.</span></div>
          <input :value="values['user-name']" :disabled="busy" @change="update('user-name', $event.target.value)" />
        </div>
        <div class="setting-row">
          <div><strong>Automatically generate chat names</strong><span>Name new chats after their first exchange.</span></div>
          <button type="button" class="toggle-btn" :class="{ on: values['auto-generate-name'] }" :disabled="busy" @click="update('auto-generate-name', !values['auto-generate-name'])">
            <span class="toggle-track"><span class="toggle-thumb"></span></span>
          </button>
        </div>
        <div class="setting-row">
          <div><strong>Message suggestions</strong><span>Number of follow-up suggestions shown after a response.</span></div>
          <input type="number" :value="values.offers" min="0" max="5" :disabled="busy" @change="update('offers', Number($event.target.value))" />
        </div>
      </section>

      <section class="settings-section">
        <h4>Browser</h4>
        <div class="setting-row">
          <div><strong>Use external browser</strong><span>Open links outside Newelle instead of in its integrated browser.</span></div>
          <button type="button" class="toggle-btn" :class="{ on: values['external-browser'] }" :disabled="busy" @click="update('external-browser', !values['external-browser'])">
            <span class="toggle-track"><span class="toggle-thumb"></span></span>
          </button>
        </div>
        <div class="setting-row">
          <div><strong>Persist browser session</strong><span>Keep browser cookies and session data between restarts.</span></div>
          <button type="button" class="toggle-btn" :class="{ on: values['browser-session-persist'] }" :disabled="busy" @click="update('browser-session-persist', !values['browser-session-persist'])">
            <span class="toggle-track"><span class="toggle-thumb"></span></span>
          </button>
        </div>
        <label class="text-setting">
          <span><strong>Initial browser page</strong><small>Page opened when the integrated browser starts.</small></span>
          <input :value="values['initial-browser-page']" :disabled="busy" @change="update('initial-browser-page', $event.target.value)" />
        </label>
        <label class="text-setting">
          <span><strong>Search URL template</strong><small>Use %s where the search query should be inserted.</small></span>
          <input :value="values['browser-search-string']" :disabled="busy" @change="update('browser-search-string', $event.target.value)" />
        </label>
      </section>
    </template>
  </div>
</template>

<style scoped>
.interface-settings-panel {
  max-width: 960px;
}

.settings-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid var(--border);
}

.settings-section:first-of-type {
  margin-top: 0;
  padding-top: 0;
  border-top: 0;
}

.settings-section h4 {
  color: var(--text-secondary);
  font-size: 13px;
}

.setting-row,
.text-setting {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 11px 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg-secondary);
}

.setting-row > div:first-child,
.text-setting > span {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
}

.setting-row strong,
.text-setting strong {
  font-size: 12px;
}

.setting-row > div:first-child span,
.text-setting small,
.font-grid label > span {
  color: var(--text-muted);
  font-size: 10px;
}

.setting-row > input,
.text-setting > input {
  width: min(360px, 42vw);
}

.setting-row > input[type='number'] {
  width: 120px;
}

.number-with-unit {
  display: flex;
  align-items: center;
  gap: 6px;
}

.number-with-unit input {
  width: 100px;
}

.font-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.font-grid label {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 11px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg-secondary);
}

.font-grid input {
  width: 100%;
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

@media (max-width: 760px) {
  .font-grid {
    grid-template-columns: 1fr;
  }

  .setting-row,
  .text-setting {
    align-items: stretch;
    flex-direction: column;
  }

  .setting-row > input,
  .text-setting > input {
    width: 100%;
  }
}
</style>
