# Panduan Migrasi Storage: Supabase Storage → Cloudflare R2

Saat ini proyek memakai **Supabase Storage** (bucket privat `rendered-videos`)
sebagai penyimpanan sementara untuk uji coba awal karena tidak membutuhkan
kartu kredit.

**Kabar baik:** seluruh struktur database (`rendered_videos`), kuota 500 MB/akun,
retensi 7 hari, dan Checkpoint 2 sudah dirancang supaya **pindah ke Cloudflare R2
nanti tidak perlu mengubah tabel atau menghapus akun user**.

Ikuti langkah di bawah **kapan saja Anda sudah berhasil mengaktifkan Cloudflare R2**.

---

## Langkah 1 — Buat Bucket di Cloudflare R2

1. Login ke https://dash.cloudflare.com
2. Di sidebar kiri, buka **R2 Object Storage**.
3. Jika diminta aktivasi, selesaikan verifikasi pembayaran (bisa pakai kartu debit
   berlogo Visa/Mastercard dengan transaksi internasional aktif, atau PayPal).
   *Selama pemakaian di bawah 10 GB/bulan, tagihannya tetap **\$0 / gratis**.*
4. Klik **Create bucket**.
5. Beri nama bucket, misalnya: `ai-video-storage`.
6. Biarkan bucket bersifat **Private** (JANGAN aktifkan Public Access — aplikasi kita
   memakai *signed URL* sementara agar video aman).

## Langkah 2 — Buat R2 API Token

1. Di halaman R2, klik **Manage R2 API Tokens** → **Create API token**.
2. Isi nama token (mis. `next-studio-app`).
3. Pilih izin: **Object Read & Write**.
4. Pilih **Apply to specific buckets only** → pilih `ai-video-storage`.
5. Klik **Create API Token**.
6. **Catat sekarang** (hanya tampil satu kali!):
   - `Account ID` (juga terlihat di URL dashboard Cloudflare)
   - `Access Key ID`
   - `Secret Access Key`

## Langkah 3 — Isi Environment Variables

Buka `.env.local` di root proyek, lalu isi 4 baris berikut:

```env
R2_ACCOUNT_ID=isi_account_id_anda
R2_ACCESS_KEY_ID=isi_access_key_id_anda
R2_SECRET_ACCESS_KEY=isi_secret_access_key_anda
R2_BUCKET_NAME=ai-video-storage
```

> Jika aplikasi sudah di-deploy ke **Vercel**, tambahkan 4 variabel yang sama di:
> Vercel → Project Settings → **Environment Variables**.

## Langkah 4 — Install SDK S3-Compatible

Jalankan di terminal VS Code (PowerShell Windows):

```powershell
npm.cmd install @aws-sdk/client-s3 @aws-sdk/s3-request-presigner
```

## Langkah 5 — Beri Tahu Saya (AI) untuk Mengaktifkan Handler R2

Setelah Langkah 1–4 selesai, cukup ketik di chat:

> *"Saya sudah berhasil membuat akun Cloudflare R2 dan mengisi 4 variabel R2 di `.env.local`. Tolong aktifkan signed URL & cleanup untuk Cloudflare R2."*

Saya akan langsung:
1. Memeriksa koneksi ke bucket R2 Anda (tanpa mencetak secret key).
2. Mengaktifkan `GetObject` signed URL sementara & `DeleteObject` di
   `src/storage-approval/storage-provider.ts`.
3. Menguji `tsc`, `lint`, dan `build`.
4. Memperbarui status di `CLAUDE.md`.

---

## Catatan untuk Uji Coba Sekarang (Selama Masih Pakai Supabase Storage)

Supaya download video di tahap uji coba bisa langsung dicoba sebelum R2 aktif:
1. Buka Supabase Dashboard → **Storage** → **New bucket**.
2. Beri nama: **`rendered-videos`**.
3. Pastikan opsi **Public bucket** **DIMATIKAN (Private)**.
4. Klik **Save**.

*Batas free tier Supabase Storage adalah 1 GB total, jadi cocok untuk uji coba awal
1–5 akun. Setelah pengguna bertambah atau Anda sudah siap rilis publik, pindah ke
Cloudflare R2 mengikuti Langkah 1–5 di atas.*
