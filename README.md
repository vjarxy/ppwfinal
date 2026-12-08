<<<<<<< HEAD
# Project Portal PPW

Repository ini menggabungkan dua aplikasi ke dalam satu portal utama.

## Struktur Proyek

1. **Project 1 – Web Crawling & PageRank**
   - Frontend: React + Vite
   - Backend: FastAPI
   - Database: MySQL

2. **Project 2 – Analisis Ko-Sitasi Jurnal**
   - Framework: Flask
   - Analisis: Python, Pandas, NetworkX
   - Data: Hasil crawling, ekstraksi, dan analisis jurnal

3. **Portal Utama**
   - Framework: Flask
   - Menyediakan halaman utama untuk mengakses kedua proyek.

## Teknologi

- Python
- Flask
- FastAPI
- React
- Vite
- MySQL
- Docker
- Docker Compose
- Nginx

## Persiapan Deployment

Pastikan Docker dan Docker Compose sudah terpasang pada komputer deployment.

### 1. Clone repository

```bash
git clone URL_REPOSITORY
cd projectPortalppw
```

### 2. Konfigurasi database

Salin file konfigurasi contoh:

```bash
cp project1/backend/.env.example project1/backend/.env
```

Pada Windows PowerShell:

```powershell
Copy-Item project1/backend/.env.example project1/backend/.env
```

Sesuaikan konfigurasi database pada file `.env`:

```env
DB_HOST=host.docker.internal
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=pagerank_system
```

Sesuaikan nilai tersebut dengan lingkungan database yang digunakan.

Pastikan database `pagerank_system` sudah tersedia dan dapat diakses oleh backend.

### 3. Jalankan aplikasi

```bash
docker compose up --build -d
```

### 4. Akses aplikasi

| Aplikasi | Alamat |
|---|---|
| Portal Utama | http://localhost:8000 |
| Project 1 – React | http://localhost:3000 |
| Project 2 – Flask | http://localhost:5000 |

### 5. Menghentikan aplikasi

```bash
docker compose down
```

## Catatan

- File `.env` tidak disertakan dalam repository karena berisi konfigurasi lokal dan kemungkinan kredensial database.
- Gunakan `.env.example` sebagai template konfigurasi.
- Database MySQL harus disiapkan secara terpisah oleh pihak deployment.
- Sesuaikan alamat layanan dan konfigurasi database jika menggunakan server atau domain berbeda.
=======
# ppwfinal
>>>>>>> 381b0138f42d86486e2fe1cd6b3a8283af1b3d0c
