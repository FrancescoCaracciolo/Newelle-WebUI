import { registerBlockWidget } from './registry'
import JsonToolFence from './builtins/JsonToolFence.vue'
import ImageBlock from './builtins/ImageBlock.vue'
import { parseToolPayload } from '../utils/messageParsing'

export { registerBlockWidget, resolveBlockWidget } from './registry'

/**
 * JSON fences that encode a tool invocation render as ToolCallBlock; otherwise fall back to a normal code block.
 * Register more widgets from your own module: import { registerBlockWidget } from '@/blockWidgets/registry'
 */
registerBlockWidget({
  id: 'json-tool-fence',
  priority: 20,
  match(lang, code) {
    const l = (lang || '').toLowerCase()
    if (l !== 'json' && l !== '') return false
    try {
      const parsed = JSON.parse(code.trim())
      return parseToolPayload(parsed) !== null
    } catch {
      return false
    }
  },
  component: JsonToolFence,
})

/**
 * ```image``` and ```video``` fences render inline media. Local filesystem
 * paths are resolved through the per-chat, allow-listed image endpoint, so
 * only images referenced within the chat are shown. The component falls back
 * to a code block when no chat context is available.
 */
registerBlockWidget({
  id: 'image-block',
  priority: 30,
  match(lang) {
    const l = (lang || '').toLowerCase()
    return l === 'image' || l === 'video'
  },
  component: ImageBlock,
})
