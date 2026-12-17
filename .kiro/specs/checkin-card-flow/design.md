# Design Document

## Overview

Fitur ini mengganti form check-in panjang di `src/routes/app/checkin/+page.svelte` dengan alur tiga kartu soal. Halaman bergerak di antara tiga fase tampilan: `loading`, `flow`, dan `thanks`. Pada fase `flow`, satu kartu tampil pada satu waktu dan berganti dengan animasi. Setiap opsi Mood, Energi, Stres, dan Tag memiliki bubble keterangan. Setelah data tersimpan, fase berpindah ke `thanks`, jendela "Riwayat 7 Hari Terakhir" terbuka dan melebar, dan user bisa memulai Update_Mode dari layar terima kasih.

Prinsip desain:

- **Logika dipisah dari tampilan.** Keputusan alur (urutan kartu, kelengkapan, kapan auto-advance, fase awal, transisi fase, lebar jendela Riwayat) ditulis sebagai fungsi murni di `src/lib/utils/checkinFlow.ts`. Teks keterangan ditulis di `src/lib/utils/checkinHints.ts`. Keduanya tidak mengimpor DOM, store, atau jaringan, sehingga dapat diuji dengan `bun test`, yang saat ini dipakai untuk util (`pointSystem.test.ts`, `session.test.ts`, `api.test.ts`).
- **Penyimpanan tidak diubah.** `handleSubmit` dipertahankan sebagai `submitCheckin()` tanpa argumen event. Isinya tetap: `upsertCheckin`, `safetyStore` dan `goto('/bantuan')`, `workspace.upsertLocalCheckin`, `recomputeInsights`, dan penanganan consent. Yang berubah hanya pemicunya (tombol "Selesai" atau "Perbarui" di Card 3) dan apa yang terjadi setelah sukses (fase `thanks`).
- **State isian tetap di halaman.** `mood`, `energy`, `subjectiveStress`, `bedTime`, `wakeTime`, `selectedTags`, dan `note` tetap berada di `+page.svelte` dan di-bind ke komponen kartu. Berpindah kartu hanya mengubah indeks langkah, sehingga isian tidak hilang saat user menekan "Kembali".
- **Tanpa dependensi baru.** Animasi memakai `fly`/`fade` dari `svelte/transition`, token `DURATION` dan `motionSafe`, kelas `.glass`, `.press`, dan `.anim-water-ripple` yang sudah ada.

### Keputusan desain dan alasannya

| Keputusan | Alasan |
|---|---|
| Auto-advance dipicu dari handler pilihan, bukan `$effect` | Dengan `$effect`, kartu 1 yang tampil kembali lewat "Kembali" dengan isian terisi akan langsung maju lagi (melanggar Req 3.4). Handler hanya berjalan saat user benar-benar memilih. |
| Mood wajib untuk "Lanjut"; Energi wajib (dijawab eksplisit) hanya untuk auto-advance | Energi punya nilai awal 3 dan dikirim ke server. Bila Energi diwajibkan untuk "Lanjut", user yang puas dengan nilai awal terhambat. Untuk auto-advance perlu tanda bahwa user sudah memilih Energi, yaitu `energyAnswered`. |
| Kelengkapan Card 2 menuntut durasi tidur valid | Validasi `sleepCalc.valid` yang ada di `handleSubmit` dipindahkan ke "Lanjut" Card 2, sehingga error tidak baru muncul di Card 3. |
| Fase `thanks` dibuka otomatis hanya saat masuk fase | Efek auto-open hanya berjalan pada transisi ke `thanks`. Bila user meminimalkan jendela sesudahnya, pilihannya dihormati. |
| Demo dan tamu tidak memakai data server untuk menentukan fase | Sesuai keputusan user: status ditentukan per sesi lewat `Session_Done_Flag`. `checkin.savedCountToday` bernilai 1 secara default dan tidak dapat dipakai. |
| Bubble dibuat sendiri, bukan `bits-ui` Tooltip | Tooltip `bits-ui` tidak terbuka pada sentuhan, sedangkan Req 6.1 mewajibkannya. Komponen kecil sendiri juga dapat mengatur perataan tepi dan auto-hide 2 detik. |
| Pengujian memakai enumerasi penuh, bukan library property-based | Req 15.4 melarang dependensi baru. Domain input kecil (langkah 1–3, level 1–5, 3 mode sesi, 3 fase), sehingga enumerasi penuh setara dengan pengujian properti. Untuk string tag acak dipakai generator deterministik kecil di file test. |

## Architecture

```mermaid
flowchart TD
    Page["+page.svelte<br/>(state isian, fase, penyimpanan)"]
    Logic["checkinFlow.ts<br/>(fungsi murni)"]
    Hints["checkinHints.ts<br/>(teks + resolver)"]
    Flow["CheckinFlow.svelte<br/>(tumpukan kartu + navigasi)"]
    Thanks["CheckinThanks.svelte"]
    Stress["StressSlider.svelte"]
    Bubble["HintBubble.svelte"]
    Mood["MoodSelector.svelte<br/>(+ prop hints)"]
    Chip["TagChip.svelte"]
    Scenery["CheckinScenery.svelte<br/>(latar SVG pemandangan)"]
    Scene["checkinScene.ts<br/>(posisi matahari)"]
    Store["checkin.svelte.ts<br/>(+ completedInSession)"]
    Win["History_Window<br/>(tetap di +page.svelte)"]

    Page --> Logic
    Page --> Flow
    Page --> Thanks
    Page --> Win
    Page --> Store
    Flow --> Logic
    Flow --> Mood
    Flow --> Stress
    Flow --> Chip
    Flow --> Bubble
    Mood --> Bubble
    Flow --> Scenery
    Thanks --> Scenery
    Scenery --> Scene
    Stress --> Bubble
    Flow --> Hints
    Mood --> Hints
```

