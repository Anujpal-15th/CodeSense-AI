import axios from 'axios'
import { getUserId } from '../lib/userId'
import { API_BASE_URL } from '../lib/apiBase'
import { llmHeaders } from '../lib/llmSettings'

const api = axios.create({
  baseURL: API_BASE_URL,
})

// See analysisApi.js - same reasoning. Executions aren't persisted/scoped
// today, but the header travels alongside every request so it's already
// there once execution history exists.
api.interceptors.request.use(async (config) => {
  config.headers['X-User-Id'] = await getUserId()
  // User's own AI key (Settings page), if set. Execution needs it too: Run
  // may ask the AI to build an entry point for snippets without main().
  Object.assign(config.headers, llmHeaders())
  return config
})

export async function submitExecution(sourceCode, language = 'java') {
  const { data } = await api.post('/executions', { sourceCode, language })
  return data
}

// Lightweight list for the History page - id/language/outcome/step count/date
// plus a truncated code preview. Full record (incl. the trace) is fetched
// per-row via getExecutionHistoryById when a card is opened.
export async function getExecutionHistorySummaries() {
  const { data } = await api.get('/executions/summary')
  return data
}

export async function getExecutionHistoryById(id) {
  const { data } = await api.get(`/executions/${id}`)
  return data
}

export default api
