# Next Studio — Worker Render Video (Editly + ffmpeg)

Folder ini adalah **worker terpisah** dari aplikasi Next.js (Vercel), karena
proses render video dengan `Editly` + `ffmpeg` membutuhkan waktu & CPU lebih
besar daripada batas *serverless function* Vercel.

## Apa yang dikerjakan worker ini?
1. Memantau tabel `render_jobs` di Supabase dengan urutan **fair-queue**:
   akun dengan `daily_usage_at_enqueue` paling kecil diproses lebih dulu.
2. Mengklaim 1 job secara atomik (`queued` → `processing`).
3. Mengonversi JSON edit-spec (hasil validasi Zod — bukan kode JS mentah) ke
   format Editly lalu merendernya menjadi file `.mp4`.
   *(Jika Editly belum terpasang/gagal di komputer ringan, otomatis fallback ke
   `ffmpeg` langsung.)*
4. Meng-upload file `.mp4` ke storage privat (**Supabase Storage** bucket
   `rendered-videos` untuk tahap uji coba awal; siap pindah ke Cloudflare R2).
5. Menyimpan metadata ke tabel `rendered_videos` dengan status **Checkpoint 2**
   (`pending_review`) dan masa retensi **7 hari**.

## Cara Menjalankan di Komputer Lokal (Pemula)

### 1. Pastikan `ffmpeg` sudah terpasang
Cek di terminal:
```powershell
ffmpeg -version
```
Jika belum ada di Windows, install via winget:
```powershell
winget install Gyan.FFmpeg
```
Lalu tutup & buka ulang terminal VS Code.

### 2. Install dependensi worker
```powershell
cd worker
npm.cmd install --no-optional
```
> *Catatan:* flag `--no-optional` disarankan di Windows jika Anda belum memasang
> toolchain build C++ untuk library grafis Editly — worker tetap menghasilkan
> file `.mp4` sungguhan melalui fallback `ffmpeg`. Di server Linux/Docker
> (`Dockerfile`), Editly otomatis terpasang penuh.

### 3. Pastikan bucket Supabase Storage siap
Di Supabase Dashboard → **Storage** → **New bucket**:
- Nama: **`rendered-videos`**
- **Public bucket: OFF (Private)**

Worker otomatis membaca `NEXT_PUBLIC_SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY`
dari file `../.env.local` di root proyek!

### 4. Jalankan worker
```powershell
npm.cmd start
```
Untuk memproses 1 job lalu berhenti otomatis:
```powershell
npm.cmd run once
```

## Deploy ke Railway / VPS (Online 24 Jam)
1. Buat service baru di Railway/Render dari repo GitHub ini.
2. Set **Root Directory** ke `worker` (otomatis memakai `worker/Dockerfile`).
3. Isi Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_STORAGE_BUCKET=rendered-videos` *(opsional)*
   - `WORKER_POLL_MS=5000` *(opsional)*
4. Deploy!