### Diagram fase

```mermaid
stateDiagram-v2
    [*] --> loading: akun pribadi, data server belum dimuat
    [*] --> flow: demo/tamu tanpa flag
    [*] --> thanks: demo/tamu dengan flag
    loading --> flow: dimuat, belum ada check-in hari ini
    loading --> thanks: dimuat, check-in hari ini sudah ada
    flow --> thanks: saveSuccess
    flow --> flow: saveFailure (tetap di Card 3)
    thanks --> flow: startUpdate (Card 1, Update_Mode)
    flow --> thanks: cancelUpdate (tanpa simpan)
```

### Alur kartu

```mermaid
sequenceDiagram
    participant U as User
    participant F as CheckinFlow
    participant L as checkinFlow.ts
    participant P as +page.svelte
    U->>F: pilih Mood lalu Energi (Card 1)
    F->>L: shouldScheduleAutoAdvance(1, jawaban, isUpdating)
    L-->>F: true
    F->>F: timer 450 ms (batal bila pilihan berubah)
    F->>P: step = 2 (fly maju)
    U->>F: Lanjut (Card 2)
    F->>L: isCardComplete(2, jawaban)
    U->>F: Selesai (Card 3)
    F->>P: submitCheckin()
    P->>P: upsertCheckin + sinkron store + recomputeInsights
    P->>L: transitionPhase(state, saveSuccess)
    L-->>P: phase = thanks
    P->>P: buka History_Window (480 px)
```

## Components and Interfaces

### `src/lib/utils/checkinFlow.ts` (fungsi murni)

```ts
export type CardStep = 1 | 2 | 3;
export type Phase = 'loading' | 'flow' | 'thanks';
export type SessionMode = 'account' | 'demo' | 'guest';

export const TOTAL_STEPS = 3;
export const AUTO_ADVANCE_DELAY_MS = 450;
export const HINT_AUTO_HIDE_MS = 2000;
export const HISTORY_WIDTH_DEFAULT_PX = 430;
export const HISTORY_WIDTH_THANKS_PX = 480;

export const CARD_QUESTIONS: Record<CardStep, readonly string[]>;
// 1: ['mood','energy'], 2: ['stress','sleep'], 3: ['tags','note']

export interface CardAnswers {
	mood: number;            // 0 = belum dipilih, 1..5
	energyAnswered: boolean; // true bila user memilih Energi secara eksplisit
	sleepValid: boolean;     // hasil sleepCalc.valid
}

export function clampStep(n: number): CardStep;
export function nextStep(step: CardStep): CardStep;
export function prevStep(step: CardStep): CardStep;
export function getNavigation(step: CardStep): {
	showBack: boolean; showNext: boolean; showFinish: boolean;
};
export function formatStepLabel(step: CardStep): string;        // "n/3"
export function formatStepAnnouncement(step: CardStep): string; // "Langkah n dari 3"
export function isCardComplete(step: CardStep, a: CardAnswers): boolean;
export function shouldScheduleAutoAdvance(
	step: CardStep, a: CardAnswers, isUpdating: boolean
): boolean;
export function createAutoAdvanceTimer(
	onFire: () => void,
	timers?: { set: typeof setTimeout; clear: typeof clearTimeout },
	delayMs?: number
): { schedule(): void; cancel(): void };

export interface PhaseInput {
	mode: SessionMode;
	serverLoaded: boolean;
	hasServerToday: boolean;
	sessionDone: boolean;
}
export function resolveInitialPhase(i: PhaseInput): Phase;

export interface FlowState { phase: Phase; step: CardStep; isUpdating: boolean }
export type FlowEvent = 'saveSuccess' | 'saveFailure' | 'startUpdate' | 'cancelUpdate';
export function transitionPhase(s: FlowState, e: FlowEvent): FlowState;

export function getHistoryWindow(phase: Phase): { autoOpen: boolean; widthPx: number };
export function getFinishLabel(isUpdating: boolean): 'Selesai' | 'Perbarui';
export function resolveBubbleAlign(index: number, total: number): 'start' | 'center' | 'end';

export interface FormState {
	mood: number; energy: number; subjectiveStress: number;
	tags: string[]; note: string;
}
export function toFormState(entry: Partial<FormState> | null): FormState; // clamp 1..5
```

Aturan inti:

- `nextStep(3)` mengembalikan 3 dan `prevStep(1)` mengembalikan 1. `clampStep` membulatkan dan membatasi ke 1..3.
- `getNavigation`: `showBack = step > 1`, `showNext = step < 3`, `showFinish = step === 3`.
- `isCardComplete`: Card 1 true bila `mood` 1..5. Card 2 true bila `sleepValid`. Card 3 selalu true.
- `shouldScheduleAutoAdvance`: true bila dan hanya bila `step === 1`, `!isUpdating`, `mood` 1..5, dan `energyAnswered`.
- `createAutoAdvanceTimer`: `schedule()` membatalkan timer sebelumnya lalu memasang yang baru. `cancel()` membersihkan timer. Parameter `timers` memungkinkan fake timer saat pengujian.
- `resolveInitialPhase`:

