import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider, createTheme, CssBaseline, Tooltip, Snackbar, Alert } from '@mui/material'
import { motion, AnimatePresence } from 'framer-motion'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis } from 'recharts'
import {
  Activity,
  Bell,
  Check,
  CircleHelp,
  Clock,
  Eye,
  Gauge,
  Globe,
  Loader2,
  Moon,
  Package,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  TrendingDown,
  Zap
} from 'lucide-react'
import './styles.css'

const API = import.meta.env.VITE_API_BASE || 'http://localhost:8000/api'

const currency = (n, c = 'PKR') =>
  n == null
    ? '—'
    : new Intl.NumberFormat('en-PK', {
        style: 'currency',
        currency: c,
        maximumFractionDigits: 0
      }).format(Number(n))

const shortDate = (date) =>
  new Date(date).toLocaleString('en', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })

function App() {
  const [mode, setMode] = useState(localStorage.getItem('pw-theme') || 'system')
  const [systemDark, setSystemDark] = useState(
    window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true
  )
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [checking, setChecking] = useState(false)
  const [page, setPage] = useState('Overview')
  const [dialog, setDialog] = useState(false)
  const [url, setUrl] = useState('')
  const [target, setTarget] = useState('')
  const [selected, setSelected] = useState(null)
  const [history, setHistory] = useState([])
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState({ open: false, text: '', severity: 'success' })
  const [health, setHealth] = useState({ status: 'checking', llm_configured: false })

  const dark = mode === 'dark' || (mode === 'system' && systemDark)

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: dark ? 'dark' : 'light',
          primary: { main: dark ? '#8b7cff' : '#6555d8' },
          secondary: { main: '#15b8a6' },
          background: {
            default: dark ? '#0a0d16' : '#f5f6fb',
            paper: dark ? '#111522' : '#ffffff'
          },
          text: {
            primary: dark ? '#eef0ff' : '#182033',
            secondary: dark ? '#98a1b7' : '#697386'
          }
        },
        typography: {
          fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif',
          button: { textTransform: 'none', fontWeight: 700 }
        },
        shape: { borderRadius: 14 },
        components: {
          MuiButton: {
            styleOverrides: {
              root: { borderRadius: 12, fontWeight: 700 }
            }
          },
          MuiCard: {
            styleOverrides: {
              root: { backgroundImage: 'none' }
            }
          }
        }
      }),
    [dark]
  )

  useEffect(() => {
    const m = window.matchMedia('(prefers-color-scheme: dark)')
    const f = () => setSystemDark(m.matches)
    m.addEventListener?.('change', f)
    return () => m.removeEventListener?.('change', f)
  }, [])

  useEffect(() => {
    localStorage.setItem('pw-theme', mode)
  }, [mode])

  const toast = (text, severity = 'success') => setNotice({ open: true, text, severity })

  async function refresh() {
    setLoading(true)
    try {
      const [p, h] = await Promise.all([
        fetch(`${API}/products`),
        fetch(`${API}/health`)
      ])
      if (!p.ok) throw new Error('API response error')
      setProducts(await p.json())
      if (h.ok) setHealth(await h.json())
    } catch (e) {
      setHealth(prev => ({ ...prev, status: 'offline' }))
      toast('API connection unavailable. Start the backend at localhost:8000.', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  async function addWatch(e) {
    e.preventDefault()
    if (!url.trim() || !target) return
    setChecking(true)
    try {
      const r = await fetch(`${API}/watch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url.trim(),
          target_price: Number(target),
          currency: 'PKR'
        })
      })
      const data = await r.json()
      if (!r.ok) throw new Error(data.detail || 'Could not check this product')
      toast(
        data.alert
          ? 'Target reached! Alert condition matched.'
          : `${data.status}: first check completed.`
      )
      setDialog(false)
      setUrl('')
      setTarget('')
      await refresh()
      if (data.product_id) selectProduct(data.product_id)
    } catch (e) {
      toast(e.message, 'error')
    } finally {
      setChecking(false)
    }
  }

  async function selectProduct(id) {
    setSelected(id)
    try {
      const r = await fetch(`${API}/products/${id}/history`)
      if (r.ok) setHistory(await r.json())
    } catch {
      setHistory([])
    }
  }

  async function checkOne(id) {
    setChecking(true)
    try {
      const r = await fetch(`${API}/products/${id}/check`, { method: 'POST' })
      const d = await r.json()
      if (!r.ok) throw new Error(d.detail || 'Check failed')
      toast(
        d.alert
          ? 'Target price hit — alert triggered.'
          : `Check complete: ${d.status}`
      )
      await refresh()
      await selectProduct(id)
    } catch (e) {
      toast(e.message, 'error')
    } finally {
      setChecking(false)
    }
  }

  async function deleteOne(id) {
    try {
      const r = await fetch(`${API}/products/${id}`, { method: 'DELETE' })
      if (!r.ok) throw new Error('Delete failed')
      toast('Product removed from watchlist')
      if (selected === id) {
        setSelected(null)
        setHistory([])
      }
      refresh()
    } catch (e) {
      toast(e.message, 'error')
    }
  }

  function navigate(destination) {
    setPage(destination)
    if (destination === 'Overview') {
      setSelected(null)
      setHistory([])
      refresh()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else if (destination === 'Tracked products') {
      setPage('Overview')
      setTimeout(() => {
        document.getElementById('tracked-products')?.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        })
      }, 100)
    }
  }

  const visible = products.filter(
    p =>
      (p.name || '').toLowerCase().includes(search.toLowerCase()) ||
      (p.url || '').toLowerCase().includes(search.toLowerCase())
  )

  const reached = products.filter(
    p => p.current_price != null && p.current_price <= p.target_price
  ).length

  const selectedProduct = products.find(p => p.id === selected)

  const chartData = history
    .slice()
    .reverse()
    .map(c => ({ date: shortDate(c.checked_at), price: Number(c.price) }))
    .filter(c => Number.isFinite(c.price))

  const ThemeIcon = dark ? Sun : Moon

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <div className={`app-shell ${dark ? 'dark' : 'light'}`}>
        <motion.aside
          className="sidebar"
          initial={{ x: -22, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.35 }}
        >
          <div className="brand">
            <div className="brand-mark">
              <Sparkles size={19} />
            </div>
            <div>
              <b>Price Watchdog</b>
              <small>AI price intelligence</small>
            </div>
          </div>

          <div className="side-label">WORKSPACE</div>

          <div
            className={`nav-item ${page === 'Overview' ? 'active' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => navigate('Overview')}
            onKeyDown={e => e.key === 'Enter' && navigate('Overview')}
          >
            <Gauge size={18} /> Overview <span className="nav-dot" />
          </div>

          <div
            className={`nav-item ${page === 'Tracked products' ? 'active' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => navigate('Tracked products')}
            onKeyDown={e => e.key === 'Enter' && navigate('Tracked products')}
          >
            <Package size={18} /> Tracked products
            <span className="nav-count">{products.length}</span>
          </div>

          <div
            className={`nav-item ${page === 'Activity center' ? 'active' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => navigate('Activity center')}
            onKeyDown={e => e.key === 'Enter' && navigate('Activity center')}
          >
            <Activity size={18} /> Activity center
          </div>

          <div className="sidebar-bottom">
            <div className="mini-agent">
              <div className="agent-icon">
                <Sparkles size={17} />
              </div>
              <div>
                <b>Watchdog agent</b>
                <span className="agent-status">
                  <i /> {health.status === 'offline' ? 'Backend offline' : 'Ready to monitor'}
                </span>
              </div>
            </div>
          </div>

          <div
            className={`nav-item subtle ${page === 'Help & guide' ? 'active' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => navigate('Help & guide')}
            onKeyDown={e => e.key === 'Enter' && navigate('Help & guide')}
          >
            <CircleHelp size={18} /> Help &amp; guide
          </div>

          <div
            className={`nav-item subtle ${page === 'Settings' ? 'active' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => navigate('Settings')}
            onKeyDown={e => e.key === 'Enter' && navigate('Settings')}
          >
            <Settings size={18} /> Settings
          </div>
        </motion.aside>

        <main className="main-area">
          <header className="topbar">
            <div className="crumbs">
              <span>Workspace</span>
              <span className="crumb-slash">/</span>
              <strong>{page}</strong>
            </div>

            <div className="top-actions">
              <div className="connection">
                <span className={`connection-dot ${health.status === 'offline' ? 'off' : ''}`} />
                {health.status === 'offline' ? 'Offline' : 'Connected'}
              </div>

              <Tooltip title={`Theme: ${mode}`}>
                <button
                  className="icon-btn"
                  onClick={() =>
                    setMode(mode === 'light' ? 'dark' : mode === 'dark' ? 'system' : 'light')
                  }
                  aria-label="Switch theme"
                >
                  <ThemeIcon size={18} />
                </button>
              </Tooltip>

              <button className="avatar">TB</button>
            </div>
          </header>

          <section className="content">
            {page === 'Settings' ? (
              <div className="settings-page">
                <div className="welcome-row">
                  <div>
                    <div className="eyebrow">APP PREFERENCES</div>
                    <h1>Settings</h1>
                    <p>Manage the app appearance and refresh your watchdog data.</p>
                  </div>
                </div>

                <div className="panel" style={{ padding: 24, marginTop: 20 }}>
                  <h3>Appearance</h3>
                  <p>Choose how Price Watchdog looks.</p>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
                    {['system', 'light', 'dark'].map(option => (
                      <button
                        key={option}
                        className={mode === option ? 'primary-btn small' : 'outline-btn'}
                        onClick={() => setMode(option)}
                      >
                        {option.charAt(0).toUpperCase() + option.slice(1)}
                      </button>
                    ))}
                  </div>

                  <div style={{ marginTop: 28 }}>
                    <h3>Backend connection</h3>
                    <p>
                      Status:{' '}
                      <b>
                        {health.status === 'offline'
                          ? 'Offline'
                          : health.status === 'checking'
                          ? 'Checking…'
                          : 'Connected'}
                      </b>
                    </p>
                    <button className="refresh-btn" onClick={refresh} disabled={loading}>
                      <RefreshCw size={15} className={loading ? 'spin' : ''} />
                      Test connection / Refresh data
                    </button>
                  </div>

                  <div style={{ marginTop: 28 }}>
                    <h3>About</h3>
                    <p>
                      Price Watchdog monitors product prices and compares them with your target
                      price. It does not purchase products.
                    </p>
                  </div>

                  <button
                    className="primary-btn"
                    style={{ marginTop: 20 }}
                    onClick={() => navigate('Overview')}
                  >
                    <Gauge size={16} /> Back to Home
                  </button>
                </div>
              </div>
            ) : page === 'Help & guide' ? (
              <div className="settings-page">
                <div className="welcome-row">
                  <div>
                    <div className="eyebrow">QUICK GUIDE</div>
                    <h1>Help &amp; guide</h1>
                    <p>How to use Price Watchdog.</p>
                  </div>
                </div>

                <div className="panel" style={{ padding: 24, marginTop: 20 }}>
                  <h3>Start tracking</h3>
                  <p>
                    Click <b>Track a product</b>, paste a product page URL, set your target price
                    in PKR, and start monitoring.
                  </p>

                  <h3>Check prices</h3>
                  <p>
                    Use <b>Check now</b> on a product card to run a fresh price check. <b>History</b>{' '}
                    opens its recorded price history.
                  </p>

                  <h3>Settings</h3>
                  <p>
                    Open Settings to change theme or refresh the backend connection. Use the Overview
                    item in the sidebar to return to Home.
                  </p>

                  <button
                    className="primary-btn"
                    style={{ marginTop: 18 }}
                    onClick={() => navigate('Overview')}
                  >
                    <Gauge size={16} /> Back to Home
                  </button>
                </div>
              </div>
            ) : page === 'Activity center' ? (
              <div className="settings-page">
                <div className="welcome-row">
                  <div>
                    <div className="eyebrow">AGENT STATUS</div>
                    <h1>Activity center</h1>
                    <p>Current monitoring services and their status.</p>
                  </div>
                </div>

                <div className="panel" style={{ padding: 24, marginTop: 20 }}>
                  <div className="activity-list">
                    <ActivityRow
                      icon={<ShieldCheck size={15} />}
                      title="Validator"
                      desc="Checks product URL reachability"
                      status={health.status === 'offline' ? 'Offline' : 'Ready'}
                      color="violet"
                    />
                    <ActivityRow
                      icon={<Sparkles size={15} />}
                      title="Extractor"
                      desc="Semantic price extraction"
                      status={health.llm_configured ? 'Gemini enabled' : 'Fallback'}
                      color="blue"
                    />
                    <ActivityRow
                      icon={<TrendingDown size={15} />}
                      title="Analyst"
                      desc="Target comparison & alert logic"
                      status="Ready"
                      color="green"
                    />
                    <ActivityRow
                      icon={<Bell size={15} />}
                      title="Notifier"
                      desc="Alert on target-price hit"
                      status="Console"
                      color="orange"
                    />
                  </div>

                  <button
                    className="primary-btn"
                    style={{ marginTop: 18 }}
                    onClick={() => navigate('Overview')}
                  >
                    <Gauge size={16} /> Back to Home
                  </button>
                </div>
              </div>
            ) : (
              <>
                <motion.div
                  className="welcome-row"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <div>
                    <div className="eyebrow">
                      <span className="eyebrow-badge">
                        <Sparkles size={13} />
                      </span>
                      SMART PRICE TRACKING
                    </div>
                    <h1>
                      Your shopping, <span className="gradient-text">on autopilot.</span>
                    </h1>
                    <p>Keep an eye on prices while you get on with your day.</p>
                  </div>
                </motion.div>

                <motion.div
                  className="hero-card"
                  initial={{ opacity: 0, scale: 0.985 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.08 }}
                >
                  <div className="hero-orb orb-one" />
                  <div className="hero-orb orb-two" />

                  <div className="hero-left">
                    <div className="hero-chip">
                      <Zap size={13} /> AUTONOMOUS AGENT <span className="pulse-dot" />
                    </div>
                    <h2>
                      Never miss the
                      <br />
                      <em>right price.</em>
                    </h2>
                    <p>
                      AI watches your products, understands their real price and lets you know when a
                      deal is worth it.
                    </p>
                    <button className="primary-btn" onClick={() => setDialog(true)}>
                      <Plus size={17} /> Track a product
                    </button>
                  </div>

                  <div className="hero-visual">
                    <div className="scan-ring ring-a" />
                    <div className="scan-ring ring-b" />
                    <div className="floating-tag tag-price">
                      <span>PRICE DETECTED</span>
                      <b>Rs. 84,990</b>
                      <small>
                        <TrendingDown size={12} /> Price just dropped
                      </small>
                    </div>
                    <div className="floating-tag tag-target">
                      <span>YOUR TARGET</span>
                      <b>Rs. 89,000</b>
                      <small className="target-met">
                        <Check size={12} /> Target reached
                      </small>
                    </div>
                    <div className="center-globe">
                      <Globe size={43} />
                      <span className="globe-spark spark-a" />
                      <span className="globe-spark spark-b" />
                    </div>
                    <div className="mini-wave">
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                </motion.div>

                <div className="stats-grid">
                  <StatCard
                    label="WATCHING"
                    value={products.length}
                    note="Products tracked"
                    icon={<Eye size={17} />}
                    tone="violet"
                  />
                  <StatCard
                    label="TARGET HITS"
                    value={reached}
                    note="Price goals reached"
                    icon={<Bell size={17} />}
                    tone="green"
                  />
                  <StatCard
                    label="DEALS FOUND"
                    value={reached}
                    note="Ready to shop"
                    icon={<TrendingDown size={17} />}
                    tone="blue"
                  />
                  <StatCard
                    label="TRACKER STATUS"
                    value={health.status === 'offline' ? 'Offline' : 'Active'}
                    note={health.llm_configured ? 'Gemini connected' : 'LLM fallback mode'}
                    icon={<Activity size={17} />}
                    tone="orange"
                    status
                  />
                </div>

                <div className="section-head" id="tracked-products">
                  <div>
                    <h3>Tracked products</h3>
                    <p>Your watchlist at a glance</p>
                  </div>
                  <div className="section-actions">
                    <div className="search-box">
                      <Search size={16} />
                      <input
                        placeholder="Search products"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                      />
                    </div>
                    <button className="refresh-btn" onClick={refresh} disabled={loading}>
                      <RefreshCw size={15} className={loading ? 'spin' : ''} /> Refresh
                    </button>
                    <button className="primary-btn small" onClick={() => setDialog(true)}>
                      <Plus size={15} /> Add product
                    </button>
                  </div>
                </div>

                {loading ? (
                  <div className="product-grid">
                    <SkeletonCard />
                    <SkeletonCard />
                    <SkeletonCard />
                  </div>
                ) : visible.length === 0 ? (
                  <motion.div
                    className="empty-state"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                  >
                    <div className="empty-icon">
                      <Package size={26} />
                    </div>
                    <h4>
                      {products.length === 0
                        ? 'Your watchlist is waiting.'
                        : 'No matching products found.'}
                    </h4>
                    <p>Add your first product URL to let the agent start watching its price.</p>
                    <button className="primary-btn" onClick={() => setDialog(true)}>
                      <Plus size={16} /> Add your first product
                    </button>
                  </motion.div>
                ) : (
                  <div className="product-grid">
                    {visible.map((p, i) => (
                      <ProductCard
                        key={p.id}
                        product={p}
                        index={i}
                        selected={selected === p.id}
                        onSelect={() => selectProduct(p.id)}
                        onCheck={() => checkOne(p.id)}
                        onDelete={() => deleteOne(p.id)}
                        busy={checking}
                      />
                    ))}
                  </div>
                )}

                <div className="lower-grid">
                  <div className="panel chart-panel">
                    <div className="panel-head">
                      <div>
                        <h3>Price history</h3>
                        <p>
                          {selectedProduct
                            ? selectedProduct.name
                            : 'Select a product to view its trend'}
                        </p>
                      </div>
                      <div className="chart-badge">
                        <span /> Historical
                      </div>
                    </div>

                    {selectedProduct && chartData.length > 0 ? (
                      <div className="chart-wrap">
                        <ResponsiveContainer width="100%" height={240}>
                          <AreaChart
                            data={chartData}
                            margin={{ left: 4, right: 6, top: 15, bottom: 4 }}
                          >
                            <defs>
                              <linearGradient id="priceGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#7b69f8" stopOpacity={0.27} />
                                <stop offset="95%" stopColor="#7b69f8" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid
                              strokeDasharray="3 5"
                              vertical={false}
                              stroke={dark ? '#252b3c' : '#e9ebf2'}
                            />
                            <XAxis
                              dataKey="date"
                              tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <YAxis
                              tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                              axisLine={false}
                              tickLine={false}
                              width={65}
                            />
                            <ChartTooltip
                              contentStyle={{
                                background: theme.palette.background.paper,
                                borderColor: theme.palette.divider,
                                borderRadius: 10
                              }}
                              formatter={v => currency(v, selectedProduct.currency || 'PKR')}
                            />
                            <Area
                              type="monotone"
                              dataKey="price"
                              stroke="#7b69f8"
                              strokeWidth={2.5}
                              fill="url(#priceGradient)"
                              activeDot={{ r: 5 }}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <div className="chart-empty">
                        <Activity size={24} />
                        <span>
                          {selectedProduct
                            ? 'No history recorded yet. Run a check to start the chart.'
                            : 'Pick a tracked product above to see its price timeline.'}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="panel activity-panel">
                    <div className="panel-head">
                      <div>
                        <h3>Agent activity</h3>
                        <p>Recent monitoring operations</p>
                      </div>
                      <span className="activity-live">
                        <i /> Live
                      </span>
                    </div>
                    <div className="activity-list">
                      <ActivityRow
                        icon={<ShieldCheck size={15} />}
                        title="Validator"
                        desc="Checks product URL reachability"
                        status={health.status === 'offline' ? 'Offline' : 'Ready'}
                        color="violet"
                      />
                      <ActivityRow
                        icon={<Sparkles size={15} />}
                        title="Extractor"
                        desc="Semantic price extraction"
                        status={health.llm_configured ? 'Gemini enabled' : 'Fallback'}
                        color="blue"
                      />
                      <ActivityRow
                        icon={<TrendingDown size={15} />}
                        title="Analyst"
                        desc="Target comparison & alert logic"
                        status="Ready"
                        color="green"
                      />
                      <ActivityRow
                        icon={<Bell size={15} />}
                        title="Notifier"
                        desc="Alert on target-price hit"
                        status="Console"
                        color="orange"
                      />
                    </div>
                  </div>
                </div>

                <footer className="footer">
                  <span>
                    Price Watchdog <span>·</span> Built to shop smarter
                  </span>
                  <span>
                    ReAct workflow <b>●</b>{' '}
                    {health.llm_configured ? 'Gemini Flash' : 'Fallback extraction'}
                  </span>
                </footer>
              </>
            )}
          </section>
        </main>

        <AnimatePresence>
          {dialog && (
            <AddModal
              onClose={() => setDialog(false)}
              onSubmit={addWatch}
              url={url}
              setUrl={setUrl}
              target={target}
              setTarget={setTarget}
              checking={checking}
            />
          )}
        </AnimatePresence>

        <Snackbar
          open={notice.open}
          autoHideDuration={4500}
          onClose={() => setNotice(n => ({ ...n, open: false }))}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        >
          <Alert
            severity={notice.severity}
            variant="filled"
            onClose={() => setNotice(n => ({ ...n, open: false }))}
          >
            {notice.text}
          </Alert>
        </Snackbar>
      </div>
    </ThemeProvider>
  )
}

function StatCard({ label, value, note, icon, tone, status }) {
  return (
    <motion.div
      className="stat-card"
      whileHover={{ y: -3 }}
      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
    >
      <div className="stat-top">
        <span>{label}</span>
        <div className={`stat-icon ${tone}`}>{icon}</div>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-note">
        {status && <span className={`status-indicator ${value === 'Active' ? '' : 'muted'}`} />}
        {note}
      </div>
    </motion.div>
  )
}

function ProductCard({ product, index, selected, onSelect, onCheck, onDelete, busy }) {
  const current = product.current_price
  const reached = current != null && current <= product.target_price
  const percent =
    current != null && product.target_price > 0
      ? ((product.target_price - current) / product.target_price) * 100
      : null

  const hostname = (() => {
    try {
      return new URL(product.url).hostname.replace(/^www\./, '')
    } catch {
      return product.url || 'Product'
    }
  })()

  return (
    <motion.div
      className={`product-card ${selected ? 'selected' : ''}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      whileHover={{ y: -3 }}
    >
      <div className="product-top">
        <div className="store-mark">{hostname.slice(0, 2).toUpperCase()}</div>
        <div className="product-meta">
          <div className="product-site">{hostname}</div>
          <div className="product-title" title={product.name}>
            {product.name || 'Product'}
          </div>
        </div>
        <button className="tiny-action" onClick={onDelete} title="Remove product">
          <Trash2 size={15} />
        </button>
      </div>

      <div className="price-row">
        <div>
          <div className="price-label">CURRENT PRICE</div>
          <div className="current-price">{currency(current, product.currency || 'PKR')}</div>
        </div>
        <div className={`target-chip ${reached ? 'hit' : ''}`}>
          {reached ? <Check size={13} /> : <Clock size={13} />}
          {reached ? 'Target hit' : 'Target'}
        </div>
      </div>

      <div className="price-info">
        <span>
          Target <b>{currency(product.target_price, product.currency || 'PKR')}</b>
        </span>
        {percent != null && (
          <span className={reached ? 'positive' : 'negative'}>
            {reached
              ? `-${Math.abs(percent).toFixed(1)}% below target`
              : `${Math.abs(percent).toFixed(1)}% to target`}
          </span>
        )}
      </div>

      <div className="product-actions">
        <button className="outline-btn" onClick={onSelect}>
          <Eye size={15} /> History
        </button>
        <button className="primary-btn small" onClick={onCheck} disabled={busy}>
          <RefreshCw size={14} className={busy ? 'spin' : ''} /> Check now
        </button>
      </div>
    </motion.div>
  )
}

function ActivityRow({ icon, title, desc, status, color }) {
  return (
    <div className="activity-row">
      <div className={`activity-icon ${color}`}>{icon}</div>
      <div className="activity-copy">
        <b>{title}</b>
        <small>{desc}</small>
      </div>
      <span className="activity-status">{status}</span>
    </div>
  )
}

function SkeletonCard() {
  return (
    <div className="product-card skeleton">
      <span />
      <span />
      <span />
      <span />
    </div>
  )
}

function AddModal({ onClose, onSubmit, url, setUrl, target, setTarget, checking }) {
  return (
    <motion.div
      className="modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={e => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        className="modal"
        initial={{ y: 22, opacity: 0, scale: 0.97 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 15, opacity: 0 }}
      >
        <button className="modal-close" onClick={onClose}>
          ×
        </button>

        <div className="modal-icon">
          <Sparkles size={22} />
        </div>
        <div className="modal-kicker">ADD TO YOUR WATCHLIST</div>
        <h2>Let the agent watch it.</h2>
        <p>Paste the product link and choose the price you want to pay. We'll check it right now.</p>

        <form onSubmit={onSubmit}>
          <label>Product page URL</label>
          <input
            autoFocus
            type="url"
            required
            placeholder="https://www.priceoye.pk/..."
            value={url}
            onChange={e => setUrl(e.target.value)}
          />

          <label>
            Target price <small>(PKR)</small>
          </label>
          <div className="target-input">
            <span>Rs.</span>
            <input
              type="number"
              min="1"
              step="1"
              required
              placeholder="e.g. 85000"
              value={target}
              onChange={e => setTarget(e.target.value)}
            />
          </div>

          <div className="modal-tip">
            <ShieldCheck size={15} /> We'll validate the link before extracting price data.
          </div>

          <button className="primary-btn modal-submit" type="submit" disabled={checking}>
            {checking ? (
              <>
                <Loader2 size={17} className="spin" /> Agents working…
              </>
            ) : (
              <>
                <Sparkles size={16} /> Start price tracking
              </>
            )}
          </button>
        </form>
      </motion.div>
    </motion.div>
  )
}

createRoot(document.getElementById('root')).render(<App />)