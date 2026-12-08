
import pandas as pd
import json
from pathlib import Path

# =====================================================
# KONFIGURASI LOKASI
# =====================================================

# Lokasi folder tempat script ini berada
SCRIPT_DIR = Path(__file__).resolve().parent

# Folder analisis berada sejajar dengan visualisasi
FOLDER_ANALISIS = SCRIPT_DIR.parent / "analisis"

# Output disimpan di folder visualisasi
FOLDER_OUTPUT = SCRIPT_DIR

FILE_NODE = FOLDER_ANALISIS / "analisis_node.csv"
FILE_EDGE = FOLDER_ANALISIS / "analisis_edge.csv"
FILE_OUTPUT = FOLDER_OUTPUT / "graf_kositas_500.json"

BATAS_NODE = 500

# =====================================================
# VALIDASI FILE
# =====================================================

print("Memeriksa lokasi file...")

if not FILE_NODE.exists():
    raise FileNotFoundError(f"File node tidak ditemukan: {FILE_NODE}")

if not FILE_EDGE.exists():
    raise FileNotFoundError(f"File edge tidak ditemukan: {FILE_EDGE}")

print("File node ditemukan :", FILE_NODE)
print("File edge ditemukan :", FILE_EDGE)

# =====================================================
# MEMBACA DATA ANALISIS
# =====================================================

print("\nMembaca data analisis...")

nodes = pd.read_csv(FILE_NODE, encoding="utf-8-sig")
edges = pd.read_csv(FILE_EDGE, encoding="utf-8-sig")

print(f"Total node awal : {len(nodes)}")
print(f"Total edge awal : {len(edges)}")

# =====================================================
# MEMILIH 500 NODE BERDASARKAN WEIGHTED DEGREE
# =====================================================

print("\nMemilih node berdasarkan weighted degree...")

nodes["weighted_degree"] = pd.to_numeric(
    nodes["weighted_degree"],
    errors="coerce"
).fillna(0)

nodes["citation_frequency"] = pd.to_numeric(
    nodes["citation_frequency"],
    errors="coerce"
).fillna(0)

nodes["degree"] = pd.to_numeric(
    nodes["degree"],
    errors="coerce"
).fillna(0)

nodes["community"] = pd.to_numeric(
    nodes["community"],
    errors="coerce"
).fillna(-1).astype(int)

nodes_terpilih = (
    nodes.sort_values(
        by=[
            "weighted_degree",
            "citation_frequency",
            "degree"
        ],
        ascending=False
    )
    .head(BATAS_NODE)
    .copy()
)

id_terpilih = set(nodes_terpilih["id"].astype(str))

# =====================================================
# MEMILIH EDGE YANG KEDUA NODE-NYA TERPILIH
# =====================================================

print("Memfilter hubungan ko-sitasi...")

edges["source"] = edges["source"].astype(str)
edges["target"] = edges["target"].astype(str)

edges_terpilih = edges[
    edges["source"].isin(id_terpilih)
    & edges["target"].isin(id_terpilih)
].copy()

# =====================================================
# MEMBENTUK FORMAT CYTOSCAPE.JS
# =====================================================

print("Membentuk elemen Cytoscape.js...")

elemen = []

# Membuat node
for _, row in nodes_terpilih.iterrows():

    node_id = str(row["id"])

    reference = (
        str(row["reference_text"])
        if pd.notna(row["reference_text"])
        else ""
    )

    node_data = {
        "id": node_id,
        "label": reference[:65] + (
            "..." if len(reference) > 65 else ""
        ),
        "reference_text": reference,
        "doi": str(row["doi"]) if pd.notna(row["doi"]) else "",
        "year": int(row["year"]) if pd.notna(row["year"]) else None,
        "citation_frequency": int(row["citation_frequency"]),
        "degree": int(row["degree"]),
        "weighted_degree": float(row["weighted_degree"]),
        "degree_centrality": float(row["degree_centrality"]),
        "community": int(row["community"])
    }

    elemen.append({
        "data": node_data
    })

# Membuat edge
for nomor, row in enumerate(
    edges_terpilih.itertuples(index=False),
    start=1
):

    elemen.append({
        "data": {
            "id": f"edge_{nomor}",
            "source": str(row.source),
            "target": str(row.target),
            "weight": float(row.weight),
            "source_community": int(row.source_community),
            "target_community": int(row.target_community)
        }
    })

# =====================================================
# MENYIMPAN JSON
# =====================================================

print("\nMenyimpan data visualisasi...")

with open(FILE_OUTPUT, "w", encoding="utf-8") as file:
    json.dump(
        {"elements": elemen},
        file,
        ensure_ascii=False,
        indent=2
    )

# =====================================================
# RINGKASAN HASIL
# =====================================================

print("\n" + "=" * 50)
print("DATA VISUALISASI BERHASIL DIBUAT")
print("=" * 50)

print(f"Total node awal       : {len(nodes)}")
print(f"Total edge awal       : {len(edges)}")
print(f"Node terpilih         : {len(nodes_terpilih)}")
print(f"Edge terpilih         : {len(edges_terpilih)}")

print(
    "Komunitas terpilih    :",
    nodes_terpilih["community"].nunique()
)

print(f"File output           : {FILE_OUTPUT}")

print("\nKonfigurasi visualisasi:")
print("- Maksimal 500 node")
print("- Seleksi berdasarkan weighted degree")
print("- Warna node berdasarkan komunitas Louvain")
print("- Ketebalan edge berdasarkan bobot ko-sitasi")