| mode | serverLoaded | hasServerToday | sessionDone | hasil |
|---|---|---|---|---|
| account | false | apa pun | apa pun | `loading` |
| account | true | true | apa pun | `thanks` |
| account | true | false | apa pun | `flow` |
| demo / guest | apa pun | apa pun | true | `thanks` |
| demo / guest | apa pun | apa pun | false | `flow` |

- `transitionPhase`:
  - `saveSuccess` mengembalikan `{ phase: 'thanks', step: 1, isUpdating: false }`.
  - `saveFailure` mengembalikan state yang sama tanpa perubahan.
  - `startUpdate` mengembalikan `{ phase: 'flow', step: 1, isUpdating: true }`.
  - `cancelUpdate` mengembalikan `{ phase: 'thanks', step: 1, isUpdating: false }`.
- `getHistoryWindow`: `thanks` mengembalikan `{ autoOpen: true, widthPx: 480 }`. `flow` dan `loading` mengembalikan `{ autoOpen: false, widthPx: 430 }`.
- `resolveBubbleAlign`: `total <= 1` atau indeks di tengah menghasilkan `center`. Indeks 0 menghasilkan `start`. Indeks `total - 1` menghasilkan `end`.

### `src/lib/utils/checkinHints.ts`

```ts
export type ScaleQuestion = 'mood' | 'energy' | 'stress';
export type ScaleLevel = 1 | 2 | 3 | 4 | 5;

export const MOOD_HINTS: Record<ScaleLevel, string>;
export const ENERGY_HINTS: Record<ScaleLevel, string>;
export const STRESS_HINTS: Record<ScaleLevel, string>;
export const TAG_HINTS: Record<string, string>;       // kunci: kode atau label tag
export const CATEGORY_HINTS: Record<string, string>;  // kunci: kategori tag
export const GENERAL_TAG_HINT: string;

export function getScaleHint(q: ScaleQuestion, level: ScaleLevel): string;
export function getTagHint(tag: { code: string; label: string; category?: string | null }): string;
```

`getTagHint` mencari berurutan: `TAG_HINTS[code]`, `TAG_HINTS[label]`, `CATEGORY_HINTS[category]`, lalu `GENERAL_TAG_HINT`. Hasilnya selalu string tidak kosong. Kunci `TAG_HINTS` diisi dari `CHECKIN_TAGS` di `src/lib/mock/demo.ts` saat implementasi.

Teks keterangan (draf, dapat disesuaikan saat implementasi selama tetap hangat dan tanpa istilah diagnosis):

| Soal | Level | Teks |
|---|---|---|
| Mood | 1 Berat | Pilih ini kalau hari ini terasa berat. Tidak apa-apa, jujur pada dirimu sudah cukup. |
| Mood | 2 Kurang | Pilih ini kalau suasana hatimu sedang kurang baik, tapi harimu masih bisa dijalani. |
| Mood | 3 Biasa | Pilih ini kalau harimu terasa datar, tidak terlalu baik dan tidak terlalu buruk. |
| Mood | 4 Cukup | Pilih ini kalau kamu merasa cukup nyaman dan lumayan ringan hari ini. |
| Mood | 5 Baik | Pilih ini kalau suasana hatimu sedang baik dan terasa lega. |
| Energi | 1 Sangat rendah | Pilih ini kalau tubuh dan pikiranmu terasa sangat lelah dan sulit digerakkan. |
| Energi | 2 Rendah | Pilih ini kalau tenagamu terasa tipis dan butuh istirahat lebih sering. |
| Energi | 3 Sedang | Pilih ini kalau tenagamu cukup untuk menjalani hari seperti biasa. |
| Energi | 4 Baik | Pilih ini kalau kamu merasa bertenaga dan siap mengerjakan banyak hal. |
| Energi | 5 Penuh | Pilih ini kalau tenagamu sedang penuh dan terasa mudah bergerak. |
| Stres | 1 Tenang | Pilih ini kalau pikiranmu terasa tenang dan tidak ada yang menekan. |
| Stres | 2 Ringan | Pilih ini kalau ada sedikit beban, tapi mudah kamu atasi. |
| Stres | 3 Sedang | Pilih ini kalau ada beban yang terasa, tapi masih bisa kamu kendalikan. |
| Stres | 4 Tinggi | Pilih ini kalau bebanmu terasa banyak dan mulai sulit ditanggung. |
| Stres | 5 Tertekan | Pilih ini kalau hari ini terasa sangat menekan. Kamu tidak sendirian. |
| Tag (umum) | - | Pilih kalau hal ini ikut memengaruhi harimu. |

### Komponen Svelte

**`HintBubble.svelte`** (`src/lib/components/ui/`)

```ts
type Props = {
	text: string;
	align?: 'start' | 'center' | 'end'; // dari resolveBubbleAlign
	children: Snippet<[{ describedby: string | undefined }]>;
};
```

