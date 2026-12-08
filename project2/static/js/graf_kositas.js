
document.addEventListener("DOMContentLoaded", function () {

    const graphContainer = document.getElementById("cy");
    const graphStatus = document.getElementById("graphStatus");
    const graphLoadStatus = document.getElementById("graphLoadStatus");
    const graphPlaceholder = document.getElementById("graphPlaceholder");

    const loadButton = document.getElementById("btnLoadGraph");
    const searchInput = document.getElementById("searchNode");
    const searchButton = document.getElementById("btnSearch");
    const fitButton = document.getElementById("btnFit");
    const nodeDetail = document.getElementById("nodeDetail");

    let cy = null;
    let graphLoaded = false;

    let graphElements = [];
    let graphDataLoaded = false;

    // Mengambil data JSON untuk kebutuhan pencarian
    async function ambilDataPencarian() {
        if (graphDataLoaded) {
            return graphElements;
        }

        graphStatus.textContent = "Mengambil data referensi...";

        const response = await fetch("/api/graf-kositas");

        if (!response.ok) {
            throw new Error("Data referensi gagal dimuat.");
        }

        const data = await response.json();

        if (!data.elements || !Array.isArray(data.elements)) {
            throw new Error("Format JSON tidak valid.");
        }

        graphElements = data.elements.filter(item => {
            const d = item.data || {};
            return d.id && !d.source && !d.target;
        });

        graphDataLoaded = true;

        return graphElements;
    }


    // Mencari referensi tanpa harus menampilkan graf
    async function cariReferensi() {

        const keyword = searchInput.value.trim().toLowerCase();
        const searchResults = document.getElementById("searchResults");

        if (!keyword) {
            searchResults.innerHTML = "";
            graphStatus.textContent = "Masukkan judul referensi atau DOI.";
            return;
        }

        try {

            searchButton.disabled = true;
            searchButton.textContent = "Mencari...";

            const nodes = await ambilDataPencarian();

            const hasil = nodes.filter(item => {

                const data = item.data;

                const label = String(data.label || "").toLowerCase();
                const reference = String(data.reference_text || "").toLowerCase();
                const doi = String(data.doi || "").toLowerCase();

                return (
                    label.includes(keyword) ||
                    reference.includes(keyword) ||
                    doi.includes(keyword)
                );
            });

            if (hasil.length === 0) {

                searchResults.innerHTML = `
                    <div class="search-empty">
                        Referensi tidak ditemukan.
                    </div>
                `;

                graphStatus.textContent = "Tidak ditemukan referensi.";
                return;
            }

            searchResults.innerHTML = `
                <div class="search-result-header">
                    Ditemukan ${hasil.length} referensi
                </div>

                ${hasil.slice(0, 20).map(item => {

                    const d = item.data;

                    return `
                        <div class="search-result-item">
                            <div>
                                <strong>${escapeHTML(d.label || "Tanpa judul")}</strong>
                                <p>DOI: ${escapeHTML(d.doi || "-")}</p>
                                <small>
                                    Tahun: ${escapeHTML(d.year ?? "-")}
                                    | Komunitas: ${escapeHTML(d.community ?? "-")}
                                </small>
                            </div>

                            <button
                                class="btn-show-node"
                                data-node-id="${escapeHTML(d.id)}">
                                Lihat
                            </button>
                        </div>
                    `;
                }).join("")}
            `;

            graphStatus.textContent =
                `Ditemukan ${hasil.length} referensi.`;

            // Event tombol lihat hasil pencarian
            searchResults.querySelectorAll(".btn-show-node").forEach(button => {

                button.addEventListener("click", async function () {

                    const nodeId = this.dataset.nodeId;

                    // Muat graf jika belum dimuat
                    if (!graphLoaded) {
                        await muatGraf();
                    }

                    if (!cy) return;

                    const node = cy.getElementById(nodeId);

                    if (node.length > 0) {

                        cy.elements().removeClass("highlighted dimmed");

                        cy.elements().addClass("dimmed");

                        node.removeClass("dimmed").addClass("highlighted");

                        const neighborhood = node.closedNeighborhood();
                        neighborhood.removeClass("dimmed");

                        cy.animate({
                            fit: {
                                eles: neighborhood,
                                padding: 100
                            },
                            duration: 600
                        });

                        tampilkanDetail(node.data());
                    }
                });
            });

        } catch (error) {

            console.error(error);

            searchResults.innerHTML = `
                <div class="search-empty">
                    Terjadi kesalahan: ${escapeHTML(error.message)}
                </div>
            `;

        } finally {

            searchButton.disabled = false;
            searchButton.textContent = "Cari";
        }
    }


    const communityColors = [
        "#2563eb", "#16a34a", "#dc2626", "#9333ea",
        "#ea580c", "#0891b2", "#ca8a04", "#db2777",
        "#4f46e5", "#0d9488", "#65a30d", "#c026d3"
    ];

    function escapeHTML(value) {
        return String(value)
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#039;");
    }

    function getCommunityColor(community) {
        const index = Math.abs(Number(community) || 0);
        return communityColors[index % communityColors.length];
    }

    function tampilkanDetail(data) {
        nodeDetail.innerHTML = `
            <p><strong>Referensi:</strong></p>
            <p>${escapeHTML(data.reference_text || data.label || "-")}</p>

            <hr>

            <p><strong>DOI:</strong> ${escapeHTML(data.doi || "-")}</p>
            <p><strong>Tahun:</strong> ${data.year ?? "-"}</p>
            <p><strong>Frekuensi Sitasi:</strong> ${data.citation_frequency ?? 0}</p>
            <p><strong>Degree:</strong> ${data.degree ?? 0}</p>
            <p><strong>Weighted Degree:</strong> ${data.weighted_degree ?? 0}</p>
            <p><strong>Degree Centrality:</strong> ${
                Number.isFinite(Number(data.degree_centrality))
                    ? Number(data.degree_centrality).toFixed(6)
                    : "-"
            }</p>
            <p><strong>Komunitas:</strong> ${data.community ?? "-"}</p>
        `;
    }

    // =====================================
    // MEMUAT GRAF HANYA KETIKA DIKLIK
    // =====================================

    async function muatGraf() {

        if (graphLoaded) return;

        loadButton.disabled = true;
        loadButton.textContent = "Memuat Graf...";

        graphStatus.textContent = "Sedang mengambil data...";
        graphLoadStatus.textContent = "Memuat";

        try {

            const response = await fetch("/api/graf-kositas");

            if (!response.ok) {
                throw new Error("Gagal mengambil data JSON.");
            }

            const graphData = await response.json();

            if (!graphData.elements || !Array.isArray(graphData.elements)) {
                throw new Error("Struktur JSON tidak valid.");
            }

            const elements = graphData.elements;

            const nodes = elements.filter(
                item => item.data &&
                !item.data.source &&
                !item.data.target
            );

            const edges = elements.filter(
                item => item.data &&
                item.data.source &&
                item.data.target
            );

            if (nodes.length === 0) {
                throw new Error("Node graf tidak ditemukan.");
            }

            // Menampilkan area graf
            graphPlaceholder.style.display = "none";
            graphContainer.style.display = "block";

            // Tambahkan warna komunitas
            const styledElements = elements.map(item => {

                if (
                    item.data &&
                    !item.data.source &&
                    !item.data.target
                ) {
                    return {
                        ...item,
                        data: {
                            ...item.data,
                            communityColor: getCommunityColor(
                                item.data.community
                            )
                        }
                    };
                }

                return item;
            });

            // Inisialisasi Cytoscape
            cy = cytoscape({

                container: graphContainer,

                elements: styledElements,

                style: [
                    {
                        selector: "node",
                        style: {
                            "background-color": "data(communityColor)",
                            "label": "data(label)",
                            "width": "mapData(weighted_degree, 0, 200, 12, 42)",
                            "height": "mapData(weighted_degree, 0, 200, 12, 42)",
                            "font-size": "8px",
                            "color": "#1e293b",
                            "text-valign": "bottom",
                            "text-halign": "center",
                            "text-margin-y": 5,
                            "text-wrap": "ellipsis",
                            "text-max-width": "100px",
                            "border-width": 1,
                            "border-color": "#ffffff"
                        }
                    },
                    {
                        selector: "edge",
                        style: {
                            "width": "mapData(weight, 1, 5, 1, 4)",
                            "line-color": "#94a3b8",
                            "opacity": 0.35,
                            "curve-style": "haystack"
                        }
                    },
                    {
                        selector: "node:selected",
                        style: {
                            "border-width": 4,
                            "border-color": "#facc15",
                            "background-color": "#f59e0b"
                        }
                    },
                    {
                        selector: ".highlighted",
                        style: {
                            "border-width": 4,
                            "border-color": "#facc15",
                            "background-color": "#f59e0b"
                        }
                    },
                    {
                        selector: ".dimmed",
                        style: {
                            "opacity": 0.12
                        }
                    }
                ],

                layout: {
                    name: "cose",
                    animate: true,
                    animationDuration: 1000,
                    nodeRepulsion: 5000,
                    idealEdgeLength: 50,
                    gravity: 0.25,
                    padding: 35
                },

                minZoom: 0.1,
                maxZoom: 4,
                wheelSensitivity: 0.2
            });

            cy.on("tap", "node", function (event) {
                tampilkanDetail(event.target.data());
            });

            graphLoaded = true;

            // Aktifkan fitur pencarian dan fit
            fitButton.disabled = false;

            loadButton.textContent = "Graf Berhasil Dimuat";

            graphLoadStatus.textContent = "Sudah Dimuat";
            graphStatus.textContent =
                `${nodes.length.toLocaleString("id-ID")} node dan ` +
                `${edges.length.toLocaleString("id-ID")} edge berhasil dimuat.`;

            nodeDetail.textContent =
                "Klik salah satu node untuk melihat detail referensi.";

        } catch (error) {

            console.error(error);

            graphStatus.textContent = "Gagal memuat graf.";
            graphLoadStatus.textContent = "Gagal";

            loadButton.disabled = false;
            loadButton.textContent = "Coba Muat Graf Lagi";

            graphPlaceholder.style.display = "block";
            graphContainer.style.display = "none";

            nodeDetail.textContent = error.message;
        }
    }

    // =====================================
    // FITUR PENCARIAN
    // =====================================

    function cariNode() {

        if (!cy) return;

        const keyword = searchInput.value.trim().toLowerCase();

        if (!keyword) {
            graphStatus.textContent = "Masukkan judul atau DOI.";
            return;
        }

        cy.elements().removeClass("highlighted dimmed");

        const hasil = cy.nodes().filter(node => {

            const data = node.data();

            const label = String(data.label || "").toLowerCase();
            const reference = String(data.reference_text || "").toLowerCase();
            const doi = String(data.doi || "").toLowerCase();

            return (
                label.includes(keyword) ||
                reference.includes(keyword) ||
                doi.includes(keyword)
            );
        });

        if (hasil.length > 0) {

            cy.elements().addClass("dimmed");

            hasil.removeClass("dimmed").addClass("highlighted");

            const nodePertama = hasil[0];
            const lingkungan = nodePertama.closedNeighborhood();

            lingkungan.removeClass("dimmed");

            cy.animate({
                fit: {
                    eles: lingkungan,
                    padding: 100
                },
                duration: 600
            });

            tampilkanDetail(nodePertama.data());

            graphStatus.textContent =
                `Ditemukan ${hasil.length} referensi.`;

        } else {

            graphStatus.textContent = "Referensi tidak ditemukan.";

            nodeDetail.textContent =
                "Tidak ditemukan referensi yang sesuai.";
        }
    }

    // =====================================
    // EVENT BUTTON
    // =====================================

    loadButton.addEventListener("click", muatGraf);

    searchButton.addEventListener("click", cariReferensi);

    searchInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            cariReferensi();
        }
    });

    fitButton.addEventListener("click", function () {

        if (!cy) return;

        cy.elements().removeClass("highlighted dimmed");

        cy.animate({
            fit: {
                eles: cy.elements(),
                padding: 35
            },
            duration: 600
        });
    });

});
