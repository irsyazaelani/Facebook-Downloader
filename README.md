# Facebook Downloader

Aplikasi web **Facebook Downloader** berbasis Python (Flask) dengan tampilan **Light Aura** dan **ZaeCore Engine v2.4**. Memudahkan pengunduhan video Facebook Watch, Reels, dan postingan video publik dalam kualitas HD maupun SD.

## Fitur Utama
- **HD & SD MP4 Video:** Memisahkan opsi kualitas video HD dan SD agar mudah dipilih sesuai kebutuhan kuota dan penyimpanan.
- **Facebook Watch & Reels:** Mendukung berbagai format tautan Facebook (`facebook.com`, `fb.watch`, `/reel/`, dan `/watch/`).
- **Audio Extraction:** Opsi mengunduh trek audio saja dari video publik.
- **Dual-Strategy Backend:** Menggunakan `yt-dlp` sebagai resolver utama dan parser HTML publik sebagai cadangan otomatis.

## Struktur File
```text
Facebook-Downloader/
├── index.html                 # Halaman utama (UI Light Aura & logo 3D)
├── server.py                  # Backend Flask resolver Facebook & proxy CORS
├── facebook-downloader.js     # Logika frontend, preview & download library
├── theme-ui.js                # Panel info engine, log aktivitas & notifikasi
├── requirements.txt           # Dependensi Python
└── vercel.json                # Konfigurasi routing deployment Vercel
```

## Cara Menjalankan di Lokal (Laptop / PC)
1. **Pastikan Python 3.9+ sudah terpasang** di komputer kamu.
2. **Clone atau ekstrak project ini**, lalu buka folder project:
   ```bash
   git clone [https://github.com/irsyazaelani/Facebook-Downloader.git](https://github.com/irsyazaelani/Facebook-Downloader.git)
   cd Facebook-Downloader
   ```
3. **Install library yang dibutuhkan:**
   ```bash
   pip install -r requirements.txt
   ```
4. **Jalankan server lokal:**
   ```bash
   python server.py
   ```
5. **Buka di browser:** Kunjungi `http://127.0.0.1:5000`.

## Cara Deploy ke Vercel
1. **Upload seluruh file** ke folder paling luar (*root*) repository GitHub kamu.
2. Buka [vercel.com](https://vercel.com) → **Add New...** → **Project**.
3. Pilih repository **Facebook-Downloader** dan klik **Deploy**.
4. Tunggu proses *build* hingga status **Ready**, lalu akses link domain Vercel kamu.

## Cara Menggunakan
1. Pastikan video atau Reels Facebook yang akan diunduh diatur ke **Publik** (bukan grup privat atau postingan khusus teman).
2. Salin link video Facebook (`facebook.com/...` atau `fb.watch/...`).
3. Tempel link pada kolom input di bagian bawah layar dan tekan **Enter**.
4. Pilih kualitas **HD MP4**, **SD MP4**, atau **Audio**, lalu klik **Download File**.
