
import { useMemo, useRef, useState } from 'react'
import CytoscapeComponent from 'react-cytoscapejs'

import {
    Maximize2,
    RefreshCw,
    Network,
    X,
    ExternalLink,
    MousePointer2,
} from 'lucide-react'

import './GraphVisualization.css'

const GraphVisualization = ({ graphData }) => {
    const cyRef = useRef(null)

    const [selectedNode, setSelectedNode] = useState(null)
    const [viewMode, setViewMode] = useState('top10')

    // =====================================
    // 1. DATA AWAL
    // =====================================

    const nodes = graphData?.nodes || []
    const edges = graphData?.edges || []

    // =====================================
    // IDENTIFIKASI CRAWL DEPTH
    // =====================================

    // =====================================
    // DEBUG CRAWL DEPTH
    // =====================================

    console.log('GRAPH DATA:', graphData)

    console.table(
        nodes.map((node) => ({
            id: node.id,
            title: node.title,
            url: node.url,
            depth: node.depth,
            crawl_depth: node.crawl_depth,
            crawlDepth: node.crawlDepth,
        }))
    )

    const getNodeDepth = (node) => {
        const rawDepth =
            node.depth ??
            node.crawl_depth ??
            node.crawlDepth

        if (
            rawDepth === null ||
            rawDepth === undefined ||
            rawDepth === ''
        ) {
            return null
        }

        const depth = Number(rawDepth)

        return Number.isInteger(depth) && depth >= 0
            ? depth
            : null
    }

    const getDepthStyle = (depth) => {
        const styles = {
            0: {
                color: '#FF2BD6',
                className: 'depth-0',
                label: 'Depth 0 - Seed URL',
            },
            1: {
                color: '#00F5FF',
                className: 'depth-1',
                label: 'Depth 1',
            },
            2: {
                color: '#C6FF00',
                className: 'depth-2',
                label: 'Depth 2',
            },
        }

        return styles[depth] || {
            color: '#A855F7',
            className: 'depth-unknown',
            label: 'Unknown Depth',
        }
    }


    // =====================================
    // 2. SORTING PAGERANK
    // =====================================

    const sortedNodes = useMemo(() => {
        return [...nodes].sort((a, b) => {
            const scoreA = Number(a.pagerank)
            const scoreB = Number(b.pagerank)

            return (
                (Number.isFinite(scoreB) ? scoreB : 0) -
                (Number.isFinite(scoreA) ? scoreA : 0)
            )
        })
    }, [nodes])

    // =====================================
    // 3. FILTER NODE
    // =====================================

    const visibleNodes = useMemo(() => {
        if (viewMode === 'top10') {
            return sortedNodes.slice(0, 10)
        }

        if (viewMode === 'top20') {
            return sortedNodes.slice(0, 20)
        }

        return sortedNodes
    }, [sortedNodes, viewMode])

    // =====================================
    // 4. FILTER EDGE
    // =====================================

    const visibleEdges = useMemo(() => {
        const visibleIds = new Set(
            visibleNodes.map((node) => String(node.id))
        )

        return edges.filter((edge) => {
            return (
                visibleIds.has(String(edge.source)) &&
                visibleIds.has(String(edge.target))
            )
        })
    }, [edges, visibleNodes])


    // =====================================
    // 5. MEMBUAT GRAPH ELEMENTS
    // =====================================

    const elements = useMemo(() => {
        if (!visibleNodes.length) return []

        const topIds = new Set(
            visibleNodes
                .slice(0, 3)
                .map((node) => String(node.id))
        )

        const values = visibleNodes.map((node) =>
            Math.max(0, Number(node.pagerank) || 0)
        )

        const max = Math.max(...values)
        const min = Math.min(...values)

        const nodeElements = visibleNodes.map((node, index) => {
            const value = values[index]

            const normalized =
                max === min
                    ? 0.5
                    : (value - min) / (max - min)

            // Ukuran tetap berdasarkan PageRank
            const size = 32 + normalized * 27

            // Warna berdasarkan Crawl Depth
            const depth = getNodeDepth(node)
            const depthStyle = getDepthStyle(depth)

            const title =
                node.title || node.url || String(node.id)

            let nodeClass = depthStyle.className

            if (topIds.has(String(node.id))) {
                nodeClass += ' top-node'
            }

            return {
                data: {
                    id: String(node.id),
                    label: title,
                    title,
                    url: node.url,
                    pagerank: value,
                    rank: node.rank,
                    depth,
                    depthLabel: depthStyle.label,
                    size,
                    color: depthStyle.color,
                },
                classes: nodeClass,
            }
        })

        const edgeElements = visibleEdges.map((edge, index) => ({
            data: {
                id: `edge-${index}`,
                source: String(edge.source),
                target: String(edge.target),
            },
        }))

        return [...nodeElements, ...edgeElements]

    }, [visibleNodes, visibleEdges])


    // =====================================
    // 6. GRAPH LAYOUT
    // =====================================

    const layout = {
        name: 'cose',
        animate: false,
        animationDuration: 800,
        animationEasing: 'ease-out',
        randomize: true,
        nodeRepulsion: 12000,
        idealEdgeLength: 125,
        edgeElasticity: 80,
        gravity: 0.3,
        componentSpacing: 150,
        nodeOverlap: 25,
        numIter: 1000,
        padding: 65,
        fit: true,
    }


    // =====================================
    // 7. GRAPH STYLING - CYBERPUNK
    // =====================================

    const stylesheet = [
        {
            selector: 'node',
            style: {
                width: 'data(size)',
                height: 'data(size)',

                'background-color': 'data(color)',
                'background-opacity': 0.95,

                'border-width': 2,
                'border-color': 'data(color)',
                'border-opacity': 0.9,

                'shadow-blur': 18,
                'shadow-color': 'data(color)',
                'shadow-opacity': 0.65,
                'shadow-offset-x': 0,
                'shadow-offset-y': 0,

                label: '',
                'text-wrap': 'ellipsis',
                'text-max-width': 140,
                'font-size': 10,
                'font-family': 'Inter, sans-serif',
                'font-weight': 700,
                color: '#FFFFFF',

                'text-outline-width': 2,
                'text-outline-color': '#080B18',

                'text-background-color': '#15132A',
                'text-background-opacity': 0.95,
                'text-background-padding': 5,

                'text-valign': 'bottom',
                'text-halign': 'center',
                'text-margin-y': 11,

                'overlay-opacity': 0,
            },
        },

        // DEPTH 0 - NEON MAGENTA
        {
            selector: '.depth-0',
            style: {
                'background-color': '#FF2BD6',
                'border-color': '#FF8AE8',
                'shadow-color': '#FF2BD6',
                'shadow-blur': 24,
                'shadow-opacity': 0.9,
            },
        },

        // DEPTH 1 - ELECTRIC CYAN
        {
            selector: '.depth-1',
            style: {
                'background-color': '#00F5FF',
                'border-color': '#8CFFFF',
                'shadow-color': '#00F5FF',
                'shadow-blur': 20,
                'shadow-opacity': 0.8,
            },
        },

        // DEPTH 2 - CYBER LIME
        {
            selector: '.depth-2',
            style: {
                'background-color': '#C6FF00',
                'border-color': '#E4FF82',
                'shadow-color': '#C6FF00',
                'shadow-blur': 20,
                'shadow-opacity': 0.8,
            },
        },

        // UNKNOWN DEPTH
        {
            selector: '.depth-unknown',
            style: {
                'background-color': '#A855F7',
                'border-color': '#D8B4FE',
                'shadow-color': '#A855F7',
                'shadow-blur': 15,
                'shadow-opacity': 0.6,
            },
        },

        // TOP 3 PAGERANK
        {
            selector: '.top-node',
            style: {
                label: 'data(label)',
                'border-width': 3,
                'border-style': 'double',
                'border-color': '#FFFFFF',
                'border-opacity': 1,
            },
        },

        // SELECTED NODE
        {
            selector: '.is-selected',
            style: {
                label: 'data(label)',
                'border-width': 4,
                'border-color': '#FFFFFF',
                'border-opacity': 1,
                'background-opacity': 1,
                'shadow-blur': 35,
                'shadow-color': '#FFFFFF',
                'shadow-opacity': 0.9,
                'overlay-color': '#00F5FF',
                'overlay-opacity': 0.15,
                'overlay-padding': 12,
                'z-index': 10,
            },
        },

        // RELATED NODES
        {
            selector: '.is-related',
            style: {
                'border-width': 3,
                'border-color': '#FFFFFF',
                'border-opacity': 1,
            },
        },

        // NORMAL EDGES
        {
            selector: 'edge',
            style: {
                width: 1,
                'line-color': '#51416F',
                opacity: 0.35,
                'curve-style': 'bezier',
                'target-arrow-shape': 'none',
            },
        },

        // HIGHLIGHTED EDGES
        {
            selector: 'edge.is-highlighted',
            style: {
                width: 2.5,
                opacity: 1,
                'line-color': '#00F5FF',
                'target-arrow-shape': 'triangle',
                'target-arrow-color': '#00F5FF',
                'arrow-scale': 1,
                'z-index': 5,
            },
        },
    ]



    // =====================================
    // 8. GRAPH INTERACTION
    // =====================================

    const handleCy = (cy) => {
        cyRef.current = cy

        // Bersihkan event sebelumnya
        cy.off('tap')

        // EVENT KLIK NODE
        cy.on('tap', 'node', (event) => {

            const target = event.target

            console.log('NODE DIKLIK:', target.data())

            // Bersihkan seleksi sebelumnya
            cy.elements().removeClass(
                'is-selected is-related is-highlighted'
            )

            // Tandai node yang dipilih
            target.addClass('is-selected')

            // Tandai node yang terhubung
            target
                .closedNeighborhood()
                .nodes()
                .not(target)
                .addClass('is-related')

            // Tandai garis koneksi
            target
                .connectedEdges()
                .addClass('is-highlighted')

            // Simpan informasi node ke React State
            setSelectedNode({
                ...target.data()
            })

        })

        // EVENT KLIK AREA KOSONG
        cy.on('tap', (event) => {

            if (event.target === cy) {

                cy.elements().removeClass(
                    'is-selected is-related is-highlighted'
                )

                setSelectedNode(null)
            }

        })
    }


    // =====================================
    // 9. GRAPH CONTROLS
    // =====================================

    const handleFit = () => {
        cyRef.current?.fit(undefined, 55)
    }

    const handleReset = () => {
        const cy = cyRef.current

        setSelectedNode(null)

        if (cy) {
            cy.stop()

            cy.elements().removeClass(
                'is-selected is-related is-highlighted'
            )

            cy.layout({
                ...layout,
                animate: false,
            }).run()
        }
    }

    const handleViewMode = (mode) => {
        const cy = cyRef.current

        if (cy) {
            cy.stop()

            cy.elements().removeClass(
                'is-selected is-related is-highlighted'
            )
        }

        setSelectedNode(null)
        setViewMode(mode)
    }

    const handleSelectRankedNode = (node) => {
        const cy = cyRef.current

        if (!cy) return

        const target = cy.getElementById(String(node.id))

        if (!target || target.empty()) return

        cy.elements().removeClass(
            'is-selected is-related is-highlighted'
        )

        target.addClass('is-selected')

        target
            .closedNeighborhood()
            .nodes()
            .not(target)
            .addClass('is-related')

        target
            .connectedEdges()
            .addClass('is-highlighted')

        setSelectedNode({ ...target.data() })

        cy.animate({
            center: { eles: target },
            duration: 400,
        })
    }
    // =====================================
    // 10. EMPTY STATE
    // =====================================

    if (!nodes.length) {
        return (
            <div className="network-empty">
                <Network size={36} />

                <h3>Network belum tersedia</h3>

                <p>
                    Jalankan proses crawling untuk melihat
                    hubungan antar halaman.
                </p>
            </div>
        )
    }

    const pagerank = Number(selectedNode?.pagerank)

    // =====================================
    // 11. MAIN RENDER
    // =====================================

    return (
        <div className="network-dashboard">

            {/* HEADER */}

            <div className="network-header">
                <div>
                    <div className="network-title">
                        <Network size={19} />
                        <h2>Website Network</h2>
                    </div>

                    <p>
                        Visualisasi struktur dan konektivitas halaman website
                    </p>
                </div>

                <div className="network-count">
                    <span className="live-dot" />
                    {nodes.length} Pages Analyzed
                </div>
            </div>

            {/* GRAPH CARD */}

            <section className="network-card">

                {/* TOOLBAR */}

                <div className="network-toolbar">
                    <div>
                        <h3>Network Graph</h3>
                        <span>PageRank relationship mapping</span>
                    </div>

                    <div className="network-toolbar-actions">

                        {/* FILTER */}

                        <div className="network-filter">
                            {[
                                { label: 'Top 10', value: 'top10' },
                                { label: 'Top 20', value: 'top20' },
                                { label: 'All Pages', value: 'all' },
                            ].map((item) => (
                                <button
                                    key={item.value}
                                    className={
                                        viewMode === item.value ? 'active' : ''
                                    }
                                    onClick={() => handleViewMode(item.value)}
                                >
                                    {item.label}
                                </button>
                            ))}
                        </div>

                        {/* CONTROLS */}

                        <div className="network-buttons">
                            <button onClick={handleReset}>
                                <RefreshCw size={15} />
                                Reset
                            </button>

                            <button onClick={handleFit}>
                                <Maximize2 size={15} />
                                Fit
                            </button>
                        </div>

                    </div>
                </div>

                {/* CANVAS */}
                <div className="network-content-grid">
                    <div className="network-canvas">

                        <CytoscapeComponent
                            elements={elements}
                            layout={layout}
                            stylesheet={stylesheet}
                            cy={handleCy}
                            minZoom={0.15}
                            maxZoom={3}
                            style={{
                                width: '100%',
                                height: '100%',
                            }}
                        />

                        {!selectedNode && (
                            <div className="network-hint">
                                <MousePointer2 size={14} />
                                Select a node to explore its connections
                            </div>
                        )}

                        <div className="network-canvas-count">
                            {visibleNodes.length} NODES
                            <span>·</span>
                            {visibleEdges.length} CONNECTIONS
                        </div>

                    </div>
                </div>

                {/* LEGEND */}

                <div className="network-footer">

                    <div className="network-legend">
                        <span className="legend-heading">
                            CRAWL DEPTH
                        </span>

                        <span>
                            <i className="legend-circle depth-zero" />
                            Depth 0
                        </span>

                        <span>
                            <i className="legend-circle depth-one" />
                            Depth 1
                        </span>

                        <span>
                            <i className="legend-circle depth-two" />
                            Depth 2
                        </span>

                        <span>
                            <i className="legend-circle depth-unknown-color" />
                            Unknown
                        </span>
                    </div>

                    <p>
                        Node size represents relative PageRank score
                    </p>

                </div>


            </section>

            {/* NODE DETAIL */}

            {selectedNode && (
                <section className="network-detail">

                    <div className="detail-heading">

                        <div>
                            <span>SELECTED PAGE</span>
                            <h3>{selectedNode.title}</h3>
                        </div>

                        <button
                            onClick={() => {
                                cyRef.current?.elements().removeClass(
                                    'is-selected is-related is-highlighted'
                                )

                                setSelectedNode(null)
                            }}
                            aria-label="Close detail"
                        >
                            <X size={18} />
                        </button>

                    </div>


                    <div className="detail-grid">

                        <div>
                            <span>PageRank Score</span>
                            <strong>
                                {Number.isFinite(pagerank)
                                    ? pagerank.toFixed(6)
                                    : '0.000000'}
                            </strong>
                        </div>

                        <div>
                            <span>Page Ranking</span>
                            <strong>#{selectedNode.rank ?? '-'}</strong>
                        </div>

                        <div>
                            <span>Crawl Depth</span>
                            <strong>
                                {selectedNode.depth !== null &&
                                    selectedNode.depth !== undefined
                                    ? `Depth ${selectedNode.depth}`
                                    : 'Unknown'}
                            </strong>
                        </div>

                        <div>
                            <span>Node ID</span>
                            <strong>{selectedNode.id}</strong>
                        </div>

                    </div>


                    {selectedNode.url && (
                        <a
                            href={selectedNode.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="detail-link"
                        >
                            <span>{selectedNode.url}</span>
                            <ExternalLink size={15} />
                        </a>
                    )}

                </section>
            )}

        </div>
    )
}

export default GraphVisualization