- Pembungkus `<span class="relative inline-flex">` dengan handler `onpointerenter`/`onpointerleave` (mouse), `onfocusin`/`onfocusout`, dan `onpointerdown` untuk `pointerType` `touch` atau `pen`.
- Bubble tampil sebagai `<span role="tooltip" id=...>` dengan kelas `pointer-events-none absolute bottom-full z-30 mb-2`. Perataan `start` memakai `left-0`, `end` memakai `right-0`, dan `center` memakai `left-1/2 -translate-x-1/2`.
- Untuk sentuhan dan fokus keyboard, bubble disembunyikan otomatis setelah `HINT_AUTO_HIDE_MS`. Untuk hover mouse, bubble bertahan selama kursor di dalam. `Escape` menutup bubble.
- Snippet menerima `describedby` (id bubble saat tampil, `undefined` saat tersembunyi) untuk dipasang pada elemen opsi sebagai `aria-describedby`.
- Animasi masuk memakai fade dan scale singkat dengan `motionSafe(DURATION.state)`.
- Warna bubble mengikuti bagian "Palet Warna": `bg-deep text-on-deep border border-deep-border shadow-lift`, dengan ekor kecil bermotif sama.

**`MoodSelector.svelte`** menerima prop opsional `hints?: string[]` (5 teks). Bila ada, setiap `RadioGroup.Item` dibungkus `HintBubble`. Pemakaian lain tanpa `hints` tidak berubah.

**`StressSlider.svelte`** (`src/lib/components/checkin/`) berisi markup, handler, dan blok `<style>` slider Stres yang diekstrak dari halaman. Props: `bind:value` (`subjectiveStress`), `bind:slider` (`stressSlider`). Lima tombol label skala dibungkus `HintBubble` dengan `getScaleHint('stress', level)`.

**`checkinScene.ts`** (`src/lib/utils/`, fungsi murni)

```ts
export type SceneVariant = 1 | 2 | 3 | 'thanks';
export interface SceneConfig {
	sunX: number;    // 0..100 (% lebar), makin besar makin ke kanan
	sunY: number;    // 0..100 (% tinggi), makin kecil makin tinggi di langit
	glow: number;    // 0..1, kekuatan cahaya matahari
}
export function getSceneConfig(v: SceneVariant): SceneConfig;
```

Nilai: varian 1 `{ sunX: 18, sunY: 62, glow: 0.55 }` (pagi), varian 2 `{ sunX: 50, sunY: 30, glow: 0.8 }` (siang), varian 3 `{ sunX: 82, sunY: 62, glow: 0.55 }` (senja), dan `thanks` `{ sunX: 50, sunY: 46, glow: 0.7 }`.

**`CheckinScenery.svelte`** (`src/lib/components/checkin/`) menerima prop `variant: SceneVariant`. Komponen ini tidak memiliki state selain `variant`.

- Pembungkus: `<div aria-hidden="true" class="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">`. Pembungkus ini satu-satunya elemen yang memotong, sehingga Card dan Option tetap `overflow-visible` dan bubble tidak terpotong.
- `<svg viewBox="0 0 640 360" preserveAspectRatio="xMidYMax slice" class="h-full w-full">` dengan lapisan dari belakang ke depan: langit (gradasi vertikal), matahari beserta halo, bukit jauh, bukit dekat, gelombang jauh, dan gelombang dekat.
- Matahari berupa dua lingkaran (inti dan halo) di dalam `<g>` yang digeser dengan `transform: translate(...)` dan `transition: transform` selama `motionSafe(DURATION.drawer)` (CSS `transition-duration` dari variabel, 0 saat Reduced_Motion). Posisi dihitung dari `getSceneConfig(variant)`.
- Gelombang memakai `<g class="scene-wave-a">` dan `<g class="scene-wave-b">` yang dianimasikan dengan `wave-drift` dan `wave-drift-slow` dari `app.css`, hanya di dalam `@media (prefers-reduced-motion: no-preference)`. Hanya `transform` yang dianimasikan.
- Lapisan pemudaran: `<div>` di atas SVG dengan `bg-gradient-to-b from-surface via-surface/80 to-transparent` pada sekitar 55% bagian atas, sehingga area teks soal tetap bersih dan pemandangan hanya terlihat jelas di bagian bawah Card.
- Warna lapisan memakai token (lihat bagian "Palet Warna"), sehingga ikut berubah pada tema gelap tanpa kode tambahan.

**`CheckinFlow.svelte`** (`src/lib/components/checkin/`) memuat tiga kartu, indikator langkah, tombol navigasi, region `aria-live`, dan logika timer auto-advance. Props: nilai isian `bind:`, `step` (`bind:`), `isUpdating`, `saving`, `errorMsg`, `consentBlocked`, `consentMessage`, `sleepCalc`, `activityTags`, `onfinish`, `oncancel`, dan `onenableconsent`.

- Kartu aktif dibungkus `{#key step}` dengan `in:fly` dan `out:fly` (`x` mengikuti arah maju atau mundur, durasi `motionSafe(DURATION.drawer)`, `cubicOut`). Kartu masuk dan keluar menempati sel grid yang sama (`grid-area: 1 / 1`) supaya tinggi kontainer tidak melompat.
- Setiap kartu memakai `.glass` dan `relative`, berisi `CheckinScenery` (`variant={step}`) sebagai anak pertama dan isi kartu pada `relative z-10` di atasnya. Kartu dan pembungkus opsi tidak memakai `overflow-hidden`.
- Setelah `step` berubah, fokus dipindahkan ke `<h2 tabindex="-1">` Card_Title. Region `aria-live="polite"` diisi `formatStepAnnouncement(step)`.
- Handler pilihan Mood dan Energi memanggil `shouldScheduleAutoAdvance`. Bila true, `timer.schedule()` dipanggil. Bila false, `timer.cancel()`. `timer.cancel()` juga dipanggil saat `step` berubah dan saat komponen dibongkar (`onDestroy`).
- Tombol memakai `Button` yang ada dan kelas `.press`. Tombol "Lanjut" nonaktif saat `isCardComplete` false. Pesan "Pilih suasana hatimu terlebih dahulu." tampil di Card 1 saat Mood kosong.
- Strip consent dan pesan error tampil di Card 3. Tombol akhir memakai `getFinishLabel(isUpdating)`, `loading={saving}`, dan nonaktif saat `saving`.
- Tautan "Batal" tampil hanya saat `isUpdating`.

