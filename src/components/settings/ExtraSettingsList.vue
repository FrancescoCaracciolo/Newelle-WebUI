<script setup>
import { getSettingType } from '../../utils/settingsTypes'

defineProps({
  settings: { type: Array, default: () => [] },
  values: { type: Object, default: () => ({}) },
  disabled: { type: Boolean, default: false },
})

const emit = defineEmits(['update', 'action'])

function currentValue(setting, values) {
  return values[setting.key] ?? setting.value ?? setting.default
}

function rangeStep(setting) {
  return 1 / Math.pow(10, setting['round-digits'] || 0)
}
</script>

<template>
  <div class="extra-settings-list">
    <template v-for="(setting, index) in settings" :key="setting.key">
      <h5
        v-if="setting.section && (index === 0 || settings[index - 1]?.section !== setting.section)"
        class="setting-section"
      >
        {{ setting.section }}
      </h5>
      <div class="setting-item">
        <div class="setting-info">
          <span class="setting-name">{{ setting.title || setting.key }}</span>
          <span v-if="setting.description" class="setting-desc">{{ setting.description }}</span>
          <a v-if="setting.website" :href="setting.website" target="_blank" rel="noreferrer" class="setting-link">
            Documentation
          </a>
        </div>
        <div class="setting-control">
          <button
            v-if="getSettingType(setting) === 'toggle'"
            type="button"
            class="toggle-btn"
            :class="{ on: !!currentValue(setting, values) }"
            :disabled="disabled"
            @click="emit('update', setting.key, !currentValue(setting, values))"
          >
            <span class="toggle-track"><span class="toggle-thumb"></span></span>
          </button>
          <input
            v-else-if="getSettingType(setting) === 'entry'"
            :type="setting.password ? 'password' : 'text'"
            :value="currentValue(setting, values) ?? ''"
            :disabled="disabled"
            class="setting-input"
            @change="emit('update', setting.key, $event.target.value)"
          />
          <textarea
            v-else-if="getSettingType(setting) === 'multiline'"
            :value="currentValue(setting, values) ?? ''"
            :disabled="disabled"
            rows="4"
            class="setting-textarea"
            @change="emit('update', setting.key, $event.target.value)"
          ></textarea>
          <select
            v-else-if="getSettingType(setting) === 'combo'"
            :value="currentValue(setting, values)"
            :disabled="disabled"
            class="setting-select compact"
            @change="emit('update', setting.key, $event.target.value)"
          >
            <option v-for="option in setting.values || []" :key="option[1]" :value="option[1]">
              {{ option[0] }}
            </option>
          </select>
          <input
            v-else-if="getSettingType(setting) === 'spin'"
            type="number"
            :value="currentValue(setting, values) ?? 0"
            :min="setting.min"
            :max="setting.max"
            :step="setting.step || 1"
            :disabled="disabled"
            class="setting-input number"
            @change="emit('update', setting.key, Number($event.target.value))"
          />
          <div v-else-if="getSettingType(setting) === 'range'" class="range-control">
            <input
              type="range"
              :value="currentValue(setting, values) ?? 0"
              :min="setting.min"
              :max="setting.max"
              :step="rangeStep(setting)"
              :disabled="disabled"
              @change="emit('update', setting.key, Number($event.target.value))"
            />
            <span>{{ currentValue(setting, values) ?? 0 }}</span>
          </div>
          <div v-else-if="setting.action" class="action-control">
            <span v-if="setting.type === 'download' && setting.progress > 0 && setting.progress < 1" class="progress-label">
              {{ Math.round(setting.progress * 100) }}%
            </span>
            <button
              type="button"
              class="action-btn"
              :class="{ danger: setting.type === 'download' && setting.is_installed }"
              :disabled="disabled"
              @click="emit('action', setting.key, 'primary')"
            >
              {{ setting.type === 'download' ? (setting.is_installed ? 'Delete' : 'Run') : (setting.label || 'Run') }}
            </button>
            <button
              v-if="setting.has_refresh"
              type="button"
              class="action-btn"
              :disabled="disabled"
              @click="emit('action', setting.key, 'refresh')"
            >
              Refresh
            </button>
          </div>
          <span v-else class="unsupported">Not configurable in WebUI</span>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.extra-settings-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.setting-section {
  margin: 8px 0 0;
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
}

.setting-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 11px 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--bg-secondary);
}

.setting-info {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
}

.setting-name {
  font-size: 13px;
  font-weight: 500;
}

.setting-desc,
.setting-link,
.unsupported,
.progress-label {
  color: var(--text-muted);
  font-size: 11px;
}

.setting-link {
  color: var(--accent);
}

.setting-control,
.action-control,
.range-control {
  display: flex;
  align-items: center;
  gap: 8px;
}

.setting-input,
.setting-textarea,
.setting-select.compact {
  width: min(280px, 34vw);
  font-size: 12px;
}

.setting-input.number {
  width: 110px;
}

.setting-textarea {
  min-height: 80px;
  resize: vertical;
}

.setting-select {
  padding: 7px 30px 7px 10px;
  color: var(--text-primary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  outline: none;
  background: var(--bg-tertiary);
}

.range-control input {
  width: 150px;
  accent-color: var(--accent);
}

.range-control span {
  min-width: 42px;
  color: var(--text-secondary);
  font-size: 11px;
  text-align: right;
}

@media (max-width: 720px) {
  .setting-item {
    flex-direction: column;
  }

  .setting-control,
  .setting-input,
  .setting-textarea,
  .setting-select.compact {
    width: 100%;
  }

  .range-control {
    width: 100%;
  }

  .range-control input {
    flex: 1;
  }
}
</style>
