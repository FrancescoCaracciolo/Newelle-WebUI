<script setup>
import { onMounted, computed, ref } from 'vue'
import { useSettingsStore } from '../../stores/settings'

const settings = useSettingsStore()

const collapsed = ref({})

onMounted(() => {
  settings.fetchTools()
})

/**
 * Group tools by their `tools_group`, matching the desktop layout in
 * ui/settings.py:refresh_tools_list. Tools without a group land in a
 * dedicated "Ungrouped" section.
 */
const groupedTools = computed(() => {
  const groups = new Map()
  const orphans = []
  for (const tool of settings.tools) {
    const g = tool.tools_group
    if (g) {
      if (!groups.has(g)) groups.set(g, [])
      groups.get(g).push(tool)
    } else {
      orphans.push(tool)
    }
  }
  const result = []
  for (const [name, tools] of groups) {
    result.push({ name, tools })
  }
  result.sort((a, b) => a.name.localeCompare(b.name))
  if (orphans.length) {
    result.push({ name: 'Ungrouped', tools: orphans, ungrouped: true })
  }
  return result
})

function groupAllOn(group) {
  return group.tools.every(t => t.enabled)
}

async function toggleTool(tool) {
  await settings.setToolEnabled(tool.name ?? tool.key, !tool.enabled)
}

async function toggleGroup(group) {
  // Flip every tool in the group to the opposite of "all on".
  const targetState = !groupAllOn(group)
  for (const tool of group.tools) {
    if (tool.enabled !== targetState) {
      await settings.setToolEnabled(tool.name ?? tool.key, targetState)
    }
  }
}

function toggleCollapse(name) {
  collapsed.value = { ...collapsed.value, [name]: !collapsed.value[name] }
}
</script>

<template>
  <div class="panel">
    <h3>Tools</h3>
    <p class="panel-desc">Enable or disable tools available to the AI, grouped by category.</p>

    <div v-if="!settings.tools.length" class="empty">No tools available</div>

    <div class="groups">
      <div v-for="group in groupedTools" :key="group.name" class="group-card">
        <div class="group-header" @click="toggleCollapse(group.name)">
          <svg
            class="chevron"
            :class="{ collapsed: collapsed[group.name] }"
            width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          >
            <polyline points="6 9 12 15 18 9"/>
          </svg>
          <span class="group-icon">📁</span>
          <span class="group-name">{{ group.name }}</span>
          <span class="group-count">{{ group.tools.length }}</span>
          <button
            class="toggle-btn group-toggle"
            :class="{ on: groupAllOn(group) }"
            @click.stop="toggleGroup(group)"
            :title="groupAllOn(group) ? 'Disable all in group' : 'Enable all in group'"
          >
            <span class="toggle-track">
              <span class="toggle-thumb"></span>
            </span>
          </button>
        </div>
        <div v-show="!collapsed[group.name]" class="group-body">
          <div v-for="tool in group.tools" :key="tool.name ?? tool.key" class="tool-item">
            <div class="tool-info">
              <span class="tool-name">{{ tool.title || tool.name || tool.key }}</span>
              <span v-if="tool.description" class="tool-desc">{{ tool.description }}</span>
            </div>
            <button
              class="toggle-btn"
              :class="{ on: tool.enabled }"
              @click="toggleTool(tool)"
            >
              <span class="toggle-track">
                <span class="toggle-thumb"></span>
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.groups {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.group-card {
  background: var(--bg-secondary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  overflow: hidden;
}

.group-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  cursor: pointer;
  user-select: none;
}

.group-header:hover {
  background: var(--bg-hover);
}

.chevron {
  color: var(--text-muted);
  transition: transform 0.15s;
  flex-shrink: 0;
}

.chevron.collapsed {
  transform: rotate(-90deg);
}

.group-icon {
  font-size: 14px;
  opacity: 0.8;
}

.group-name {
  font-size: 13px;
  font-weight: 600;
  flex: 1;
  min-width: 0;
}

.group-count {
  font-size: 11px;
  color: var(--text-muted);
  background: var(--bg-tertiary);
  padding: 1px 7px;
  border-radius: 999px;
}

.group-body {
  border-top: 1px solid var(--border);
  display: flex;
  flex-direction: column;
}

.tool-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 14px 8px 36px;
  border-top: 1px solid var(--border);
}

.tool-item:first-child {
  border-top: none;
}

.tool-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.tool-name {
  font-size: 13px;
  font-weight: 500;
}

.tool-desc {
  font-size: 12px;
  color: var(--text-muted);
}

/* shared toggle */
.toggle-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2px;
  width: 38px;
  height: 22px;
  flex-shrink: 0;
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
</style>