**`CheckinThanks.svelte`** menampilkan `HeartHandshake` dalam lingkaran `bg-teal-subtle` berbingkai `border-teal/40` dengan ikon `text-teal` dan ripple `.anim-water-ripple` (dimatikan lewat `motion-safe`/`motionSafe`), judul `text-heading` dengan kata aksen memakai `AccentText` seperti judul halaman, pesan terima kasih, pemisah, teks "Mau mengganti data check-in hari ini?", dan tombol "Klik di sini →" (`Button` varian `outline`, bentuk `pill`) yang memanggil `onupdate`. Ripple dipindah ke sini, karena kartu alur tidak lagi `overflow-hidden`.

**`+page.svelte`** menambah state `phase`, `step`, `isUpdating`, dan `energyAnswered`. Perubahan utama:

- Pemuatan: setelah `hydrateAndLoad` selesai, `serverLoaded = true`. `phase` dihitung lewat `resolveInitialPhase` bersama `hasServerToday` (ada `todayItem`) dan `checkin.completedInSession`. Selama `loading`, tampil `Skeleton`.
- Untuk `demo`, `hydrateAndLoad` tidak mengisi ulang `mood` dari server, sehingga Mood tetap belum terpilih (Req 11.9).
- `submitCheckin()` menggantikan `handleSubmit(e)`. Validasi Mood dan jam tidur dipertahankan. Setelah sukses: `transitionPhase(state, 'saveSuccess')`. Untuk demo dan tamu juga memanggil `checkin.markCompletedInSession()`. Saat `safety.active`, perilaku lama dipertahankan (`goto('/bantuan')`). Saat gagal: `transitionPhase(state, 'saveFailure')`, `saving` direset di `finally`.
- Update_Mode: `onupdate` memanggil `toFormState` dengan data hari ini (server untuk akun pribadi dan demo, `checkin.today` untuk tamu), mengisi state, lalu `transitionPhase(state, 'startUpdate')`. `energyAnswered` diatur true. `oncancel` memanggil `cancelUpdate` tanpa menyimpan.
- Jendela Riwayat: `$effect` yang memantau `phase` memanggil `getHistoryWindow(phase)`. Saat `autoOpen` true dan fase baru berubah ke `thanks`, `winMinimized = false`. Lebar kelas jendela dihitung dari `widthPx` (430 atau 480 px).
- Dihapus: `checkinPointPreview`, `previewStressIdx`, `previewFocusIdx`, impor `tierLabel`, dan markup kotak poin. `evaluateCheckinPoints` tetap diimpor karena dipakai panel inspeksi Riwayat.
- Header, aura mood (`ambientMoodBg`), dan badge "Diperbarui" tetap.

### `src/lib/stores/checkin.svelte.ts`

Menambah `completedInSession = $state(false)` dan `markCompletedInSession()` yang mengubahnya menjadi `true`. `syncIdentity` (saat identitas berganti) dan `reset()` mengembalikannya ke `false`. Penambahan sengaja minimal. Karena `.svelte.ts` memakai runes dan test yang ada hanya menguji util murni, perilaku store diverifikasi manual.

## Palet Warna

Semua warna memakai token di `src/lib/styles/tokens.css` lewat kelas Tailwind yang sudah terdaftar di `app.css` (`@theme inline`). Tidak ada warna hex baru, sehingga tema terang, gelap, dan `system` mengikuti otomatis. Satu-satunya pengecualian adalah aura mood `ambientMoodBg` yang sudah ada di halaman dan dipertahankan apa adanya.

