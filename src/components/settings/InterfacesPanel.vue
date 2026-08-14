<script setup>
import { onMounted, ref } from 'vue'
import { useSettingsStore } from '../../stores/settings'
import ExtraSettingsList from './ExtraSettingsList.vue'

const settings = useSettingsStore()
const editingKey = ref(null)
const interfaceSettings = ref([])
const values = ref({})
const busy = ref(false)
const error = ref('')

onMounted(() => settings.fetchInterfaces())

async function run(operation, fallback) {
  busy.value = true
  error.value = ''
  try {
    await operation()
  } catch (e) {
    error.value = e.response?.data?.detail || fallback
  } finally {
    busy.value = false
  }
}

async function toggleInterface(iface) {
  await run(() => settings.setInterfaceEnabled(iface.key, !iface.enabled), 'Failed to update the interface.')
}

async function startInterface(iface) {
  await run(() => settings.startInterface(iface.key), 'Failed to start the interface.')
}

async function stopInterface(iface) {
  await run(() => settings.stopInterface(iface.key), 'Failed to stop the interface.')
}

function applyInterfaceSettings(result) {
  interfaceSettings.value = result.settings || []
  values.value = Object.fromEntries(interfaceSettings.value.map(setting => [setting.key, setting.value]))
}

async function editSettings(iface) {
  if (editingKey.value === iface.key) {
    editingKey.value = null
    return
  }
  await run(async () => {
    applyInterfaceSettings(await settings.fetchInterfaceSettings(iface.key))
    editingKey.value = iface.key
  }, 'Failed to load interface settings.')
}

async function updateSetting(key, value) {
  values.value[key] = value
  await run(async () => {
    applyInterfaceSettings(await settings.setInterfaceSettings(editingKey.value, { [key]: value }))
  }, 'Failed to save interface settings.')
}

async function runAction(key, action) {
  await run(async () => {
    applyInterfaceSettings(await settings.runInterfaceSettingAction(editingKey.value, key, action))
  }, 'Failed to run the interface action.')
}
</script>

<template>
  <div class="panel interfaces-panel">
    <h3>Interfaces</h3>
    <p class="panel-desc">Manage external interfaces, services, and their connection settings.</p>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>

    <div v-if="!settings.interfaces.length" class="empty">No interfaces available</div>

    <div class="item-list">
      <div v-for="iface in settings.interfaces" :key="iface.key" class="interface-entry">
        <div class="list-item interface-item">
          <div class="item-info">
            <div class="item-row">
              <span class="item-name">{{ iface.name || iface.title || iface.key }}</span>
              <span class="status-dot" :class="{ running: iface.running }"></span>
            </div>
            <span v-if="iface.description" class="item-desc">{{ iface.description }}</span>
            <span v-if="iface.error" class="item-error">{{ iface.error }}</span>
          </div>
          <div class="item-actions">
            <button
              v-if="iface.has_settings"
              class="action-btn"
              :disabled="busy"
              @click="editSettings(iface)"
            >
              {{ editingKey === iface.key ? 'Close settings' : 'Settings' }}
            </button>
            <button v-if="iface.running" class="action-btn stop" :disabled="busy" @click="stopInterface(iface)">Stop</button>
            <button v-else-if="iface.enabled" class="action-btn start" :disabled="busy" @click="startInterface(iface)">Start</button>
            <button class="toggle-btn" :class="{ on: iface.enabled }" :disabled="busy" @click="toggleInterface(iface)">
              <span class="toggle-track"><span class="toggle-thumb"></span></span>
            </button>
          </div>
        </div>

        <div v-if="editingKey === iface.key" class="interface-settings">
          <h4>{{ iface.name || iface.key }} settings</h4>
          <ExtraSettingsList
            :settings="interfaceSettings"
            :values="values"
            :disabled="busy"
            @update="updateSetting"
            @action="runAction"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.interfaces-panel {
  max-width: 980px;
}

.interface-entry {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.interface-settings {
  margin: 0 8px 8px;
  padding: 12px;
  border: 1px solid var(--border-light);
  border-radius: var(--radius);
  background: var(--bg-primary);
}

.interface-settings h4 {
  margin-bottom: 10px;
  color: var(--text-secondary);
  font-size: 13px;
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

@media (max-width: 680px) {
  .interface-item {
    align-items: stretch;
    flex-direction: column;
  }

  .interface-item .item-actions {
    justify-content: flex-end;
    flex-wrap: wrap;
  }
}
</style>
