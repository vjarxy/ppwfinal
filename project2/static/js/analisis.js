
document.addEventListener("DOMContentLoaded", async function () {

    const totalNode = document.getElementById("totalNode");
    const totalEdge = document.getElementById("totalEdge");
    const totalCommunity = document.getElementById("totalCommunity");
    const modularity = document.getElementById("modularity");

    const averageDegree = document.getElementById("averageDegree");
    const averageWeightedDegree = document.getElementById("averageWeightedDegree");
    const highestWeight = document.getElementById("highestWeight");

    const communityTable = document.getElementById("communityTable");
    const topReferenceTable = document.getElementById("topReferenceTable");
    const interpretation = document.getElementById("analysisInterpretation");

    function formatNumber(value, decimals = 2) {
        const number = Number(value);

        if (!Number.isFinite(number)) return "-";

        return number.toLocaleString("id-ID", {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        });
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (char) {
            return {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            }[char];
        });
    }

    try {

        const response = await fetch("/api/analisis");

        if (!response.ok) {
            throw new Error("Gagal mengambil data analisis.");
        }

        const data = await response.json();

        if (data.error) {
            throw new Error(data.error);
        }

        const ringkasan = data.ringkasan[0] || {};
        const komunitas = data.komunitas || [];
        const node = data.node || [];

        // Statistik utama
        totalNode.textContent = formatNumber(ringkasan.total_node, 0);
        totalEdge.textContent = formatNumber(ringkasan.total_edge, 0);
        totalCommunity.textContent = formatNumber(ringkasan.jumlah_komunitas, 0);
        modularity.textContent = formatNumber(ringkasan.modularity, 6);

        // Statistik jaringan
        averageDegree.textContent = formatNumber(ringkasan.rata_rata_degree);
        averageWeightedDegree.textContent = formatNumber(
            ringkasan.rata_rata_weighted_degree
        );
        highestWeight.textContent = formatNumber(
            ringkasan.bobot_ko_sitasi_tertinggi,
            0
        );

        // Tabel komunitas
        if (komunitas.length > 0) {

            communityTable.innerHTML = komunitas.map(item => `
                <tr>
                    <td>${escapeHTML(item.community)}</td>
                    <td>${formatNumber(item.jumlah_referensi, 0)}</td>
                    <td>${formatNumber(item.jumlah_edge_internal, 0)}</td>
                    <td>${formatNumber(item.rata_rata_frekuensi_sitasi)}</td>
                    <td>${escapeHTML(item.referensi_teratas)}</td>
                </tr>
            `).join("");

        } else {
            communityTable.innerHTML = `
                <tr><td colspan="5">Tidak ada data komunitas.</td></tr>
            `;
        }

        // Referensi dengan degree tertinggi
        const topReferences = [...node]
            .sort((a, b) => Number(b.degree) - Number(a.degree))
            .slice(0, 10);


        // ========================================
        // GRAFIK 1: DISTRIBUSI KOMUNITAS
        // ========================================

        const topCommunities = [...komunitas]
            .sort((a, b) =>
                Number(b.jumlah_referensi) - Number(a.jumlah_referensi)
            )
            .slice(0, 10);

        const communityCanvas = document.getElementById("communityChart");

        if (communityCanvas) {
            new Chart(communityCanvas, {
                type: "bar",

                data: {
                    labels: topCommunities.map(item =>
                        "Komunitas " + item.community
                    ),

                    datasets: [{
                        label: "Jumlah Referensi",

                        data: topCommunities.map(item =>
                            Number(item.jumlah_referensi)
                        ),

                        borderWidth: 1,
                        borderRadius: 5
                    }]
                },

                options: {
                    responsive: true,
                    maintainAspectRatio: false,

                    plugins: {
                        legend: {
                            display: false
                        },

                        tooltip: {
                            callbacks: {
                                label: function(context) {
                                    return "Jumlah referensi: " +
                                        context.parsed.y;
                                }
                            }
                        }
                    },

                    scales: {
                        y: {
                            beginAtZero: true,
                            title: {
                                display: true,
                                text: "Jumlah Referensi"
                            }
                        },

                        x: {
                            title: {
                                display: true,
                                text: "Komunitas"
                            }
                        }
                    }
                }
            });
        }


        // ========================================
        // GRAFIK 2: REFERENSI PALING BERPENGARUH
        // ========================================

        const referenceCanvas = document.getElementById("referenceChart");

        if (referenceCanvas) {
            new Chart(referenceCanvas, {
                type: "bar",

                data: {
                    labels: topReferences.map((item, index) =>
                        "Referensi " + (index + 1)
                    ),

                    datasets: [{
                        label: "Degree",

                        data: topReferences.map(item =>
                            Number(item.degree)
                        ),

                        borderWidth: 1,
                        borderRadius: 5
                    }]
                },

                options: {
                    indexAxis: "y",
                    responsive: true,
                    maintainAspectRatio: false,

                    plugins: {
                        legend: {
                            display: false
                        },

                        tooltip: {
                            callbacks: {
                                title: function(context) {
                                    const index = context[0].dataIndex;

                                    return topReferences[index].reference_text;
                                },

                                label: function(context) {
                                    return "Degree: " + context.parsed.x;
                                }
                            }
                        }
                    },

                    scales: {
                        x: {
                            beginAtZero: true,
                            title: {
                                display: true,
                                text: "Degree"
                            }
                        }
                    }
                }
            });
        }


        if (topReferences.length > 0) {

            topReferenceTable.innerHTML = topReferences.map((item, index) => `
                <tr>
                    <td>${index + 1}</td>
                    <td>${escapeHTML(item.reference_text)}</td>
                    <td>${escapeHTML(item.year)}</td>
                    <td>${formatNumber(item.citation_frequency, 0)}</td>
                    <td>${formatNumber(item.degree, 0)}</td>
                    <td>${escapeHTML(item.community)}</td>
                </tr>
            `).join("");

        } else {
            topReferenceTable.innerHTML = `
                <tr><td colspan="6">Tidak ada data referensi.</td></tr>
            `;
        }

        // Interpretasi awal
        const nilaiModularity = Number(ringkasan.modularity);

        let interpretasiModularity = "";

        if (Number.isFinite(nilaiModularity)) {
            if (nilaiModularity >= 0.7) {
                interpretasiModularity =
                    "Jaringan menunjukkan struktur komunitas yang kuat.";
            } else if (nilaiModularity >= 0.3) {
                interpretasiModularity =
                    "Jaringan menunjukkan struktur komunitas dengan pemisahan sedang.";
            } else {
                interpretasiModularity =
                    "Struktur komunitas dalam jaringan relatif lemah.";
            }
        }

        interpretation.innerHTML = `
            <p>
                Jaringan ko-sitasi terdiri atas
                <strong>${formatNumber(ringkasan.total_node, 0)} node</strong>
                dan
                <strong>${formatNumber(ringkasan.total_edge, 0)} edge</strong>.
                Hasil deteksi komunitas menghasilkan
                <strong>${formatNumber(ringkasan.jumlah_komunitas, 0)} komunitas</strong>.
            </p>

            <p>
                Nilai modularity sebesar
                <strong>${formatNumber(ringkasan.modularity, 6)}</strong>.
                ${interpretasiModularity}
            </p>

            <p>
                Rata-rata degree jaringan adalah
                <strong>${formatNumber(ringkasan.rata_rata_degree)}</strong>,
                sedangkan rata-rata weighted degree adalah
                <strong>${formatNumber(ringkasan.rata_rata_weighted_degree)}</strong>.
            </p>
        `;

    } catch (error) {

        console.error("Kesalahan analisis:", error);

        communityTable.innerHTML = `
            <tr><td colspan="5">${escapeHTML(error.message)}</td></tr>
        `;

        topReferenceTable.innerHTML = `
            <tr><td colspan="6">${escapeHTML(error.message)}</td></tr>
        `;

        interpretation.innerHTML = `
            <p>Terjadi kesalahan: ${escapeHTML(error.message)}</p>
        `;
    }

});