| Elemen | Kelas / token | Terang → Gelap |
|---|---|---|
| Latar halaman | `bg-canvas` (dari layout) | `#f3f6f8` → `#0b1220` |
| Kartu soal | `.glass` (`--glass-bg`, `--glass-border`, `--shadow-soft`) | putih 72% → `#111b2e` 62% |
| Judul kartu dan layar terima kasih | `text-heading` | `#0b3547` → `#f1f5f9` |
| Kata aksen judul | `AccentText` (komponen yang ada) | mengikuti komponen |
| Teks soal dan keterangan | `text-heading` (soal), `text-ink-2` (keterangan), `text-ink-3` (bantu) | slate → slate terang |
| Opsi belum dipilih | `border-border-strong bg-surface text-ink-2`, hover `bg-subtle text-heading` | selaras `MoodSelector` |
| Opsi terpilih | `border-ocean bg-subtle text-heading shadow-soft` | `#0284c7` → `#38bdf8` |
| Ikon Mood | `text-amber`, `text-ocean`, `text-ink-3`, `text-ink-2`, `text-teal` (tetap seperti `MoodSelector`) | mengikuti token |
| Indikator langkah | aktif `bg-ocean`, selesai `bg-teal`, belum `bg-border-strong` | mengikuti token |
| Tombol "Lanjut", "Selesai", "Perbarui" | `Button variant="deep"` | navy `#0b3547` → biru `#38bdf8` |
| Tombol "Kembali" dan "Klik di sini →" | `Button variant="outline"`, bentuk `pill` | mengikuti komponen |
| Tautan "Batal" | `text-ocean hover:underline underline-offset-4` | seperti tautan "+ Tambah catatan" |
| Bubble keterangan | `bg-deep text-on-deep border border-deep-border shadow-lift` | navy `#0b3547` → `#111b2e` berbingkai `#24344d` |
| Lingkaran dan ripple terima kasih | `bg-teal-subtle border-teal/40`, ikon `text-teal`, ripple `border-teal/40` | `#0f766e` → `#2dd4bf` |
| Pesan Mood wajib dan error | `text-amber-ink` | `#904d00` → `#fcd34d` |
| Strip consent | `border-amber/45 bg-amber-tint/70 text-amber-ink` (sama dengan yang ada) | mengikuti token |
| Fokus keyboard | `:focus-visible` global (`--ocean`) | mengikuti token |
| Jendela Riwayat | `.glass` dengan `border-border-strong/80`, tidak berubah | mengikuti token |
| Langit pemandangan | gradasi `stop-color: var(--ocean)`, opasitas 0 di atas ke 0,14 di bawah | `#0284c7` → `#38bdf8` |
| Matahari dan halo | `var(--wave-amber)`, opasitas inti 0,9 dan halo mengikuti `glow` | `#fbbf24` di kedua tema |
| Bukit jauh dan dekat | `var(--ocean)` opasitas 0,10 dan `var(--teal)` opasitas 0,14 | mengikuti token |
| Gelombang jauh | `var(--wave-teal)` opasitas 0,22 | `#2dd4bf` di kedua tema |
| Gelombang dekat | `var(--teal)` opasitas 0,20 dengan tepi atas `var(--wave-baseline)` | `#0f766e` → `#2dd4bf` |
| Lapisan pemudaran | `from-surface via-surface/80 to-transparent` | `#ffffff` → `#111b2e` |

Catatan:

- Bubble memakai warna `deep` agar terbaca sebagai balon percakapan yang kontras di atas kartu putih pada tema terang, selaras dengan panel hero dan kartu `DeepPanel` di web. Pada tema gelap `--deep` sama dengan `--surface`, jadi bingkai `--deep-border` dan `shadow-lift` yang menjaga bubble tetap terlihat di atas kartu. Kontras ini diperiksa manual pada kedua tema. Bila kurang jelas di tema gelap, cadangannya `bg-subtle text-ink border-border-strong`.
- Kata "teal" pada requirement berarti token `--teal` (`#0f766e` terang, `#2dd4bf` gelap), bukan hex tetap.
- Tidak ada warna yang hanya membedakan status. Setiap status memiliki teks atau ikon pendamping.

## Data Models

```ts
// State halaman (tambahan)
let phase = $state<Phase>('loading');
let step = $state<CardStep>(1);
let isUpdating = $state(false);
let energyAnswered = $state(false);
let serverLoaded = $state(false);
let direction = $state<1 | -1>(1); // arah animasi kartu

// Turunan
const answers = $derived<CardAnswers>({
	mood,
	energyAnswered,
	sleepValid: sleepCalc.valid
});
const historyWindow = $derived(getHistoryWindow(phase));
```

- `energyAnswered` bernilai `false` saat alur dimulai dari awal dan menjadi `true` begitu user mengklik opsi Energi. Pada Update_Mode nilainya `true`, tetapi auto-advance tetap mati karena `isUpdating`.
- Data yang dikirim ke server tidak berubah (`CheckinUpsertPayload`).
- `FlowState` adalah `{ phase, step, isUpdating }` dan hanya dipakai sebagai masukan dan keluaran `transitionPhase`.

## Correctness Properties

*Properti adalah karakteristik yang harus berlaku pada semua eksekusi yang valid. Properti menjembatani spesifikasi yang dapat dibaca manusia dan jaminan kebenaran yang dapat diverifikasi mesin.*

Properti hanya mencakup logika murni. Tampilan, animasi, fokus, dan integrasi jaringan tidak dapat diuji dengan `bun test` di project ini (tidak ada test komponen), sehingga diverifikasi manual (lihat Testing Strategy).

### Property 1: Navigasi langkah tetap dalam batas dan konsisten

*Untuk setiap* langkah valid `s` dalam 1..3, `nextStep(s)` dan `prevStep(s)` selalu berada dalam 1..3. `nextStep(s)` sama dengan `s + 1` bila `s < 3` dan sama dengan 3 bila `s = 3`. `prevStep(s)` sama dengan `s - 1` bila `s > 1` dan sama dengan 1 bila `s = 1`. `getNavigation(s)` memberi `showBack` true tepat bila `s > 1`, `showNext` true tepat bila `s < 3`, dan `showFinish` true tepat bila `s = 3`.

**Validates: Requirements 1.1, 2.1, 2.2, 2.5, 2.7**

### Property 2: Label dan pengumuman langkah sesuai nomor kartu

*Untuk setiap* langkah valid `s`, `formatStepLabel(s)` sama dengan `"s/3"` dan `formatStepAnnouncement(s)` sama dengan `"Langkah s dari 3"`.

