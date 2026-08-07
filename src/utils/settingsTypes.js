/**
 * Map a backend extra-setting type string to a renderer branch key.
 *
 * Backend handlers expose settings as dicts whose `type` field can be either
 * the lowercase Newelle kind ("entry", "toggle", ...) or, for some legacy
 * providers, the ExtraSettings class name ("EntrySetting", ...). This helper
 * normalises both forms to a single canonical key understood by the schema-
 * driven settings renderer shared across the LLM, TTS, STT and Extensions
 * panels.
 *
 * @returns {"entry"|"toggle"|"combo"|"spin"|"range"|"multiline"|null}
 */
export function getSettingType(s) {
  if (s.type === 'EntrySetting' || s.type === 'entry') return 'entry'
  if (s.type === 'ToggleSetting' || s.type === 'toggle') return 'toggle'
  if (s.type === 'ComboSetting' || s.type === 'combo') return 'combo'
  if (s.type === 'SpinSetting' || s.type === 'spin') return 'spin'
  if (s.type === 'ScaleSetting' || s.type === 'range') return 'range'
  if (s.type === 'MultilineEntrySetting' || s.type === 'multilineentry') return 'multiline'
  return null
}
