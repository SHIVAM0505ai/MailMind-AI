import { useEffect, useState } from 'react'
import {
  Inbox, Star, Send, FileText, Trash2, Search,
  Settings, Sparkles, Menu, Mail, RefreshCw,
  AlertCircle, Brain, ListChecks, MessageSquare,
  AlertTriangle, ArrowLeft
} from 'lucide-react'

interface Email {
  id: string
  thread_id: string
  sender: string
  recipient: string
  subject: string
  date: string
  snippet: string
}

interface FullEmail extends Email {
  body: string
}

type Folder = 'INBOX' | 'STARRED' | 'SENT' | 'DRAFT' | 'TRASH'
type AIAction = 'summarize' | 'extract' | 'reply' | 'priority'

const folders: {
  id: Folder
  name: string
  icon: typeof Inbox
}[] = [
  { id: 'INBOX', name: 'Inbox', icon: Inbox },
  { id: 'STARRED', name: 'Starred', icon: Star },
  { id: 'SENT', name: 'Sent', icon: Send },
  { id: 'DRAFT', name: 'Drafts', icon: FileText },
  { id: 'TRASH', name: 'Trash', icon: Trash2 }
]

function getSenderName(sender: string) {
  const match = sender.match(/^(.+?)\s*<.*>$/)
  return match ? match[1].replace(/"/g, '') : sender
}

function formatDate(date: string) {
  const parsed = new Date(date)

  if (Number.isNaN(parsed.getTime())) return date

  return parsed.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function App() {
  const [folder, setFolder] = useState<Folder>('INBOX')
  const [emails, setEmails] = useState<Email[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [fullEmail, setFullEmail] = useState<FullEmail | null>(null)
  const [search, setSearch] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(true)

  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [backendStatus, setBackendStatus] = useState('Checking...')
  const [error, setError] = useState('')
  const [detailError, setDetailError] = useState('')

  const [aiAction, setAiAction] = useState<AIAction | null>(null)
  const [aiResult, setAiResult] = useState('')
  const [aiError, setAiError] = useState('')

  const currentEmail = emails.find(email => email.id === selected)

  async function fetchEmails(targetFolder: Folder = folder) {
    try {
      setLoading(true)
      setError('')
      setSelected(null)
      setFullEmail(null)
      setAiResult('')
      setAiError('')

      const response = await fetch(
        `http://localhost:8000/gmail/emails?limit=20&label=${targetFolder}`
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Unable to fetch emails.')
      }

      setEmails(data.emails || [])
      setBackendStatus('Connected')
      setSelected(data.emails?.[0]?.id || null)

    } catch (err) {
      setEmails([])
      setBackendStatus('Disconnected')
      setError(
        err instanceof Error ? err.message : 'Unable to connect to backend.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchEmails('INBOX')
  }, [])

  useEffect(() => {
    if (!selected) {
      setFullEmail(null)
      return
    }

    let cancelled = false

    async function fetchFullEmail() {
      try {
        setDetailLoading(true)
        setDetailError('')
        setFullEmail(null)
        setAiResult('')
        setAiError('')

        const response = await fetch(
          `http://localhost:8000/gmail/emails/${encodeURIComponent(selected!)}`
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.detail || 'Unable to open email.')
        }

        if (!cancelled) {
          setFullEmail(data.email)
        }

      } catch (err) {
        if (!cancelled) {
          setDetailError(
            err instanceof Error ? err.message : 'Unable to load email.'
          )
        }
      } finally {
        if (!cancelled) {
          setDetailLoading(false)
        }
      }
    }

    fetchFullEmail()

    return () => {
      cancelled = true
    }
  }, [selected])

  async function runAI(action: AIAction) {
    if (!fullEmail) return

    try {
      setAiAction(action)
      setAiResult('')
      setAiError('')

      const response = await fetch('http://localhost:8000/gmail/ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          action,
          subject: fullEmail.subject,
          sender: fullEmail.sender,
          body: fullEmail.body
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'AI request failed.')
      }

      setAiResult(data.result)

    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'AI processing failed.'
      )
    } finally {
      setAiAction(null)
    }
  }

  const filteredEmails = emails.filter(email => {
    const query = search.toLowerCase()

    return (
      email.sender.toLowerCase().includes(query) ||
      email.subject.toLowerCase().includes(query) ||
      email.snippet.toLowerCase().includes(query)
    )
  })

  const folderName = folders.find(item => item.id === folder)?.name || 'Inbox'

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">

      {/* Header */}
      <header className="h-16 border-b border-slate-800 flex items-center px-5 gap-4">
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="text-slate-400 hover:text-white"
        >
          <Menu />
        </button>

        <div className="flex items-center gap-2 min-w-fit">
          <div className="h-9 w-9 rounded-xl bg-violet-600 flex items-center justify-center">
            <Mail size={20} />
          </div>

          <span className="text-xl font-bold">
            MailMind <span className="text-violet-400">AI</span>
          </span>
        </div>

        <div className="hidden md:flex flex-1 max-w-2xl items-center gap-3 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5">
          <Search size={18} className="text-slate-500" />

          <input
            value={search}
            onChange={event => setSearch(event.target.value)}
            className="bg-transparent outline-none w-full text-sm"
            placeholder="Search emails..."
          />
        </div>

        <button
          onClick={() => fetchEmails()}
          disabled={loading}
          className="ml-auto text-slate-400 hover:text-white disabled:opacity-50"
          title="Refresh"
        >
          <RefreshCw size={19} className={loading ? 'animate-spin' : ''} />
        </button>

        <button className="text-slate-400">
          <Settings />
        </button>

        <div className="h-9 w-9 rounded-full bg-violet-500 flex items-center justify-center font-semibold">
          S
        </div>
      </header>

      <div className="flex min-h-[calc(100vh-64px)]">

        {/* Sidebar */}
        {sidebarOpen && (
          <aside className="w-60 shrink-0 border-r border-slate-800 p-4">

            <div className="flex items-center justify-center gap-2 rounded-xl bg-violet-600 py-3 font-medium mb-7">
              <Mail size={18} />
              Gmail Connected
            </div>

            <p className="text-xs uppercase tracking-widest text-slate-500 mb-3 px-3">
              Workspace
            </p>

            <div className="space-y-1">
              {folders.map(item => {
                const Icon = item.icon
                const active = folder === item.id

                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setFolder(item.id)
                      fetchEmails(item.id)
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm transition ${
                      active
                        ? 'bg-violet-500/15 text-violet-300'
                        : 'text-slate-400 hover:bg-slate-900 hover:text-white'
                    }`}
                  >
                    <Icon size={18} />
                    {item.name}
                    {active && (
                      <span className="ml-auto text-xs">
                        {emails.length}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            <div className="mt-9 rounded-xl bg-violet-500/10 border border-violet-500/20 p-4">
              <Sparkles className="text-violet-400 mb-3" size={22} />

              <p className="font-semibold text-sm mb-1">
                AI-powered inbox
              </p>

              <p className="text-xs text-slate-400 leading-relaxed">
                Summarize, analyze and draft email replies using AI.
              </p>
            </div>

            <div className="mt-5 px-3 text-xs text-slate-500">
              Backend: {backendStatus}
            </div>
          </aside>
        )}

        {/* Main area */}
        <main className="flex-1 min-w-0 p-5 lg:p-7">

          <div className="flex items-center justify-between mb-7">
            <div>
              <h1 className="text-2xl font-bold">{folderName}</h1>
              <p className="text-sm text-slate-500 mt-1">
                Manage and understand your emails with AI.
              </p>
            </div>

            <button
              onClick={() => fetchEmails()}
              disabled={loading}
              className="text-sm flex items-center gap-2 text-slate-400 border border-slate-800 rounded-lg px-3 py-2"
            >
              <RefreshCw size={14} />
              Refresh
            </button>
          </div>

          {error && (
            <div className="mb-5 p-4 rounded-xl border border-red-500/30 bg-red-500/10 text-red-300 text-sm flex gap-3">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_390px] gap-5">

            {/* Email list */}
            <section className="border border-slate-800 rounded-2xl overflow-hidden">

              <div className="p-4 border-b border-slate-800 flex items-center justify-between">
                <span className="font-semibold text-sm">
                  {folderName} conversations
                </span>

                <span className="text-xs text-slate-500">
                  {emails.length} emails
                </span>
              </div>

              {loading ? (
                <div className="p-10 text-center text-slate-400">
                  <RefreshCw className="animate-spin mx-auto mb-3" />
                  Loading emails...
                </div>
              ) : filteredEmails.length === 0 ? (
                <div className="p-10 text-center text-slate-500">
                  No emails found in this folder.
                </div>
              ) : (
                filteredEmails.map(email => (
                  <button
                    key={email.id}
                    onClick={() => setSelected(email.id)}
                    className={`w-full text-left p-4 border-b border-slate-800/70 hover:bg-slate-900/80 ${
                      selected === email.id ? 'bg-violet-500/10' : ''
                    }`}
                  >
                    <div className="flex justify-between gap-2">
                      <span className="text-sm font-semibold text-white truncate">
                        {getSenderName(email.sender)}
                      </span>

                      <span className="text-xs text-slate-500 shrink-0">
                        {formatDate(email.date)}
                      </span>
                    </div>

                    <p className="text-sm mt-2 text-slate-200 truncate">
                      {email.subject}
                    </p>

                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                      {email.snippet}
                    </p>
                  </button>
                ))
              )}
            </section>

            {/* Email details and AI */}
            <section className="border border-slate-800 rounded-2xl p-5 min-w-0">

              <div className="flex items-center gap-2 mb-5">
                <div className="h-9 w-9 rounded-lg bg-violet-500/15 flex items-center justify-center">
                  <Sparkles size={19} className="text-violet-400" />
                </div>

                <div>
                  <h2 className="font-semibold text-sm">
                    MailMind Assistant
                  </h2>
                  <p className="text-xs text-emerald-400">
                    AI workspace
                  </p>
                </div>
              </div>

              {!currentEmail ? (
                <div className="text-center py-12 text-sm text-slate-500">
                  Select an email to view its content.
                </div>
              ) : (
                <>
                  <div className="rounded-xl bg-slate-900 p-4 mb-4">
                    <p className="text-xs text-violet-400 font-semibold mb-2">
                      SELECTED EMAIL
                    </p>

                    <h3 className="text-sm font-semibold break-words">
                      {currentEmail.subject}
                    </h3>

                    <p className="text-xs text-slate-500 mt-3 break-words">
                      From: {currentEmail.sender}
                    </p>

                    <p className="text-xs text-slate-500 mt-2 break-words">
                      To: {currentEmail.recipient}
                    </p>

                    <p className="text-xs text-slate-500 mt-2">
                      {formatDate(currentEmail.date)}
                    </p>

                    <div className="border-t border-slate-800 mt-4 pt-4">
                      <p className="text-xs text-violet-400 font-semibold mb-3">
                        EMAIL CONTENT
                      </p>

                      {detailLoading ? (
                        <p className="text-xs text-slate-400">
                          Loading email...
                        </p>
                      ) : detailError ? (
                        <p className="text-xs text-red-400">
                          {detailError}
                        </p>
                      ) : (
                        <div className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap break-words max-h-72 overflow-y-auto">
                          {fullEmail?.body || 'No email content available.'}
                        </div>
                      )}
                    </div>
                  </div>

                  <h3 className="text-sm font-semibold mb-3">
                    AI tools
                  </h3>

                  <div className="space-y-2">
                    <button
                      onClick={() => runAI('summarize')}
                      disabled={!fullEmail || detailLoading || !!aiAction}
                      className="w-full flex items-center gap-3 text-left text-xs p-3 rounded-lg border border-slate-800 hover:bg-violet-500/10 disabled:opacity-40"
                    >
                      <Brain size={17} className="text-violet-400" />
                      Summarize email
                    </button>

                    <button
                      onClick={() => runAI('extract')}
                      disabled={!fullEmail || detailLoading || !!aiAction}
                      className="w-full flex items-center gap-3 text-left text-xs p-3 rounded-lg border border-slate-800 hover:bg-violet-500/10 disabled:opacity-40"
                    >
                      <ListChecks size={17} className="text-violet-400" />
                      Extract important details
                    </button>

                    <button
                      onClick={() => runAI('reply')}
                      disabled={!fullEmail || detailLoading || !!aiAction}
                      className="w-full flex items-center gap-3 text-left text-xs p-3 rounded-lg border border-slate-800 hover:bg-violet-500/10 disabled:opacity-40"
                    >
                      <MessageSquare size={17} className="text-violet-400" />
                      Draft professional reply
                    </button>

                    <button
                      onClick={() => runAI('priority')}
                      disabled={!fullEmail || detailLoading || !!aiAction}
                      className="w-full flex items-center gap-3 text-left text-xs p-3 rounded-lg border border-slate-800 hover:bg-violet-500/10 disabled:opacity-40"
                    >
                      <AlertTriangle size={17} className="text-violet-400" />
                      Analyze email priority
                    </button>
                  </div>

                  {aiAction && (
                    <div className="mt-4 text-xs text-violet-300 flex items-center gap-2">
                      <RefreshCw size={14} className="animate-spin" />
                      AI is processing your email...
                    </div>
                  )}

                  {aiError && (
                    <div className="mt-4 rounded-lg bg-red-500/10 border border-red-500/20 p-3 text-xs text-red-300">
                      {aiError}
                    </div>
                  )}

                  {aiResult && (
                    <div className="mt-4 rounded-xl bg-violet-500/10 border border-violet-500/20 p-4">
                      <div className="flex items-center justify-between mb-3">
                        <p className="text-xs font-semibold text-violet-300">
                          AI RESULT
                        </p>

                        <button
                          onClick={() => navigator.clipboard.writeText(aiResult)}
                          className="text-xs text-slate-400 hover:text-white"
                        >
                          Copy
                        </button>
                      </div>

                      <div className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap break-words">
                        {aiResult}
                      </div>
                    </div>
                  )}

                  <p className="text-xs text-slate-600 mt-5">
                    AI-generated suggestions should be reviewed before use.
                  </p>
                </>
              )}
            </section>

          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Gmail integration
            </span>

            <span>•</span>

            <span className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${
                backendStatus === 'Connected'
                  ? 'bg-emerald-400'
                  : 'bg-red-400'
              }`} />
              Backend: {backendStatus}
            </span>

            <span>•</span>
            <span>AI email assistant</span>
          </div>

        </main>
      </div>
    </div>
  )
}

export default App