**Validates: Requirements 1.4, 4.2**

### Property 3: Kelengkapan kartu mengikuti jawaban

*Untuk setiap* kombinasi `mood` dalam 0..5, `energyAnswered`, dan `sleepValid`: `isCardComplete(1, a)` bernilai true tepat bila `mood` dalam 1..5; `isCardComplete(2, a)` bernilai true tepat bila `sleepValid` true; `isCardComplete(3, a)` selalu true.

**Validates: Requirements 2.4, 2.6, 2.8**

### Property 4: Keputusan auto-advance

*Untuk setiap* langkah, jawaban, dan `isUpdating`, `shouldScheduleAutoAdvance(step, a, isUpdating)` bernilai true tepat bila `step = 1`, `isUpdating` false, `mood` dalam 1..5, dan `energyAnswered` true. Pada semua kombinasi lain nilainya false, termasuk setiap kasus dengan `isUpdating` true.

**Validates: Requirements 3.1, 3.3, 3.6**

### Property 5: Hint skala tersedia untuk semua level

*Untuk setiap* soal dalam `mood`, `energy`, `stress` dan level 1..5, `getScaleHint` mengembalikan string tidak kosong yang tidak mengandung istilah diagnosis dari daftar terlarang (misalnya "depresi", "gangguan", "diagnosis", "klinis"). `getScaleHint('mood', 1)` sama dengan "Pilih ini kalau hari ini terasa berat. Tidak apa-apa, jujur pada dirimu sudah cukup."

**Validates: Requirements 5.3, 5.4, 5.5**

### Property 6: Resolusi hint tag berurutan dan tidak pernah kosong

*Untuk setiap* tag `{ code, label, category }`: bila `code` atau `label` ada di `TAG_HINTS`, hasilnya sama dengan teks khusus itu. Bila tidak dan `category` ada di `CATEGORY_HINTS`, hasilnya sama dengan teks kategori. Bila tidak keduanya, hasilnya sama dengan `GENERAL_TAG_HINT`. Dalam semua kasus, termasuk tag baru dengan kode, label, dan kategori acak atau kosong, hasilnya string tidak kosong.

**Validates: Requirements 5.6, 5.7, 5.8, 5.9**

### Property 7: Perataan bubble menjaga bubble di dalam tepi

*Untuk setiap* `total` dalam 1..10 dan indeks `i` dalam 0..total-1: `resolveBubbleAlign(i, total)` mengembalikan `start` bila `i = 0` dan `total > 1`, `end` bila `i = total - 1` dan `total > 1`, dan `center` pada kasus lain.

**Validates: Requirements 6.6**

### Property 8: Fase awal ditentukan mode sesi

*Untuk setiap* kombinasi `mode`, `serverLoaded`, `hasServerToday`, dan `sessionDone`: bila `mode = account` dan `serverLoaded` false, hasilnya `loading`. Bila `mode = account`, `serverLoaded` true, hasilnya `thanks` tepat bila `hasServerToday` true, dan `flow` bila false. Bila `mode` demo atau guest, hasilnya `thanks` tepat bila `sessionDone` true dan `flow` bila false, dan tidak bergantung pada `serverLoaded` maupun `hasServerToday`.

**Validates: Requirements 7.1, 11.1, 11.2, 11.3, 11.5, 11.6, 11.11**

### Property 9: Transisi fase

*Untuk setiap* state `{ phase, step, isUpdating }` valid: `saveSuccess` menghasilkan `{ phase: 'thanks', step: 1, isUpdating: false }`. `saveFailure` menghasilkan state yang sama persis dengan masukan. `startUpdate` menghasilkan `{ phase: 'flow', step: 1, isUpdating: true }`. `cancelUpdate` menghasilkan `{ phase: 'thanks', step: 1, isUpdating: false }`.

**Validates: Requirements 7.1, 9.1, 9.5, 9.6, 13.2**

### Property 10: Jendela Riwayat mengikuti fase

*Untuk setiap* `phase`, `getHistoryWindow(phase)` menghasilkan `{ autoOpen: true, widthPx: 480 }` bila `phase = thanks` dan `{ autoOpen: false, widthPx: 430 }` bila `phase` adalah `flow` atau `loading`.

**Validates: Requirements 8.1, 8.2, 8.3, 8.4**

### Property 11: Pemetaan data tersimpan ke form selalu valid

*Untuk setiap* entri check-in dengan nilai `mood`, `energy`, dan `subjectiveStress` berupa angka apa pun (termasuk di luar 1..5 atau pecahan) atau `null`, `toFormState` mengembalikan `mood`, `energy`, dan `subjectiveStress` bilangan bulat dalam 1..5 (dengan nilai bawaan 3 untuk Energi dan Stres bila kosong), serta `tags` berupa array dan `note` berupa string.

**Validates: Requirements 9.2**

### Property 12: Posisi matahari valid dan bergerak maju sepanjang kartu

*Untuk setiap* `SceneVariant` dalam `1`, `2`, `3`, `thanks`, `getSceneConfig` mengembalikan `sunX` dan `sunY` dalam 0..100 dan `glow` dalam 0..1. Untuk langkah 1, 2, 3, `sunX` meningkat secara ketat (`sunX(1) < sunX(2) < sunX(3)`), dan `sunY(2)` lebih kecil daripada `sunY(1)` maupun `sunY(3)`.

**Validates: Requirements 16.14, 16.15**

