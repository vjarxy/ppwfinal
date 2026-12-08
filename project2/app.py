import json
import pandas as pd
from pathlib import Path
from flask import Flask, render_template, request, jsonify
from collections import Counter

import pandas as pd
from flask import Flask, render_template


# =========================================================
# KONFIGURASI APLIKASI
# =========================================================

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "hasil_slr"

app = Flask(
    __name__,
    template_folder=str(BASE_DIR / "templates"),
    static_folder=str(BASE_DIR / "static")
)

# =========================================================
# FUNGSI MEMBACA DATA
# =========================================================

def baca_csv(nama_file):
    """
    Membaca file CSV berdasarkan lokasi relatif terhadap app.py.
    Mengembalikan DataFrame kosong jika file belum tersedia.
    """
    path_file = DATA_DIR / nama_file

    if not path_file.exists():
        print(f"[PERINGATAN] File tidak ditemukan: {path_file}")
        return pd.DataFrame()

    try:
        return pd.read_csv(path_file)
    except Exception as error:
        print(f"[ERROR] Gagal membaca {path_file}: {error}")
        return pd.DataFrame()


def jumlah_baris(dataframe):
    """Mengembalikan jumlah baris DataFrame."""
    return len(dataframe) if not dataframe.empty else 0


def nilai_ringkasan(dataframe, kolom, default=0):
    """Mengambil nilai dari baris pertama kolom tertentu."""
    if dataframe.empty or kolom not in dataframe.columns:
        return default

    nilai = dataframe.iloc[0][kolom]

    if pd.isna(nilai):
        return default

    return nilai


# =========================================================
# ROUTE DASHBOARD
# =========================================================

@app.route("/")
def dashboard():
    # Membaca data utama
    data_jurnal = baca_csv("hasil_gabungan.csv")
    data_pdf = baca_csv("daftar_pdf.csv")

    data_ekstraksi = baca_csv(
        "referensi/ringkasan_ekstraksi.csv"
    )

    data_ringkasan = baca_csv(
        "analisis/ringkasan_analisis.csv"
    )

    data_komunitas = baca_csv(
        "analisis/analisis_komunitas.csv"
    )

    # Menghitung jumlah referensi dari hasil ekstraksi
    total_referensi = 0

    if (
        not data_ekstraksi.empty
        and "jumlah_referensi" in data_ekstraksi.columns
    ):
        total_referensi = int(
            pd.to_numeric(
                data_ekstraksi["jumlah_referensi"],
                errors="coerce"
            ).fillna(0).sum()
        )

    # Mengambil ringkasan graf
    total_node = int(
        nilai_ringkasan(data_ringkasan, "total_node", 0)
    )

    total_edge = int(
        nilai_ringkasan(data_ringkasan, "total_edge", 0)
    )

    total_komunitas = int(
        nilai_ringkasan(data_ringkasan, "jumlah_komunitas", 0)
    )

    modularity = float(
        nilai_ringkasan(data_ringkasan, "modularity", 0)
    )

    # Data yang dikirim ke halaman Dashboard
    statistik = {
        "total_jurnal": jumlah_baris(data_jurnal),
        "total_data_pdf": jumlah_baris(data_pdf),
        "total_pdf_diekstraksi": jumlah_baris(data_ekstraksi),
        "total_referensi": total_referensi,
        "total_node": total_node,
        "total_edge": total_edge,
        "total_komunitas": total_komunitas,
        "modularity": modularity,
    }

    # Mengambil lima komunitas dengan jumlah referensi terbanyak
    komunitas_teratas = []

    if not data_komunitas.empty:
        kolom_dibutuhkan = {
            "community",
            "jumlah_referensi",
            "referensi_teratas"
        }

        if kolom_dibutuhkan.issubset(data_komunitas.columns):
            komunitas_teratas = (
                data_komunitas
                .sort_values(
                    by="jumlah_referensi",
                    ascending=False
                )
                .head(5)
                .to_dict(orient="records")
            )

    return render_template(
        "index.html",
        statistik=statistik,
        komunitas_teratas=komunitas_teratas
    )


# =========================================================
# ROUTE WEB CRAWLING
# =========================================================

