# Mindscape

> **Ritme kerja yang lebih jujur, tanpa mengintip hidupmu.**

Mindscape adalah aplikasi web refleksi kesejahteraan dan ritme kerja. Aplikasi membantu pengguna mengenali pola stres, fokus, tidur, dan kebiasaan kerja dengan membandingkannya terhadap **baseline pribadi sendiri** — bukan norma umum — serta menjelaskan angka di balik setiap insight.

Dibuat oleh **SSS (Selingkuhan Sirkel Sebalah)** untuk SDG 3.

**Repositori Backend:** [`BackendMindScape`](https://github.com/SSS-Selingkuhhan-sirkel-sebelah/BackendMindScape)

> **Disclaimer:** Mindscape bukan alat diagnosis dan tidak menggantikan tenaga profesional kesehatan jiwa. Semua skor, prediksi, dan saran bersifat alat refleksi.

## Kredensial Akses & Demo

Mindscape menyediakan dua cara untuk mencoba aplikasi tanpa harus membuat akun baru.

### 1. Mode Demo (30 Hari)

Gunakan tombol **Coba Demo** pada halaman landing untuk langsung masuk ke aplikasi menggunakan data sintetis selama 30 hari.

- Tidak memerlukan registrasi atau login.
- Menggunakan data sintetis yang deterministik.
- Dapat digunakan untuk menjelajahi fitur utama Mindscape.
- Data demo terpisah dari data akun pengguna asli.

### 2. Akun Testing

Untuk mencoba aplikasi menggunakan akun pengujian, gunakan kredensial berikut:

| Informasi | Kredensial |
|---|---|
| Email | `fauzan@gmail.com` |
| Password | `12345678` |

**Catatan:** Akun ini disediakan untuk keperluan pengujian dan demonstrasi aplikasi. Gunakan Mode Demo jika hanya ingin menjelajahi fitur tanpa menggunakan akun.


---

## Fitur Utama

- **Landing & Mode Demo** — Coba Demo satu klik dengan 30 hari data sintetis deterministik, tanpa mendaftar.
- **Akun & Onboarding Consent** — Daftar/masuk dengan cookie HttpOnly `ms_at`; toggle izin per sinyal dan mati secara default.
- **Ringkasan Harian (`/app`)** — Skor stres/fokus vs baseline, tren 14 hari, insight utama, dan kartu "Kenapa saya bilang ini?".
- **Check-in Harian (`/app/checkin`)** — Mood, energi, stres, tidur, catatan, tag, serta riwayat 7 hari.
- **Focus Room (`/app/focus`)** — Timer fokus, tugas, catatan sesi, suara ambient Web Audio, dan pengiriman agregat window 5 menit tanpa isi ketikan.
- **Focus DNA (`/app/focus-dna`)** — Pola jam emas/stabil/lesu, durasi optimal, dan jadwal yang dapat disimpan.
- **Prediksi 7 Hari (`/app/prediksi`)** — Proyeksi risiko burnout dengan regresi linear atau Holt-Winters, disertai rentang dan faktor pendorong.
- **Coach AI (`/app/coach`)** — Insight dan chat refleksi berbasis ringkasan angka, dengan fallback deterministik bila LLM tidak tersedia.
- **Safety Net (`/bantuan`)** — Deteksi krisis rule-based, ruang bantuan resmi (119 ext. 8, darurat 112), dan penjedaan quest.
- **Jam Produktif & Micro-break** — Pelacakan aktivitas, ritme per jam, latihan napas, dan istirahat singkat.
- **Laporan Mingguan** — Ringkasan metrik 7 hari, pertanyaan refleksi, dan mode cetak/PDF lewat print stylesheet.
- **Pusat Privasi (`/app/privasi`)** — Kelola consent per sinyal dan hapus seluruh data akun.
- **Tema & Aksesibilitas** — Light/dark/system, dukungan keyboard, focus ring, dan `prefers-reduced-motion`.

---

## Arsitektur

Aplikasi adalah **SPA SvelteKit** yang berkomunikasi dengan Mindscape API melalui JSON dan cookie HttpOnly. Tidak ada token yang disimpan di `localStorage`.

```mermaid
flowchart LR
	Browser["Browser<br/>SvelteKit + Svelte 5"] -->|"/api & /healthz<br/>(proxy dev)"| API["Mindscape API<br/>/api/v1"]
	Browser -.->|"HTTPS production"| API
	API --> DB[("PostgreSQL")]
	API -.-> LLM["LLM (opsional)"]
```

### Stack

| Layer        | Teknologi                                                                    |
| ------------ | ---------------------------------------------------------------------------- |
| Framework    | SvelteKit + Svelte 5 (runes), TypeScript strict                              |
| Build        | Vite, `@sveltejs/adapter-auto`, `@tailwindcss/vite`                          |
| Styling & UI | Tailwind CSS v4, token CSS, `bits-ui`, `@lucide/svelte`, `tailwind-variants` |
| Motion       | `motion`, CSS transition, View Transition API, menghormati reduced motion    |
| Font         | Fraunces, Plus Jakarta Sans, JetBrains Mono (font lokal)                     |
| Store        | Runes `.svelte.ts`: auth, consent, workspace, check-in, safety, tema, dll.   |
| Kualitas     | `svelte-check`, ESLint typed, Prettier, `bun test`                           |
| Runtime      | Bun (disarankan), `bun.lock`                                                 |

### Struktur Direktori

```text
apps/web/
├── .env.example              # Contoh env API
├── static/                   # Aset statis
├── src/
│   ├── app.css               # Tailwind v4, font, token, theme inline
│   ├── app.html              # Shell HTML + init tema
│   ├── routes/
│   │   ├── +page.svelte      # Landing & demo
│   │   ├── masuk/            # Login / daftar
│   │   ├── onboarding/       # Consent awal
│   │   ├── tentang/ bantuan/ # Tentang & safety net
│   │   ├── dev/komponen/     # Katalog komponen QA
│   │   └── app/              # Ringkasan, focus, checkin, focus-dna,
│   │                         # prediksi, coach, privasi
│   └── lib/
│       ├── api/              # HTTP client + mapper endpoint
│       ├── components/       # ui/, domain/, layout/, checkin/
│       ├── config/           # Site/tim & konfigurasi safety
│       ├── mock/             # Data demo & fixture
│       ├── stores/           # State reaktif (.svelte.ts)
│       ├── styles/tokens.css # Token warna light/dark
│       ├── types/            # Tipe domain & UI
│       └── utils/            # Format, sesi, check-in, forecast, dll.
├── vite.config.ts            # Proxy API, Tailwind, SvelteKit
├── tsconfig.json
├── eslint.config.js
└── prettier.config.js
```

### Sesi dan Data

- Sesi menggunakan cookie **HttpOnly `ms_at`** dengan `credentials: 'include'`; tidak ada refresh token di client.
- Respons `401` mengirim event `mindscape:auth-expired` untuk membersihkan state dan mengarahkan ke `/masuk`.
- Mode sesi dibedakan eksplisit: `resolving`, `guest`, `demo`, `account`; data demo tidak pernah bocor ke akun asli.
- Respons `403 CONSENT_REQUIRED` diarahkan ke banner consent sesuai `details.signal`.
- `workspace.svelte.ts` menjadi cache lintas halaman agar perpindahan tab tidak berkedip kembali ke data kosong/demo.

---

## Setup

### Prasyarat

- **Bun** (disarankan, repo memakai `bun.lock`)
- **Git** dan browser modern

### Langkah

```bash
# 1. Masuk ke folder aplikasi web
cd Mindscape/apps/web

# 2. Install dependensi
bun install

# 3. Salin konfigurasi environment
cp .env.example .env

# 4. Jalankan dev server
bun run dev
```

Buka URL yang ditampilkan Vite (biasanya `http://localhost:5173`). Untuk membuka otomatis:

```bash
bun run dev -- --open
```

### Environment

| Variabel            | Fungsi                                                                                         |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL` | Base URL API lengkap `/api/v1`. Kosongkan saat dev lokal untuk memakai proxy Vite (`/api/v1`). |
| `API_PROXY_TARGET`  | Origin backend tujuan proxy `/api` dan `/healthz` pada dev/preview.                            |

Contoh `.env` untuk dev lokal (cookie tetap first-party):

```env
VITE_API_BASE_URL=
API_PROXY_TARGET=https://api-mindscape.kicauorgspark.my.id
```

Bila ingin memanggil API langsung tanpa proxy, isi `VITE_API_BASE_URL` dengan origin API beserta `/api/v1`.

### Build dan Preview

```bash
bun run build
bun run preview
```

Konfigurasi memakai `@sveltejs/adapter-auto`; sesuaikan adapter dengan hosting target bila diperlukan.

---

## Script Proyek

| Script            | Kegunaan                                              |
| ----------------- | ----------------------------------------------------- |
| `bun run dev`     | Dev server dengan HMR dan proxy API                   |
| `bun run build`   | Build produksi                                        |
| `bun run preview` | Preview build produksi                                |
| `bun run check`   | Typecheck Svelte + TypeScript (sync + `svelte-check`) |
| `bun run test`    | Unit test (`bun test`)                                |
| `bun run lint`    | Cek Prettier + ESLint                                 |
| `bun run format`  | Format otomatis Prettier                              |
| `bun run prepare` | Sinkronisasi tipe SvelteKit                           |

---

## Testing & Kualitas

```bash
bun run check
bun run lint
bun run test
bun run build
```

- Unit test berada di samping modul (`src/lib/**/*.test.ts`), mencakup API client, check-in, forecast, point system, dan sesi.
- ESLint memakai `typescript-eslint` type-checked, `eslint-plugin-svelte`, dan `eslint-config-prettier`.
- Prettier: tab, single quote, tanpa trailing comma, lebar 100.
- TypeScript: `strict` dengan tipe SvelteKit ter-generate.

---

## Privasi & Batasan

- **Tidak pernah direkam:** isi ketikan/keystroke, URL/nama/isi halaman, kamera, mikrofon, screenshot, clipboard, atau isi file.
- **Data untuk LLM:** hanya ringkasan angka (dan pesan chat untuk fitur chat) dengan consent `coach_llm`; tanpa nama, email, catatan check-in, atau data mentah per window. Pesan krisis tidak pernah dikirim ke LLM.
- **Safety net** selalu tersedia tanpa consent dan tidak memakai LLM.
- **Bukan diagnosis:** prediksi memakai rentang statistik sederhana, dan data demo bersifat sintetis.
- Belum ada verifikasi email, reset password, atau ekspor data JSON pada iterasi ini.

---

## Dokumentasi Terkait

- [`docs/design.md`](../../docs/design.md) — token, komponen, dan keputusan desain.
- [`docs/user_flow.md`](../../docs/user_flow.md) — alur pengguna, endpoint, dan state.
- [`docs/implementation.md`](../../docs/implementation.md) — ruang lingkup implementasi UI/UX.
- [`docs/implementation-be.md`](../../docs/implementation-be.md) — acuan backend.
- [`docs/PRD Mindscape - Techcomfest 2027 Web Application.pdf`](<../../docs/PRD Mindscape - Techcomfest 2027 Web Application.pdf>) — PRD produk.
