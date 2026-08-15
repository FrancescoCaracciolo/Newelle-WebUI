<script setup>
import { ref, onMounted } from 'vue'
import { useSkillsStore } from '../../stores/skills'

const skills = useSkillsStore()

const busy = ref(false)
const message = ref('')
const fileInput = ref(null)

onMounted(async () => {
  await skills.fetchSkills()
})

async function toggle(skill) {
  await skills.setEnabled(skill.name, !skill.enabled)
}

// Toggles manage the Normal (profile) configuration. When the active Mode
// overrides a skill at runtime, badge it so the runtime difference is visible.
function overrideTitle(skill) {
  if (skill.mode_override === 'enable') return 'The active mode forces this skill on at runtime'
  if (skill.mode_override === 'remove') return 'The active mode forces this skill off at runtime'
  return ''
}

async function remove(skill) {
  if (!confirm(`Remove skill "${skill.name}"? This deletes its directory.`)) return
  busy.value = true
  message.value = ''
  try {
    await skills.deleteSkill(skill.name)
    message.value = 'Skill removed'
  } catch (e) {
    message.value = e.response?.data?.detail || 'Failed to remove skill'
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
    await skills.addSkill(file)
    message.value = 'Skill added'
  } catch (e) {
    message.value = e.response?.data?.detail || 'Failed to add skill'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="panel">
    <h3>Skills</h3>
    <p class="panel-desc">
      Manage Agent Skills. Add a skill from a <code>.zip</code> archive containing a
      <code>SKILL.md</code> file.
    </p>

    <div class="actions-row">
      <button class="install-btn" :disabled="busy" @click="pickFile">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="17 8 12 3 7 8"/>
          <line x1="12" y1="3" x2="12" y2="15"/>
        </svg>
        Add skill (.zip)
      </button>
      <input ref="fileInput" type="file" accept=".zip,application/zip" class="hidden-input" @change="onFileChanged" />
      <span v-if="message" class="action-message">{{ message }}</span>
    </div>

    <div v-if="!skills.skills.length" class="empty">No skills installed</div>

    <div class="item-list">
      <div v-for="skill in skills.skills" :key="skill.name" class="list-item">
        <div class="item-info">
          <span class="item-name">{{ skill.name }}</span>
          <span v-if="skill.description" class="item-desc">{{ skill.description }}</span>
        </div>
        <div class="item-controls">
          <button
            v-if="skill.removable"
            class="icon-btn danger"
            title="Remove skill"
            :disabled="busy"
            @click="remove(skill)"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
              <path d="M10 11v6M14 11v6"/>
              <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
            </svg>
          </button>
          <span v-if="skill.mode_override" class="mode-chip" :title="overrideTitle(skill)">mode</span>
          <button
            class="toggle-btn"
            :class="{ on: skill.enabled }"
            @click="toggle(skill)"
          >
            <span class="toggle-track">
              <span class="toggle-thumb"></span>
            </span>
          </button>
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

.item-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.list-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  background: var(--bg-secondary);
  border: 1px solid var(--border);
  border-radius: var(--radius);
}

.item-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.item-name {
  font-size: 13px;
  font-weight: 500;
}

.item-desc {
  font-size: 12px;
  color: var(--text-muted);
}

.item-controls {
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

.mode-chip {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.4px;
  text-transform: uppercase;
  color: var(--text-muted);
  background: var(--bg-tertiary);
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 1px 7px;
  cursor: help;
}

/* Toggle visuals come from the global .toggle-btn styles in style.css.
   Do not re-position the thumb here: mixing scoped transform rules with
   the global left-based ones pushes the thumb outside the track. */
.toggle-btn {
  flex-shrink: 0;
}

code {
  font-family: var(--font-mono);
  font-size: 12px;
  background: var(--bg-tertiary);
  padding: 1px 5px;
  border-radius: 3px;
}
</style>