@app.route("/crawling")
def crawling():

    data_pdf = baca_csv("daftar_pdf.csv")

    # Statistik sumber
    sumber = {}

    if not data_pdf.empty and "source" in data_pdf.columns:
        sumber = (
            data_pdf["source"]
            .fillna("Tidak diketahui")
            .value_counts()
            .to_dict()
        )

    # Statistik status PDF
    status_pdf = {}

    if not data_pdf.empty and "status_pdf" in data_pdf.columns:
        status_pdf = (
            data_pdf["status_pdf"]
            .fillna("Tidak diketahui")
            .value_counts()
            .to_dict()
        )

    # Data tabel
    kolom_tampil = [
        "source",
        "title",
        "year",
        "journal",
        "doi",
        "status_pdf",
        "nama_file"
    ]

    kolom_tersedia = [
        kolom for kolom in kolom_tampil
        if kolom in data_pdf.columns
    ]

    tabel = (
        data_pdf[kolom_tersedia]
        .fillna("")
        .to_dict(orient="records")
        if not data_pdf.empty else []
    )

    statistik = {
        "total": len(data_pdf),
        "tersimpan": status_pdf.get("Tersimpan", 0),
        "manual": status_pdf.get("Perlu manual", 0),
        "jumlah_sumber": len(sumber)
    }

    return render_template(
        "crawling.html",
        statistik=statistik,
        sumber=sumber,
        status_pdf=status_pdf,
        tabel=tabel
    )


# =========================================================
# ROUTE DATA JURNAL
# =========================================================

@app.route("/data-jurnal")
def data_jurnal():

    data = baca_csv("hasil_gabungan.csv")

    # Mengambil parameter filter
    kata_kunci = request.args.get("q", "").strip()
    tahun = request.args.get("tahun", "").strip()
    sumber = request.args.get("sumber", "").strip()

    # Salinan data untuk filter
    hasil = data.copy()

    # Filter pencarian
    if kata_kunci and not hasil.empty:

        kolom_cari = [
            kolom for kolom in [
                "title",
                "authors",
                "journal",
                "doi",
                "keywords"
            ]
            if kolom in hasil.columns
        ]

        if kolom_cari:
            mask = hasil[kolom_cari].fillna("").astype(str).apply(
                lambda kolom: kolom.str.contains(
                    kata_kunci,
                    case=False,
                    regex=False
                )
            ).any(axis=1)

            hasil = hasil[mask]

    # Filter tahun
    if tahun and not hasil.empty and "year" in hasil.columns:
        hasil = hasil[
            hasil["year"].astype(str) == tahun
        ]

    # Filter sumber
    if sumber and not hasil.empty and "source" in hasil.columns:
        hasil = hasil[
            hasil["source"].astype(str) == sumber
        ]

    # Daftar pilihan filter
    daftar_tahun = []

    if not data.empty and "year" in data.columns:
        daftar_tahun = sorted(
            data["year"].dropna().astype(str).unique(),
            reverse=True
        )

    daftar_sumber = []

    if not data.empty and "source" in data.columns:
        daftar_sumber = sorted(
            data["source"].dropna().astype(str).unique()
        )

    # Kolom yang ditampilkan
    kolom_tampil = [
        "title",
        "authors",
        "year",
        "journal",
        "source",
        "doi"
    ]

    kolom_tersedia = [
        kolom for kolom in kolom_tampil
        if kolom in hasil.columns
    ]

    tabel = (
        hasil[kolom_tersedia]
        .fillna("")
        .to_dict(orient="records")
        if not hasil.empty else []
    )

    statistik = {
        "total": len(data),
        "ditampilkan": len(hasil)
    }

    return render_template(
        "data_jurnal.html",
        tabel=tabel,
        statistik=statistik,
        daftar_tahun=daftar_tahun,
        daftar_sumber=daftar_sumber,
        filter_q=kata_kunci,
        filter_tahun=tahun,
        filter_sumber=sumber
    )


# =========================================================
# ROUTE EKSTRAKSI REFERENSI
# =========================================================

