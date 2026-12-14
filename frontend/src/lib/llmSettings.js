// "Bring your own key": the user's AI provider/key/model live ONLY in this
// browser's localStorage and are sent as headers on each request. The backend
// uses them for that one call and never stores them.
// Keep PROVIDERS in sync with backend ByokLlmClient.PROVIDERS.

import { API_BASE_URL } from './apiBase'

export const PROVIDERS = [
  { id: 'groq', label: 'Groq (free tier)', defaultModel: 'openai/gpt-oss-120b', keyUrl: 'https://console.groq.com/keys' },
  { id: 'gemini', label: 'Google Gemini (free tier)', defaultModel: 'gemini-flash-lite-latest', keyUrl: 'https://aistudio.google.com/apikey' },
  { id: 'openrouter', label: 'OpenRouter', defaultModel: 'openrouter/auto', keyUrl: 'https://openrouter.ai/keys' },
  { id: 'openai', label: 'OpenAI', defaultModel: 'gpt-4o-mini', keyUrl: 'https://platform.openai.com/api-keys' },
  { id: 'anthropic', label: 'Anthropic (Claude)', defaultModel: 'claude-haiku-5-5', keyUrl: 'https://console.anthropic.com/settings/keys' },
]

const STORAGE_KEY = 'codesense.llm'

export function loadLlmSettings() {
  try {
    const parsed = JSON.parse(window.localStorage?.getItem(STORAGE_KEY) || 'null')
    if (parsed && PROVIDERS.some((p) => p.id === parsed.provider)) return parsed
  } catch {
    // corrupt/unavailable storage - treat as not set
  }
  return { provider: 'groq', apiKey: '', model: '' }
}

export function saveLlmSettings({ provider, apiKey, model }) {
  window.localStorage?.setItem(
    STORAGE_KEY,
    JSON.stringify({ provider, apiKey: apiKey.trim(), model: model.trim() }),
  )
}

export function clearLlmSettings() {
  window.localStorage?.removeItem(STORAGE_KEY)
}

// Same wording as the backend's ByokLlmClient.NO_KEY_MESSAGE.
export const NO_KEY_MESSAGE =
  'No AI key set. Open Settings and add your own API key (e.g. a free Groq key) to use AI features.'

export function hasLlmKey() {
  return Boolean(loadLlmSettings().apiKey)
}

/**
 * Checks a provider/key/model (the form's current values, saved or not) with
 * one tiny call through the backend. Resolves to null when the key works,
 * else to a readable error message.
 */
export async function testLlmKey({ provider, apiKey, model }) {
  const headers = { 'X-LLM-Provider': provider, 'X-LLM-Key': apiKey.trim() }
  if (model.trim()) headers['X-LLM-Model'] = model.trim()
  try {
    const res = await fetch(`${API_BASE_URL}/llm/test`, { method: 'POST', headers })
    if (res.ok) return null
    const body = await res.json().catch(() => null)
    return body?.error || `Check failed (HTTP ${res.status}).`
  } catch {
    return 'Could not reach the CodeSense server. Try again in a moment.'
  }
}

/** Headers to attach to API requests; empty when no key is set. */
export function llmHeaders() {
  const { provider, apiKey, model } = loadLlmSettings()
  if (!apiKey) return {}
  const headers = { 'X-LLM-Provider': provider, 'X-LLM-Key': apiKey }
  if (model) headers['X-LLM-Model'] = model
  return headers
}