### Contoh dan kasus tepi yang diuji secara terpisah

- `getFinishLabel(true)` sama dengan "Perbarui" dan `getFinishLabel(false)` sama dengan "Selesai" (Req 9.3).
- Timer auto-advance dengan fake timer: `schedule()` dua kali berturut-turut hanya menjalankan `onFire` sekali dan memakai jeda dari panggilan terakhir. `cancel()` sebelum jeda berakhir membuat `onFire` tidak pernah dipanggil (Req 3.2, 3.5).
- `CARD_QUESTIONS` memuat pasangan soal sesuai Req 1.2.

## Error Handling

| Situasi | Perilaku |
|---|---|
| Mood belum dipilih saat menekan "Lanjut" | Tombol nonaktif, pesan "Pilih suasana hatimu terlebih dahulu." tampil di Card 1. |
| Jam tidur atau jam bangun tidak valid | "Lanjut" Card 2 nonaktif, label durasi menampilkan "Isi jam tidur & bangun". |
| Sesi akun masih dipulihkan atau data akun masih dimuat | `submitCheckin()` menolak dengan pesan yang sudah ada ("Tunggu sebentar, …") dan user tetap di Card 3. |
| Respons `safety.active` | `safetyStore.setStatus`, toast, lalu `goto('/bantuan')`. Fase tidak berubah ke `thanks`. |
| 403 `CONSENT_REQUIRED` | `consentBlocked = true`. Strip consent tampil di Card 3 dengan tombol "Aktifkan izin check-in". Isian dipertahankan. |
| Gagal simpan lainnya | Pesan error dan toast. User tetap di Card 3. Tombol aktif lagi karena `saving` direset di `finally`. |
| Gagal memuat riwayat | `historyError` tampil di History_Window seperti sebelumnya. Fase mengikuti `resolveInitialPhase` dengan `hasServerToday` false, sehingga user dapat tetap mengisi. |
| Tag baru dari server tanpa teks khusus | `getTagHint` memakai fallback kategori lalu fallback umum. |
| Pergantian identitas saat pemuatan | Pemeriksaan `expectedUserId` yang ada dipertahankan. Hasil lama dibuang. |

## Testing Strategy

### Pengujian otomatis (`bun test`)

Berkas baru, mengikuti pola test util yang ada:

- `src/lib/utils/checkinFlow.test.ts`: Property 1, 2, 3, 4, 7, 8, 9, 10, 11, contoh `getFinishLabel`, dan uji timer dengan fake timer.
- `src/lib/utils/checkinHints.test.ts`: Property 5 dan 6.
- `src/lib/utils/checkinScene.test.ts`: Property 12.

Pendekatan: karena Req 15.4 melarang dependensi baru, properti diuji dengan enumerasi penuh atas domain kecil (langkah, level, mode, fase, kombinasi boolean). Untuk Property 6 dan 11 dipakai generator string dan angka deterministik (seed tetap) sebanyak minimal 100 sampel per properti, ditambah kasus tepi tetap (string kosong, `null`, `NaN`, angka negatif, 0, 5.7, 99). Setiap test diberi komentar `Feature: checkin-card-flow, Property N: <judul>`.

### Pemeriksaan statis

`bun run check` (svelte-check), `bun run lint` (prettier dan eslint), dan `git diff package.json` untuk memastikan tidak ada dependensi baru.

### Verifikasi manual

Perilaku yang melibatkan DOM tidak dapat diuji dengan `bun test` di project ini. Daftar periksa manual:

- **Animasi dan fokus:** kartu berganti dengan `fly`, tidak ada lompatan tinggi, fokus pindah ke judul kartu baru, pengumuman langkah terdengar di pembaca layar, dengan Reduced_Motion aktif perpindahan tanpa animasi.
- **Auto-advance:** Mood dan Energi terisi memajukan kartu setelah ±450 ms. Mengubah pilihan dalam jeda itu menunda perpindahan. Kembali ke Card 1 dengan isian terisi tidak langsung maju. Update_Mode tidak auto-advance.
- **Bubble:** hover, fokus keyboard, sentuhan (hilang ±2 detik), Esc, opsi paling kiri dan kanan tidak terpotong, klik menembus bubble, dan terbaca di tema terang dan gelap.
- **Pemandangan:** terlihat di bagian bawah setiap kartu dan layar terima kasih, matahari bergeser halus antar kartu, gelombang bergerak pelan (statis saat Reduced_Motion), teks soal dan label opsi tetap terbaca di tema terang dan gelap, bubble tidak terpotong, dan tidak ada scroll horizontal di mobile.
- **Layar terima kasih dan Riwayat:** ikon dan ripple tampil, jendela Riwayat terbuka dan melebar ke 480 px, drag dan minimize masih berfungsi, dan di mobile jendela tidak menutupi kartu.
- **Alur perbarui:** isian terisi dari data hari ini, tombol "Perbarui", "Batal" kembali tanpa menyimpan, dan nilai di Riwayat serta dashboard berubah setelah menyimpan.
- **Per mode sesi:** akun pribadi (tanpa kilatan kartu sebelum layar terima kasih), demo (Mood kosong saat awal), dan tamu (status berlaku sampai sesi berakhir, dan flag direset saat identitas berganti).
- **Kasus tepi:** pengalihan `/bantuan` saat `safety.active`, strip consent di Card 3, dan gagal simpan dengan percobaan ulang.
