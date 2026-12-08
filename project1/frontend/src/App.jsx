import { useState, useEffect } from 'react'
import {
  LayoutDashboard,
  Globe,
  ChartNoAxesCombined,
  Settings,
  Network,
  FileText,
  Link,
  Layers,
  Trophy,
  Search,
  Bell,
  Play,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react'

import api from './services/api'
import { getCrawlGraph } from './services/graphService'
import GraphVisualization from './components/GraphVisualization'

import './App.css'

function App() {
  const [activeMenu, setActiveMenu] = useState('Overview')

  // Form crawling
  const [url, setUrl] = useState('')
  const [depth, setDepth] = useState(2)
  const [maxPages, setMaxPages] = useState(50)

  // Graph
  const [jobId, setJobId] = useState('7')
  const [graphData, setGraphData] = useState(null)

  // Loading dan pesan
  const [crawlLoading, setCrawlLoading] = useState(false)
  const [graphLoading, setGraphLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [graphMessage, setGraphMessage] = useState('')
  const [crawlStatus, setCrawlStatus] = useState('idle')
  const [showCompletionPopup, setShowCompletionPopup] = useState(false)

  // Memantau status crawling setiap 2 detik
  useEffect(() => {
    if (crawlStatus !== 'running' || !jobId) return

    const checkCrawlStatus = async () => {
      try {
        const response = await api.get(`/crawl/${jobId}`)
        const status = response.data.status?.toLowerCase()

        if (status === 'completed') {
          setCrawlStatus('completed')
          setShowCompletionPopup(true)
        } else if (status === 'failed') {
          setCrawlStatus('failed')
          setMessage('Crawling gagal diproses oleh server.')
        }
      } catch (error) {
        console.error('Gagal memeriksa status crawling:', error)
      }
    }

    checkCrawlStatus()

    const interval = setInterval(checkCrawlStatus, 2000)

    return () => clearInterval(interval)
  }, [crawlStatus, jobId])

  // Memulai crawling
  const handleStartCrawl = async (e) => {
    e.preventDefault()

    setMessage('')

    let parsedUrl

    try {
      parsedUrl = new URL(url)
    } catch {
      setMessage('Masukkan URL yang valid, contoh: https://example.com')
      return
    }

    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      setMessage('Gunakan URL HTTP atau HTTPS.')
      return
    }

    if (depth < 1 || depth > 10) {
      setMessage('Crawl depth harus antara 1 sampai 10.')
      return
    }

    if (maxPages < 1 || maxPages > 1000) {
      setMessage('Maximum pages harus antara 1 sampai 1000.')
      return
    }

    try {
      setCrawlLoading(true)

      const response = await api.post('/crawl/start', {
        seed_url: parsedUrl.href,
        max_depth: depth,
        max_pages: maxPages,
      })

      const newJobId = response.data.id

      setJobId(String(newJobId))
      setCrawlStatus('running')
      setShowCompletionPopup(false)

      setMessage(
        `Crawling berhasil dimulai dengan Job ID: ${newJobId}.`
      )

      setGraphData(null)
      setGraphMessage('')
    } catch (error) {
      const errorMessage =
        error.response?.data?.detail ||
        error.message ||
        'Terjadi kesalahan saat memulai crawling.'

      setMessage(`Gagal memulai crawling: ${errorMessage}`)
    } finally {
      setCrawlLoading(false)
    }
  }

  // Mengambil data graph dari backend

  // Mengambil graph dan memastikan PageRank sudah dihitung
  const handleLoadGraph = async (e) => {
    e.preventDefault()

    setGraphMessage('')
    setGraphData(null)

    const currentJobId = Number(jobId)

    if (!Number.isInteger(currentJobId) || currentJobId < 1) {
      setGraphMessage('Masukkan Job ID berupa angka yang valid.')
      return
    }

    try {
      setGraphLoading(true)

      // 1. Periksa status crawling
      const statusResponse = await api.get(
        `/crawl/${currentJobId}`
      )

      const status = statusResponse.data.status

      if (status !== 'completed') {
        setGraphMessage(
          `Crawling belum selesai. Status saat ini: ${status}`
        )
        return
      }

      // 2. Hitung PageRank
      await api.post(
        `/crawl/${currentJobId}/pagerank`
      )

      // 3. Ambil graph terbaru setelah PageRank dihitung
      const data = await getCrawlGraph(currentJobId)

      setGraphData(data)

      setGraphMessage(
        `Berhasil! PageRank dihitung untuk ${data.total_nodes} halaman dan ${data.total_edges} hubungan.`
      )

    } catch (error) {
      console.error('Graph / PageRank Error:', error)

      const errorMessage =
        error.response?.data?.detail ||
        error.message ||
        'Terjadi kesalahan saat memproses PageRank.'

      setGraphMessage(`Gagal: ${errorMessage}`)

    } finally {
      setGraphLoading(false)
    }
  }

  const stats = [
    {
      title: 'Total Pages',
      value: graphData?.total_nodes ?? 0,
      icon: FileText,
    },
    {
      title: 'Total Links',
      value: graphData?.total_edges ?? 0,
      icon: Link,
    },
    {
      title: 'Crawl Depth',
      value: depth,
      icon: Layers,
    },
    {
      title: 'Ranked Pages',
      value: graphData
        ? graphData.nodes.filter(
          (node) =>
            node.rank !== null &&
            node.rank !== undefined
        ).length
        : 0,
      icon: Trophy,
    },
  ]

  return (
    <div className="app-container">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Network size={23} />
          </div>

          <div>
            <h2>PageRank</h2>
            <span>Explorer System</span>
          </div>
        </div>

        <div className="nav-label">MENU UTAMA</div>

        <nav className="navigation">
          {[
            { name: 'Overview', icon: LayoutDashboard },
            { name: 'Web Crawler', icon: Globe },
            { name: 'PageRank Analysis', icon: ChartNoAxesCombined },
          ].map((item) => {
            const Icon = item.icon

            return (
              <button
                key={item.name}
                className={`nav-item ${activeMenu === item.name ? 'active' : ''
                  }`}
                onClick={() => setActiveMenu(item.name)}
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </button>
            )
          })}
        </nav>

        <div className="sidebar-bottom">
          <button className="nav-item">
            <Settings size={19} />
            <span>Settings</span>
          </button>

          <div className="version">
            Web Crawling & PageRank v1.0
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <h1>{activeMenu}</h1>
            <p>Web Crawling and PageRank Analysis System</p>
          </div>

          <div className="topbar-right">
            <Bell size={20} />
            <div className="user-avatar">AD</div>
          </div>
        </header>

        <section className="content">
          <div className="welcome-section">
            <div>
              <h2>Welcome to PageRank Explorer</h2>
              <p>
                Monitor website crawling and analyze page importance
                through the PageRank algorithm.
              </p>
            </div>
          </div>

          {/* Statistik */}
          <div className="stats-grid">
            {stats.map((stat) => {
              const Icon = stat.icon

              return (
                <div className="stat-card" key={stat.title}>
                  <div className="stat-icon blue">
                    <Icon size={22} />
                  </div>

                  <div>
                    <p>{stat.title}</p>
                    <h3>{stat.value}</h3>
                    <span>
                      {graphData ? 'Data dari crawling' : 'Belum ada data'}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Form Crawling */}
          {(activeMenu === 'Overview' ||
            activeMenu === 'Web Crawler') && (
              <section className="crawler-card">
                <div className="section-heading">
                  <div>
                    <h3>
                      <Globe size={20} />
                      Start New Crawling
                    </h3>

                    <p>
                      Masukkan alamat website yang ingin dianalisis.
                    </p>
                  </div>

                  <span className="status-badge">Ready</span>
                </div>

                <form onSubmit={handleStartCrawl}>
                  <div className="form-group">
                    <label htmlFor="website-url">
                      Target Website URL
                    </label>

                    <div className="url-input-wrapper">
                      <Search size={19} />

                      <input
                        id="website-url"
                        type="text"
                        placeholder="https://example.com"
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="config-grid">
                    <div className="form-group">
                      <label htmlFor="depth">Crawl Depth</label>

                      <input
                        id="depth"
                        type="number"
                        min="1"
                        max="10"
                        value={depth}
                        onChange={(e) =>
                          setDepth(Number(e.target.value))
                        }
                      />
                    </div>

                    <div className="form-group">
                      <label htmlFor="max-pages">
                        Maximum Pages
                      </label>

                      <input
                        id="max-pages"
                        type="number"
                        min="1"
                        max="1000"
                        value={maxPages}
                        onChange={(e) =>
                          setMaxPages(Number(e.target.value))
                        }
                      />
                    </div>
                  </div>

                  <button
                    className="start-button"
                    type="submit"
                    disabled={crawlLoading}
                  >
                    <Play size={18} />

                    {crawlLoading
                      ? 'Memulai Crawling...'
                      : 'Start Crawling'}
                  </button>

                  {message && (
                    <div className="form-message">
                      {message}
                    </div>
                  )}
                </form>
              </section>
            )}

          {/* Graph Visualization */}
          {(activeMenu === 'Overview' ||
            activeMenu === 'PageRank Analysis') && (
              <section className="panel graph-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Network Visualization</h3>
                    <p>
                      Visualisasi hubungan antarhalaman website
                    </p>
                  </div>

                  <Network size={21} />
                </div>

                <form
                  onSubmit={handleLoadGraph}
                  className="graph-control"
                >
                  <div className="form-group job-id-group">
                    <label htmlFor="job-id">Crawl Job ID</label>

                    <input
                      id="job-id"
                      className="job-id-input"
                      type="number"
                      min="1"
                      value={jobId}
                      onChange={(e) => setJobId(e.target.value)}
                      placeholder="Contoh: 7"
                    />

                    {crawlStatus === 'running' && (
                      <div className="crawl-running">
                        <RefreshCw size={17} className="loading-spinner" />
                        <span>Crawling in Progress...</span>
                      </div>
                    )}

                    {crawlStatus === 'completed' && (
                      <div className="crawl-completed">
                        <CheckCircle2 size={17} />
                        <span>Crawling Completed</span>
                      </div>
                    )}
                  </div>

                  <button
                    className="start-button"
                    type="submit"
                    disabled={graphLoading}
                  >
                    <RefreshCw size={17} />

                    {graphLoading
                      ? 'Memuat Graph...'
                      : 'Tampilkan Graph'}
                  </button>
                </form>

                {graphMessage && (
                  <div className="form-message">
                    {graphMessage}
                  </div>
                )}

                {graphData ? (
                  <>
                    <GraphVisualization graphData={graphData} />

                    <div className="graph-summary">
                      <span>
                        Total Nodes: <strong>{graphData.total_nodes}</strong>
                      </span>

                      <span>
                        Total Edges: <strong>{graphData.total_edges}</strong>
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="empty-graph">
                    <Network size={38} />

                    <h4>No Network Data Yet</h4>

                    <p>
                      Masukkan Job ID dan klik Tampilkan Graph
                      untuk melihat visualisasi jaringan.
                    </p>
                  </div>
                )}
              </section>
            )}

          {/* Recent Crawling */}
          {activeMenu === 'Overview' && (
            <section className="panel recent-panel">
              <div className="panel-heading">
                <div>
                  <h3>Recent Crawling</h3>
                  <p>Riwayat proses crawling terbaru</p>
                </div>
              </div>

              <div className="empty-activity">
                <Globe size={30} />
                <p>
                  Riwayat crawling akan ditampilkan pada
                  pengembangan berikutnya.
                </p>
              </div>
            </section>
          )}

          <footer className="footer">
            Web Crawling & PageRank Analysis System
          </footer>
        </section>
      </main>

      {showCompletionPopup && (
        <div className="completion-overlay">
          <div className="completion-popup">
            <div className="completion-icon">
              <CheckCircle2 size={48} />
            </div>

            <h2>Crawling Completed!</h2>

            <p>
              Proses crawling berhasil diselesaikan.
              Seluruh data halaman website telah berhasil dikumpulkan.
            </p>

            <div className="completion-job-id">
              Job ID: <strong>{jobId}</strong>
            </div>

            <button
              className="completion-button"
              onClick={() => setShowCompletionPopup(false)}
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default App