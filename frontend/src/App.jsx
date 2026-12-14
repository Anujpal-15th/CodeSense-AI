import { Suspense, lazy } from 'react'
import { NavLink, Outlet, Route, Routes } from 'react-router-dom'
import LandingPage from './pages/LandingPage'
import ErrorBoundary from './components/ErrorBoundary'
import { navLinkClass } from './lib/navLinkClass'

// Landing stays in the main bundle (first paint); the rest load on demand so
// visitors to the landing page don't download the editor and visualizer.
const AnalysisDetailPage = lazy(() => import('./pages/AnalysisDetailPage'))
const ExecutionHistoryLoaderPage = lazy(() => import('./pages/ExecutionHistoryLoaderPage'))
const HistoryPage = lazy(() => import('./pages/HistoryPage'))
const WorkspacePage = lazy(() => import('./pages/WorkspacePage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

function PageLoading() {
  return <p className="p-6 font-mono text-sm text-ink-soft">Loading…</p>
}

function AppShell() {
  return (
    <div className="flex h-screen flex-col bg-paper text-ink">
      <nav className="shrink-0 border-b border-line bg-paper-raised px-6 py-3">
        <div className="mx-auto flex max-w-[1800px] items-center justify-between">
          <NavLink to="/" className="flex items-center gap-2 font-mono text-lg font-bold">
            <span className="h-2 w-2 rounded-full bg-approve" />
            codesense
          </NavLink>
          <div className="flex flex-wrap items-center gap-x-2">
            <NavLink to="/analyze" className={navLinkClass}>
              Workspace
            </NavLink>
            <NavLink to="/history" className={navLinkClass}>
              History
            </NavLink>
            <NavLink to="/settings" className={navLinkClass}>
              Settings
            </NavLink>
          </div>
        </div>
      </nav>

      <main className="min-h-0 flex-1">
        <Suspense fallback={<PageLoading />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}

function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoading />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        {/* Workspace is a full-viewport LeetCode-style layout with its own top bar. */}
        <Route path="/analyze" element={<WorkspacePage />} />
        <Route element={<AppShell />}>
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/history/:id" element={<AnalysisDetailPage />} />
          <Route path="/history/executions/:id" element={<ExecutionHistoryLoaderPage />} />
        </Route>
      </Routes>
      </Suspense>
    </ErrorBoundary>
  )
}

export default App