@app.route("/ekstraksi")
def ekstraksi():

    # Membaca data hasil ekstraksi
    data_ringkasan = baca_csv(
        "referensi/ringkasan_ekstraksi.csv"
    )

    data_mentah = baca_csv(
        "referensi/referensi_mentah.csv"
    )

    data_normalisasi = baca_csv(
        "referensi/referensi_normalisasi.csv"
    )

    data_unik = baca_csv(
        "referensi/referensi_unik.csv"
    )

    data_node = baca_csv(
        "analisis/analisis_node.csv"
    )

    # -----------------------------------------------------
    # STATISTIK EKSTRAKSI
    # -----------------------------------------------------

    total_pdf = len(data_ringkasan)

    pdf_berhasil = 0

    if not data_ringkasan.empty and "status" in data_ringkasan.columns:
        pdf_berhasil = int(
            data_ringkasan["status"]
            .astype(str)
            .str.lower()
            .str.contains("berhasil|sukses|ada", regex=True)
            .sum()
        )

    # Total referensi dari file mentah
    total_referensi = len(data_mentah)

    # Jumlah referensi dengan DOI
    total_doi = 0

    if not data_mentah.empty and "doi" in data_mentah.columns:
        total_doi = int(
            data_mentah["doi"]
            .fillna("")
            .astype(str)
            .str.strip()
            .ne("")
            .sum()
        )

    # Jumlah referensi dengan tahun
    total_tahun = 0

    if not data_mentah.empty and "year" in data_mentah.columns:
        total_tahun = int(
            data_mentah["year"]
            .notna()
            .sum()
        )

    # -----------------------------------------------------
    # DATA TABEL
    # -----------------------------------------------------

    tabel = []

    if not data_ringkasan.empty:
        tabel = (
            data_ringkasan
            .fillna("")
            .to_dict(orient="records")
        )

    # -----------------------------------------------------
    # STATISTIK NORMALISASI
    # -----------------------------------------------------

    statistik = {
        "total_pdf": total_pdf,
        "pdf_berhasil": pdf_berhasil,
        "total_referensi": total_referensi,
        "total_doi": total_doi,
        "total_tahun": total_tahun,
        "total_normalisasi": len(data_normalisasi),
        "total_unik": len(data_unik),
    }

    # -----------------------------------------------------
    # DATA GRAF UNTUK RINGKASAN
    # -----------------------------------------------------

    return render_template(
        "ekstraksi.html",
        statistik=statistik,
        tabel=tabel
    )

@app.route("/graf-kositas")
def graf_kositas():
    return render_template("graf_kositas.html")


@app.route("/api/graf-kositas")
def api_graf_kositas():
    file_json = (
        Path(app.root_path)
        / "hasil_slr"
        / "visualisasi"
        / "graf_kositas_500.json"
    )

    if not file_json.exists():
        return jsonify({
            "error": "File graf_kositas_500.json tidak ditemukan"
        }), 404

    try:
        with open(file_json, "r", encoding="utf-8") as file:
            data = json.load(file)

        return jsonify(data)

    except Exception as e:
        return jsonify({
            "error": str(e)
        }), 500


@app.route("/analisis")
def analisis():
    return render_template("analisis.html")

@app.route("/api/analisis")
def api_analisis():

    folder_analisis = DATA_DIR / "analisis"

    file_ringkasan = folder_analisis / "ringkasan_analisis.csv"
    file_komunitas = folder_analisis / "analisis_komunitas.csv"
    file_node = folder_analisis / "analisis_node.csv"

    try:
        ringkasan = pd.read_csv(file_ringkasan)
        komunitas = pd.read_csv(file_komunitas)
        node = pd.read_csv(file_node)

        data = {
            "ringkasan": ringkasan.fillna("").to_dict(orient="records"),
            "komunitas": komunitas.fillna("").to_dict(orient="records"),
            "node": node.fillna("").to_dict(orient="records")
        }

        return jsonify(data)

    except FileNotFoundError as e:
        return jsonify({
            "error": f"File analisis tidak ditemukan: {e.filename}"
        }), 404

    except Exception as e:
        return jsonify({
            "error": str(e)
        }), 500
# =========================================================
# MENJALANKAN APLIKASI
# =========================================================

if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=5000,
        debug=True
    )
