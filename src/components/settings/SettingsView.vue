<script setup>
import { ref } from 'vue'
import PromptsPanel from './PromptsPanel.vue'
import ToolsPanel from './ToolsPanel.vue'
import InterfacesPanel from './InterfacesPanel.vue'
import ProfilesPanel from './ProfilesPanel.vue'
import ModesPanel from './ModesPanel.vue'
import ScheduledTasksPanel from './ScheduledTasksPanel.vue'
import LLMPanel from './LLMPanel.vue'
import TtsPanel from './TtsPanel.vue'
import SttPanel from './SttPanel.vue'
import ExtensionsPanel from './ExtensionsPanel.vue'
import SkillsPanel from './SkillsPanel.vue'
import ProviderSettingsPanel from './ProviderSettingsPanel.vue'
import ContextManagementPanel from './ContextManagementPanel.vue'
import PermissionsPanel from './PermissionsPanel.vue'
import InterfaceSettingsPanel from './InterfaceSettingsPanel.vue'

const props = defineProps({
  initialTab: { type: String, default: 'tools' },
})

const activeTab = ref(props.initialTab)
const modesPanel = ref(null)

const tabs = [
  { key: 'llm', label: 'LLM' },
  { key: 'secondary-llm', label: 'Secondary LLM' },
  { key: 'embedding', label: 'Embedding' },
  { key: 'memory', label: 'Long Term Memory' },
  { key: 'rag', label: 'Documents & RAG' },
  { key: 'image-generation', label: 'Image Generation' },
  { key: 'websearch', label: 'Web Search' },
  { key: 'context', label: 'Context Management' },
  { key: 'interface-settings', label: 'Interface Settings' },
  { key: 'tools', label: 'Tools' },
  { key: 'prompts', label: 'Prompts' },
  { key: 'tts', label: 'TTS' },
  { key: 'stt', label: 'STT' },
  { key: 'extensions', label: 'Extensions' },
  { key: 'skills', label: 'Skills' },
  { key: 'interfaces', label: 'External Interfaces' },
  { key: 'permissions', label: 'Permissions' },
  { key: 'profiles', label: 'Profiles' },
  { key: 'modes', label: 'Modes' },
  { key: 'tasks', label: 'Scheduled Tasks' },
]

function selectTab(tab) {
  if (
    activeTab.value === 'modes' &&
    tab !== 'modes' &&
    modesPanel.value &&
    !modesPanel.value.confirmDiscard()
  ) return
  activeTab.value = tab
}
</script>

<template>
  <div class="settings-view">
    <div class="settings-header">
      <router-link :to="{ name: 'chat' }" class="back-link">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
        Back to Chat
      </router-link>
      <h2>Settings</h2>
    </div>
    <div class="settings-body">
      <nav class="settings-tabs">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          class="tab-btn"
          :class="{ active: activeTab === tab.key }"
          @click="selectTab(tab.key)"
        >
          {{ tab.label }}
        </button>
      </nav>
      <div class="settings-panel">
        <LLMPanel v-if="activeTab === 'llm'" />
        <ProviderSettingsPanel
          v-if="activeTab === 'secondary-llm'"
          category="secondary-llm"
          title="Secondary LLM"
          description="Configure the model used for background tasks such as memory updates, chat naming, and optional vision routing."
          enable-label="Use a secondary language model"
        />
        <ProviderSettingsPanel
          v-if="activeTab === 'embedding'"
          category="embedding"
          title="Embedding"
          description="Choose how text is converted into vectors for long-term memory and document retrieval. Changing this may require re-indexing."
        />
        <ProviderSettingsPanel
          v-if="activeTab === 'memory'"
          category="memory"
          title="Long Term Memory"
          description="Retain useful information from older conversations and make it available in future chats."
          enable-label="Enable long-term memory"
        />
        <ProviderSettingsPanel
          v-if="activeTab === 'rag'"
          category="rag"
          title="Local Documents and RAG"
          description="Index local document folders and retrieve relevant passages for assistant responses."
          enable-label="Enable indexed document retrieval"
        />
        <ProviderSettingsPanel
          v-if="activeTab === 'image-generation'"
          category="image-generation"
          title="Image Generation"
          description="Choose and configure the engine used to generate images."
        />
        <ProviderSettingsPanel
          v-if="activeTab === 'websearch'"
          category="websearch"
          title="Web Search"
          description="Configure the search provider used for current information from the web."
          enable-label="Enable web search"
        />
        <ContextManagementPanel v-if="activeTab === 'context'" />
        <InterfaceSettingsPanel v-if="activeTab === 'interface-settings'" />
        <ToolsPanel v-if="activeTab === 'tools'" />
        <PromptsPanel v-if="activeTab === 'prompts'" />
        <TtsPanel v-if="activeTab === 'tts'" />
        <SttPanel v-if="activeTab === 'stt'" />
        <ExtensionsPanel v-if="activeTab === 'extensions'" />
        <SkillsPanel v-if="activeTab === 'skills'" />
        <InterfacesPanel v-if="activeTab === 'interfaces'" />
        <PermissionsPanel v-if="activeTab === 'permissions'" />
        <ProfilesPanel v-if="activeTab === 'profiles'" />
        <ModesPanel v-if="activeTab === 'modes'" ref="modesPanel" />
        <ScheduledTasksPanel v-if="activeTab === 'tasks'" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.settings-view {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.settings-header {
  padding: 12px 20px;
  border-bottom: 1px solid var(--border);
  background: var(--bg-secondary);
  display: flex;
  align-items: center;
  gap: 16px;
}

.back-link {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--text-muted);
  font-size: 13px;
}

.back-link:hover {
  color: var(--accent);
}

.settings-header h2 {
  font-size: 16px;
  font-weight: 600;
}

.settings-body {
  flex: 1;
  display: flex;
  overflow: hidden;
}

.settings-tabs {
  width: 200px;
  background: var(--bg-secondary);
  border-right: 1px solid var(--border);
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow-y: auto;
}

.tab-btn {
  text-align: left;
  padding: 8px 12px;
  border-radius: var(--radius);
  color: var(--text-secondary);
  font-size: 13px;
  transition: all 0.15s;
}

.tab-btn:hover {
  background: var(--bg-tertiary);
  color: var(--text-primary);
}

.tab-btn.active {
  background: var(--accent-dim);
  color: var(--accent);
}

.settings-panel {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}

@media (max-width: 768px) {
  .settings-body {
    flex-direction: column;
  }
  .settings-tabs {
    width: 100%;
    flex-direction: row;
    overflow-x: auto;
    border-right: none;
    border-bottom: 1px solid var(--border);
  }
  .tab-btn {
    white-space: nowrap;
  }
}
</style>
