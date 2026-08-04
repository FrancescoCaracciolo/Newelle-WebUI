<script setup>
import { onMounted } from 'vue'
import { useSettingsStore } from '../../stores/settings'

const settings = useSettingsStore()

onMounted(async () => {
  await Promise.all([settings.fetchModes(), settings.fetchCurrentMode()])
})

async function switchMode(name) {
  await settings.setActiveMode(name)
}
</script>

<template>
  <div class="panel">
    <h3>Modes</h3>
    <p class="panel-desc">
      Modes overlay the active profile to customize the assistant's behavior
      (e.g. disable tools, switch to planning). Switch the active mode below.
    </p>

    <div class="item-list">
      <div
        v-for="mode in settings.modes"
        :key="mode.name"
        class="list-item"
        :class="{ active: mode.current }"
      >
        <div class="item-info">
          <span class="item-name">{{ mode.name }}</span>
          <span v-if="mode.description" class="item-desc">{{ mode.description }}</span>
          <span v-if="mode.current" class="badge">Active</span>
        </div>
        <div class="item-actions">
          <button v-if="!mode.current" class="action-btn" @click="switchMode(mode.name)">Switch</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.item-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.item-desc {
  font-size: 0.8rem;
  color: var(--text-muted);
}

.list-item.active {
  background: var(--color-primary-bg, rgba(99, 102, 241, 0.08));
  border-left: 3px solid var(--color-primary, #6366f1);
}

.badge {
  align-self: flex-start;
  font-size: 0.7rem;
  background: var(--color-primary, #6366f1);
  color: #fff;
  padding: 1px 6px;
  border-radius: 8px;
  margin-top: 2px;
}
</style>
