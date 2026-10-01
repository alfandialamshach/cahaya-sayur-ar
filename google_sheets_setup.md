# Panduan Menghubungkan Google Sheets untuk Edit Harga Cahaya Sayur AR

Panduan ini berisi langkah-langkah mudah menghubungkan spreadsheet **Google Sheets** ke website Cahaya Sayur AR agar Anda bisa mengubah harga dan data produk langsung dari HP/Laptop tanpa database dan tanpa koding!

---

## Langkah 1: Buat Google Sheet Baru

1. Buka [Google Sheets](https://sheets.google.com/) dan buat Spreadsheet baru (*Blank spreadsheet*).
2. Beri nama spreadsheet, misalnya: **Data Produk Cahaya Sayur AR**.

---

## Langkah 2: Buat Header Kolom (Baris Pertama)

Di baris ke-1 (*Row 1*), buat nama-nama kolom berikut (huruf kecil):

| A | B | C | D | E | F | G | H | I | J | K |
|---|---|---|---|---|---|---|---|---|---|---|
| `id` | `name` | `slug` | `price` | `originalPrice` | `category` | `categoryName` | `unit` | `image` | `stock` | `featured` |

### Penjelasan Isi Kolom:
- **`id`**: Angka unik produk (contoh: `1`, `2`, `3`).
- **`name`**: Nama produk (contoh: `Bayam Segar Hydroponik`).
- **`slug`**: URL unik produk (contoh: `bayam-segar-hydroponik`).
- **`price`**: Harga diskon / harga jual utama (contoh: `6500`). **Hanya angka tanpa Rp atau titik**.
- **`originalPrice`**: Harga asli sebelum diskon (contoh: `8000`). **Hanya angka**.
- **`category`**: Kategori slug (`sayuran`, `bumbu-dapur`, `kebutuhan-pokok`, atau `paket-hemat`).
- **`categoryName`**: Nama tampilan kategori (contoh: `Sayuran Segar`).
- **`unit`**: Satuan (contoh: `250 gram` atau `1 kg`).
- **`image`**: Link gambar Unsplash / URL foto produk.
- **`stock`**: Jumlah stok (contoh: `45`).
- **`featured`**: `true` (tampil di halaman depan) atau `false`.

---

## Langkah 3: Publikasikan Google Sheet ke Web (Publish to Web)

1. Di Google Sheets, klik menu **File** -> **Bagikan (Share)** -> **Publikasikan ke Web (Publish to web)**.
2. Pada bagian *Link / Tautan*, ubah opsi **Seluruh Dokumen (Entire Document)** atau **Lembar 1 (Sheet1)**.
3. Ubah format dari *Halaman Web (Web page)* menjadi **Comma-separated values (.csv)**.
4. Klik tombol **Publikasikan (Publish)**.
5. Salin (copy) link CSV yang dihasilkan. Contoh link akan tampak seperti:
   `https://docs.google.com/spreadsheets/d/e/2PACX-1vX.../pub?output=csv`

---

## Langkah 4: Masukkan Link ke Website (Environment Variable)

1. Buat atau edit file `.env.local` di folder utama proyek Anda.
2. Tambahkan baris berikut:

```env
NEXT_PUBLIC_GOOGLE_SHEETS_CSV_URL=https://docs.google.com/spreadsheets/d/e/2PACX-1vX.../pub?output=csv
```

*(Ganti link di atas dengan link CSV dari Google Sheets Anda)*.

3. Jika di-deploy ke **Vercel**:
   - Masuk ke **Dashboard Vercel -> Project Settings -> Environment Variables**.
   - Tambahkan Key: `NEXT_PUBLIC_GOOGLE_SHEETS_CSV_URL` dengan Value link CSV Google Sheet Anda.

---

## Selesai! 🎉

Sekarang setiap kali Anda mengubah harga atau stok di Google Sheets, website akan otomatis memperbarui harga untuk seluruh pembeli! jika terjadi gangguan koneksi ke Google Sheets, website akan tetap **100% aman** karena otomatis beralih ke data lokal bawaan.
