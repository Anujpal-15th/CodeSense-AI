import { useState } from 'react'
import { PROVIDERS, clearLlmSettings, loadLlmSettings, saveLlmSettings, testLlmKey } from '../lib/llmSettings'

const inputClass =
  'w-full rounded-lg border border-line bg-paper-raised px-3 py-2 font-mono text-sm text-ink placeholder:text-ink-soft focus:border-primary focus:outline-none'

export default function SettingsPage() {
  const initial = loadLlmSettings()
  const [provider, setProvider] = useState(initial.provider)
  const [apiKey, setApiKey] = useState(initial.apiKey)
  const [model, setModel] = useState(initial.model)
  const [showKey, setShowKey] = useState(false)
  const [status, setStatus] = useState('')
  const [testing, setTesting] = useState(false)

  const current = PROVIDERS.find((p) => p.id === provider) ?? PROVIDERS[0]

  function handleSave(e) {
    e.preventDefault()
    if (!apiKey.trim()) {
      setStatus('Paste an API key first.')
      return
    }
    saveLlmSettings({ provider, apiKey, model })
    setStatus('Saved in this browser. Try Submit in the Workspace.')
  }

  async function handleTest() {
    if (!apiKey.trim()) {
      setStatus('Paste an API key first.')
      return
    }
    setTesting(true)
    setStatus('Testing your key…')
    const error = await testLlmKey({ provider, apiKey, model })
    setTesting(false)
    setStatus(error ? `✗ ${error}` : '✓ Your key works. Click Save to use it.')
  }

  function handleClear() {
    clearLlmSettings()
    setApiKey('')
    setModel('')
    setStatus('Key removed from this browser.')
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-xl px-6 py-10">
        <h1 className="font-mono text-2xl font-bold text-ink">Settings</h1>
        <p className="mt-2 text-sm text-ink-soft">
          CodeSense doesn&apos;t include AI. To use AI analysis, add your own API key. It&apos;s stored only in this
          browser and sent with your requests over HTTPS. The server uses it for that request and never saves it.
          Run and Visualize work without a key.
        </p>

        <form onSubmit={handleSave} className="mt-8 space-y-5 rounded-xl border border-line bg-paper-raised p-6">
          <div>
            <label htmlFor="llm-provider" className="mb-1 block font-mono text-sm font-semibold text-ink">
              AI provider
            </label>
            <select
              id="llm-provider"
              value={provider}
              onChange={(e) => {
                setProvider(e.target.value)
                setStatus('')
              }}
              className={inputClass}
            >
              {PROVIDERS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            <a
              href={current.keyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-block text-xs text-primary hover:text-primary-hover"
            >
              Get a {current.label.replace(/ \(.*\)/, '')} API key ↗
            </a>
          </div>

          <div>
            <label htmlFor="llm-key" className="mb-1 block font-mono text-sm font-semibold text-ink">
              API key
            </label>
            <div className="flex gap-2">
              <input
                id="llm-key"
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value)
                  setStatus('')
                }}
                placeholder="Paste your key"
                autoComplete="off"
                spellCheck={false}
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                className="shrink-0 rounded-lg border border-line px-3 font-mono text-xs text-ink-soft hover:text-ink"
              >
                {showKey ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="llm-model" className="mb-1 block font-mono text-sm font-semibold text-ink">
              Model <span className="font-normal text-ink-soft">(optional)</span>
            </label>
            <input
              id="llm-model"
              type="text"
              value={model}
              onChange={(e) => {
                setModel(e.target.value)
                setStatus('')
              }}
              placeholder={`Default: ${current.defaultModel}`}
              spellCheck={false}
              className={inputClass}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="rounded-lg bg-primary px-4 py-2 font-mono text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Save
            </button>
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="whitespace-nowrap rounded-lg border border-line px-4 py-2 font-mono text-sm text-ink hover:border-primary disabled:opacity-50"
            >
              {testing ? 'Testing…' : 'Test key'}
            </button>
            <button
              type="button"
              onClick={handleClear}
              className="whitespace-nowrap rounded-lg border border-line px-4 py-2 font-mono text-sm text-ink-soft hover:text-ink"
            >
              Remove key
            </button>
          </div>
          {status && (
            <p role="status" className="text-sm text-ink">
              {status}
            </p>
          )}
        </form>
      </div>
    </div>
  )
}
