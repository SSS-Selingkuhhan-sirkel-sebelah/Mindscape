# Implementation Plan: Check-in Harian Bergaya Kartu Soal

## Overview

Rencana ini mengganti form check-in panjang di `src/routes/app/checkin/+page.svelte` dengan alur tiga kartu soal. Urutan kerjanya dimulai dari logika murni dan pengujiannya, lalu store, komponen, dan terakhir integrasi ke halaman. Dengan urutan ini, setiap tahap dibangun di atas tahap yang sudah teruji dan tidak ada komponen yang tertinggal tanpa dipakai.

Bahasa implementasi: TypeScript dan Svelte 5 (runes), dengan pengujian memakai `bun test`. Tidak ada dependensi baru. Properti kebenaran diuji dengan enumerasi penuh atas domain kecil dan generator deterministik, sesuai bagian Testing Strategy di `design.md`.

## Tasks

- [x] 1. Logika alur murni (`checkinFlow.ts`) dan pengujiannya
  - [x] 1.1 Buat `src/lib/utils/checkinFlow.ts`
    - Definisikan tipe `CardStep`, `Phase`, `SessionMode`, `CardAnswers`, `PhaseInput`, `FlowState`, `FlowEvent`, dan `FormState`.
    - Definisikan konstanta `TOTAL_STEPS`, `AUTO_ADVANCE_DELAY_MS` (450), `HINT_AUTO_HIDE_MS` (2000), `HISTORY_WIDTH_DEFAULT_PX` (430), `HISTORY_WIDTH_THANKS_PX` (480), dan `CARD_QUESTIONS`.
    - Implementasikan `clampStep`, `nextStep`, `prevStep`, `getNavigation`, `formatStepLabel`, `formatStepAnnouncement`, `isCardComplete`, `shouldScheduleAutoAdvance`, `createAutoAdvanceTimer` (menerima `timers` opsional untuk fake timer), `resolveInitialPhase`, `transitionPhase`, `getHistoryWindow`, `getFinishLabel`, `resolveBubbleAlign`, dan `toFormState`.
    - Berkas tidak boleh mengimpor DOM, store, atau modul jaringan.
    - _Requirements: 1.2, 1.4, 2.1, 2.2, 2.4, 2.5, 2.6, 2.7, 2.8, 3.1, 3.2, 3.3, 3.5, 3.6, 4.2, 6.6, 8.1, 8.2, 8.3, 8.4, 9.1, 9.2, 9.3, 9.5, 9.6, 11.1, 11.2, 11.3, 11.5, 11.6, 11.11, 13.2, 15.1, 15.3_

  - [x] 1.2 Tulis uji untuk navigasi, label, kelengkapan kartu, dan auto-advance di `src/lib/utils/checkinFlow.test.ts`
    - Buat berkas test dengan pola yang sama seperti `pointSystem.test.ts`.
    - **Property 1: Navigasi langkah tetap dalam batas dan konsisten**
    - **Property 2: Label dan pengumuman langkah sesuai nomor kartu**
    - **Property 3: Kelengkapan kartu mengikuti jawaban**
    - **Property 4: Keputusan auto-advance**
    - Gunakan enumerasi penuh atas langkah 1..3, `mood` 0..5, `energyAnswered`, `sleepValid`, dan `isUpdating`. Beri komentar `Feature: checkin-card-flow, Property N: <judul>` pada setiap test.
    - **Validates: Requirements 1.1, 1.4, 2.1, 2.2, 2.4, 2.5, 2.6, 2.7, 2.8, 3.1, 3.3, 3.6, 4.2**

  - [x] 1.3 Tulis uji untuk fase dan jendela Riwayat di `checkinFlow.test.ts`
    - **Property 8: Fase awal ditentukan mode sesi**
    - **Property 9: Transisi fase**
    - **Property 10: Jendela Riwayat mengikuti fase**
    - Enumerasikan semua kombinasi `mode`, `serverLoaded`, `hasServerToday`, dan `sessionDone`, serta semua `phase` dan `FlowEvent`.
    - **Validates: Requirements 7.1, 8.1, 8.2, 8.3, 8.4, 9.1, 9.5, 9.6, 11.1, 11.2, 11.3, 11.5, 11.6, 11.11, 13.2**

  - [x] 1.4 Tulis uji untuk perataan bubble, pemetaan form, dan kasus contoh di `checkinFlow.test.ts`
    - **Property 7: Perataan bubble menjaga bubble di dalam tepi**
    - **Property 11: Pemetaan data tersimpan ke form selalu valid**
    - Untuk Property 11, pakai generator deterministik (seed tetap) minimal 100 sampel, ditambah kasus tepi `null`, `NaN`, angka negatif, 0, 5.7, dan 99.
    - Contoh: `getFinishLabel(true)` menghasilkan "Perbarui" dan `getFinishLabel(false)` menghasilkan "Selesai"; `CARD_QUESTIONS` sesuai susunan soal per kartu.
    - Uji timer dengan fake timer: dua `schedule()` berturut-turut hanya memicu `onFire` sekali, dan `cancel()` sebelum jeda berakhir mencegah `onFire`.
    - **Validates: Requirements 1.2, 3.2, 3.5, 6.6, 9.2, 9.3**

- [x] 2. Teks keterangan dan konfigurasi pemandangan
  - [x] 2.1 Buat `src/lib/utils/checkinHints.ts`
    - Isi `MOOD_HINTS`, `ENERGY_HINTS`, dan `STRESS_HINTS` dengan teks dari tabel di `design.md` (teks Mood level 1 persis sesuai Requirement 5.5).
    - Baca `CHECKIN_TAGS` di `src/lib/mock/demo.ts` lalu isi `TAG_HINTS` per kode dan label, `CATEGORY_HINTS` per kategori yang ada, dan `GENERAL_TAG_HINT`.
    - Implementasikan `getScaleHint` dan `getTagHint` dengan urutan pencarian kode, label, kategori, lalu teks umum.
    - Berkas tidak boleh mengimpor DOM, store, atau modul jaringan.
    - _Requirements: 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 15.2_

  - [x] 2.2 Tulis uji di `src/lib/utils/checkinHints.test.ts`
    - **Property 5: Hint skala tersedia untuk semua level**
    - **Property 6: Resolusi hint tag berurutan dan tidak pernah kosong**
    - Daftar kata terlarang untuk uji nada: "depresi", "gangguan", "diagnosis", "klinis". Property 6 memakai generator string deterministik, termasuk string kosong dan `null` untuk kategori.
    - **Validates: Requirements 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9**

  - [x] 2.3 Buat `src/lib/utils/checkinScene.ts`
    - Implementasikan tipe `SceneVariant`, `SceneConfig`, dan `getSceneConfig` dengan nilai varian 1, 2, 3, dan `thanks` sesuai `design.md`.
    - Berkas tidak boleh mengimpor DOM, store, atau modul jaringan.
    - _Requirements: 16.9, 16.14, 16.15_

  - [x] 2.4 Tulis uji di `src/lib/utils/checkinScene.test.ts`
    - **Property 12: Posisi matahari valid dan bergerak maju sepanjang kartu**
    - **Validates: Requirements 16.14, 16.15**

- [x] 3. Checkpoint - Pastikan logika murni lulus uji
  - Jalankan `bun test` dan pastikan semua test lulus, termasuk test util yang sudah ada. Tanyakan kepada user bila ada pertanyaan.

- [x] 4. Flag sesi di CheckinStore
  - [x] 4.1 Ubah `src/lib/stores/checkin.svelte.ts`
    - Tambah `completedInSession = $state(false)` dan method `markCompletedInSession()` yang mengubahnya menjadi `true`.
    - Reset `completedInSession` menjadi `false` di `syncIdentity` (saat identitas berganti) dan di `reset()`.
    - Jangan mengubah perilaku `savedCountToday` dan `saveToday` yang ada.
    - _Requirements: 11.7, 11.8, 11.10_

- [x] 5. Komponen bubble keterangan
  - [x] 5.1 Buat `src/lib/components/ui/HintBubble.svelte`
    - Props: `text`, `align` (`start | center | end`), dan `children` berupa snippet yang menerima `{ describedby }`.
    - Pembungkus `<span class="relative inline-flex">` dengan handler `onpointerenter`/`onpointerleave`, `onfocusin`/`onfocusout`, dan `onpointerdown` untuk `pointerType` `touch` atau `pen`.
    - Bubble `<span role="tooltip" id=...>` dengan `pointer-events-none absolute bottom-full z-30 mb-2`, perataan sesuai `align`, dan warna `bg-deep text-on-deep border border-deep-border shadow-lift`.
    - Untuk sentuhan dan fokus keyboard, sembunyikan otomatis setelah `HINT_AUTO_HIDE_MS`. `Escape` menutup bubble.
    - Animasi masuk fade dan scale dengan `motionSafe(DURATION.state)`.
    - _Requirements: 5.1, 5.2, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.10, 14.2_

  - [x] 5.2 Tambah prop opsional `hints` ke `src/lib/components/ui/MoodSelector.svelte`
    - Prop `hints?: string[]` berisi 5 teks. Bila ada, bungkus setiap `RadioGroup.Item` dengan `HintBubble` memakai `resolveBubbleAlign(i, levels.length)` dan pasang `aria-describedby` dari snippet.
    - Tanpa `hints`, tampilan dan perilaku tetap sama seperti sebelumnya.
    - Periksa pemakaian `MoodSelector` di tempat lain (`grep`) agar tidak ada yang rusak.
    - _Requirements: 5.1, 6.6, 6.8_

- [x] 6. Komponen kartu dan layar terima kasih
  - [x] 6.1 Ekstrak `src/lib/components/checkin/StressSlider.svelte`
    - Pindahkan markup, handler (`handleStressInput`, `snapStress`, `setStressStep`, `handleStressKeydown`), turunan (`stressPct`, `currentStress`, `stressTone`), dan blok `<style>` slider Stres dari `+page.svelte`. Baca bagian akhir blok `<style>` halaman terlebih dahulu agar tidak ada aturan CSS yang tertinggal.
    - Props: `bind:value` (`subjectiveStress`) dan `bind:slider` (`stressSlider`).
    - Bungkus lima tombol label skala dengan `HintBubble` memakai `getScaleHint('stress', level)` dan `resolveBubbleAlign`.
    - Hapus kotak ringkasan "Poin Stres" di dalam slider, karena bergantung pada `checkinPointPreview` yang dihapus.
    - _Requirements: 5.1, 6.8, 10.1_

  - [x] 6.2 Buat `src/lib/components/checkin/CheckinScenery.svelte`
    - Prop `variant: SceneVariant`. Pembungkus `aria-hidden="true"` dengan `pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]`.
    - SVG `viewBox="0 0 640 360"` dengan `preserveAspectRatio="xMidYMax slice"` berisi lapisan langit, matahari dan halo, bukit jauh, bukit dekat, gelombang jauh, dan gelombang dekat, memakai token pada bagian "Palet Warna" `design.md`.
    - Posisi matahari dihitung dari `getSceneConfig(variant)` dan digeser dengan `transform` dan `transition` berdurasi `motionSafe(DURATION.drawer)`.
    - Gelombang memakai `wave-drift` dan `wave-drift-slow` dalam `@media (prefers-reduced-motion: no-preference)`. Hanya `transform` dan `opacity` yang dianimasikan.
    - Lapisan pemudaran `from-surface via-surface/80 to-transparent` pada sekitar 55% bagian atas.
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.7, 16.8, 16.10, 16.11, 16.12, 16.13_

  - [x] 6.3 Buat kerangka `src/lib/components/checkin/CheckinFlow.svelte`
    - Props dengan `bind:` untuk `mood`, `energy`, `subjectiveStress`, `stressSlider`, `bedTime`, `wakeTime`, `selectedTags`, `note`, `step`, dan `energyAnswered`, serta props `isUpdating`, `saving`, `errorMsg`, `consentBlocked`, `consentMessage`, `sleepCalc`, `activityTags`, `onfinish`, `oncancel`, dan `onenableconsent`.
    - Tumpukan kartu dengan `{#key step}`, `in:fly` dan `out:fly` (arah maju atau mundur, `motionSafe(DURATION.drawer)`, `cubicOut`), kartu masuk dan keluar menempati sel grid yang sama.
    - Setiap kartu memakai `.glass relative`, berisi `CheckinScenery variant={step}` sebagai anak pertama dan isi pada `relative z-10`. Kartu dan pembungkus opsi tanpa `overflow-hidden`.
    - Indikator langkah memakai `formatStepLabel` dan titik langkah (aktif `bg-ocean`, selesai `bg-teal`, belum `bg-border-strong`).
    - Tombol navigasi dengan `getNavigation(step)`: "Kembali" (`outline`), "Lanjut" (`deep`, nonaktif bila `!isCardComplete`), dan tombol akhir `getFinishLabel(isUpdating)` dengan `loading={saving}` dan nonaktif saat `saving`. Semua memakai kelas `.press`.
    - Pindahkan fokus ke `<h2 tabindex="-1">` Card_Title saat `step` berubah dan isi region `aria-live="polite"` dengan `formatStepAnnouncement(step)`.
    - Tampilkan tautan "Batal" hanya saat `isUpdating`.
    - Isi kartu diisi pada tugas 6.4 sampai 6.6.
    - _Requirements: 1.1, 1.4, 1.5, 1.6, 1.7, 2.1, 2.2, 2.3, 2.5, 2.7, 4.1, 4.2, 4.3, 4.4, 6.9, 9.3, 9.4, 12.3, 14.1, 14.3, 16.1, 16.8_

  - [x] 6.4 Isi Card 1 (Mood dan Energi) di `CheckinFlow.svelte`
    - Pakai `MoodSelector` dengan `hints` dari `getScaleHint('mood', level)`. Pesan "Pilih suasana hatimu terlebih dahulu." tampil dengan `text-amber-ink` saat Mood kosong (Requirement 2.4).
    - Pindahkan opsi Energi dari halaman, bungkus tiap tombol dengan `HintBubble` memakai `getScaleHint('energy', level)`. Klik opsi Energi menetapkan `energyAnswered = true`.
    - Handler pilihan Mood dan Energi memanggil `shouldScheduleAutoAdvance(step, answers, isUpdating)`. Bila true panggil `timer.schedule()`, bila false panggil `timer.cancel()`. Timer dibuat dengan `createAutoAdvanceTimer` yang menaikkan `step`. Batalkan timer saat `step` berubah dan di `onDestroy`.
    - Jangan memakai `$effect` untuk memicu auto-advance.
    - _Requirements: 1.2, 2.4, 3.1, 3.2, 3.3, 3.4, 3.5, 5.1, 6.8_

  - [x] 6.5 Isi Card 2 (Stres dan Jam tidur) di `CheckinFlow.svelte`
    - Pasang `StressSlider` dan pindahkan blok jam tidur dan jam bangun (input `time`, label durasi dari `sleepCalc`, catatan baseline 7,0 jam) dari halaman tanpa mengubah perilakunya.
    - Tombol "Lanjut" nonaktif saat `sleepCalc.valid` false.
    - _Requirements: 1.2, 1.3, 2.5_

  - [x] 6.6 Isi Card 3 (Tag dan Catatan) di `CheckinFlow.svelte`
    - Render `TagChip` untuk setiap `activityTags`, dibungkus `HintBubble` dengan `getTagHint({ code, label, category })` dan `resolveBubbleAlign`. Pindahkan `toggleTag`.
    - Pindahkan catatan singkat (tautan "+ Tambah catatan singkat (opsional)" dan `textarea`).
    - Tampilkan strip consent (dengan tombol "Aktifkan izin check-in" yang memanggil `onenableconsent`) dan pesan error di Card 3. Isian tidak boleh dihapus saat error.
    - _Requirements: 1.2, 2.6, 5.2, 6.8, 13.1, 13.2, 13.3_

  - [x] 6.7 Buat `src/lib/components/checkin/CheckinThanks.svelte`
    - Props: `onupdate`. Kartu `.glass relative` berisi `CheckinScenery variant="thanks"`, `HeartHandshake` dalam lingkaran `bg-teal-subtle border-teal/40` dengan ikon `text-teal` dan ripple `.anim-water-ripple`, judul `text-heading` dengan `AccentText`, pesan terima kasih, pemisah, teks "Mau mengganti data check-in hari ini?", dan tombol `outline` `pill` "Klik di sini →".
    - Matikan ripple dan animasi masuk saat Reduced_Motion.
    - _Requirements: 7.2, 7.3, 7.4, 7.5, 7.6, 9.1, 16.9_

- [x] 7. Integrasi ke halaman check-in
  - [x] 7.1 Tambahkan state fase dan pemuatan di `src/routes/app/checkin/+page.svelte`
    - Tambah `phase`, `step`, `isUpdating`, `energyAnswered`, `serverLoaded`, dan turunan `answers`.
    - Set `serverLoaded = true` di akhir `hydrateAndLoad`, lalu hitung `phase` lewat `resolveInitialPhase` dengan `mode` dari `auth.sessionMode`, `hasServerToday` dari `todayItem`, dan `sessionDone` dari `checkin.completedInSession`. Untuk mode `account`, tampilkan `Skeleton` saat `loading`.
    - Untuk mode `demo`, jangan isi ulang `mood` dari server saat memuat, supaya Mood tetap belum terpilih. Untuk demo dan tamu, `energyAnswered` mulai `false`.
    - Ganti `<form>` panjang dengan pemilihan tampilan: `Skeleton` untuk `loading`, `CheckinFlow` untuk `flow`, dan `CheckinThanks` untuk `thanks`. Pertahankan header, aura `ambientMoodBg`, badge "Diperbarui", dan strip consent yang ada bila masih diperlukan.
    - _Requirements: 1.1, 7.1, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.9, 11.10_

  - [x] 7.2 Refactor `handleSubmit` menjadi `submitCheckin()`
    - Hapus parameter event dan `e.preventDefault()`. Pertahankan validasi dan seluruh logika simpan: `upsertCheckin`, `checkin.saveToday`, pengalihan `/bantuan` bila `safety.active`, `workspace.upsertLocalCheckin`, `recomputeInsights`, pembaruan riwayat, dan penanganan consent.
    - Setelah sukses, ubah state lewat `transitionPhase(state, 'saveSuccess')`, naikkan `rippleKey`, dan untuk demo dan tamu panggil `checkin.markCompletedInSession()` (juga pada cabang tamu lokal).
    - Setelah gagal, gunakan `transitionPhase(state, 'saveFailure')` dan pertahankan `saving` direset di `finally`. Pastikan simpan berikutnya yang sukses menghapus pesan error dan strip consent.
    - _Requirements: 10.2, 11.7, 12.1, 12.2, 12.3, 13.1, 13.2, 13.3, 13.4_

  - [x] 7.3 Implementasikan Update_Mode
    - `onupdate` dari `CheckinThanks` mengisi state dengan `toFormState` dari data hari ini (server untuk akun pribadi dan demo, `checkin.today` untuk tamu), mengatur `energyAnswered = true`, lalu memanggil `transitionPhase(state, 'startUpdate')`.
    - `oncancel` dari `CheckinFlow` memanggil `transitionPhase(state, 'cancelUpdate')` tanpa menyimpan.
    - Pastikan simpan dari Update_Mode memperbarui riwayat dan dashboard lewat alur yang sudah ada.
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_

  - [x] 7.4 Jendela Riwayat otomatis terbuka dan melebar
    - Hitung `historyWindow = getHistoryWindow(phase)`. Gunakan `$effect` yang hanya saat fase berubah ke `thanks` mengatur `winMinimized = false`, tanpa memaksa ulang bila user meminimalkan sesudahnya.
    - Ganti kelas lebar `w-[min(calc(100vw-1.5rem),430px)]` dengan lebar dari `historyWindow.widthPx` (430 atau 480 px) tanpa mengubah perilaku drag, minimize, dan `max-sm:static`.
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7_

  - [x] 7.5 Bersihkan kode lama
    - Hapus markup kotak poin, `checkinPointPreview`, `previewStressIdx`, `previewFocusIdx`, impor `tierLabel`, serta state dan fungsi yang kini berada di komponen (`handleStressInput`, `snapStress`, `setStressStep`, `handleStressKeydown`, `stressTone`, `stressPct`, `currentStress`, `toggleTag`, `showNoteField`, dan CSS slider di blok `<style>` halaman).
    - Pertahankan `evaluateCheckinPoints` karena dipakai panel inspeksi Riwayat.
    - Pastikan tidak ada impor, variabel, atau CSS yang tidak terpakai tersisa.
    - _Requirements: 10.1, 10.2, 15.4_

- [x] 8. Checkpoint akhir - Pastikan semuanya lulus
  - Jalankan `bun test`, `bun run check`, dan `bun run lint`, lalu perbaiki semua kegagalan.
  - Jalankan `git diff package.json bun.lock` dan pastikan tidak ada dependensi baru.
  - Tanyakan kepada user bila ada pertanyaan.

- [x] 9. Slider matahari untuk Tingkat Energi
  - [x] 9.1 Ganti tombol Energi di Card 1 dengan slider matahari yang bisa digeser
    - Buat `src/lib/components/checkin/EnergySlider.svelte` (pola seperti `StressSlider.svelte`): input `range` 1 sampai 5 yang bisa digeser dan diseret, dengan gagang berbentuk matahari. Semakin ke kanan, matahari semakin terang dan cahayanya semakin luas (ukuran halo, opasitas, dan sinar bertambah mulus secara kontinu, bukan loncat per tombol). Hanya `transform` dan `opacity` yang dianimasikan, dan gerak dimatikan saat Reduced_Motion.
    - Tetap mendukung keyboard (panah, Home, End), `aria-valuetext` dari label level, dan keterangan `getScaleHint('energy', level)` lewat `HintBubble` pada label skala.
    - Ganti blok tombol Energi di `CheckinFlow.svelte` dengan `EnergySlider`. `energyAnswered` menjadi `true` saat pengguna pertama kali menggeser atau menekan slider.
    - Auto-advance Card 1: jangan pindah kartu saat slider sedang digeser. Auto-advance hanya dipicu oleh pilihan Mood, dan hanya bila Energi sudah dijawab. Sesuaikan `shouldScheduleAutoAdvance` dan test-nya bila perlu.
    - _Requirements: 1.2, 3.1, 3.2, 5.1, 6.8_

## Task Dependency Graph

Tugas yang menyunting berkas yang sama (`checkinFlow.test.ts`, `CheckinFlow.svelte`, dan `+page.svelte`) ditempatkan pada gelombang berbeda agar tidak terjadi konflik penulisan.

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1", "2.3", "4.1"] },
    { "id": 1, "tasks": ["1.2", "2.2", "2.4", "5.1", "6.2"] },
    { "id": 2, "tasks": ["1.3", "5.2", "6.1", "6.3", "6.7"] },
    { "id": 3, "tasks": ["1.4", "6.4"] },
    { "id": 4, "tasks": ["3", "6.5"] },
    { "id": 5, "tasks": ["6.6"] },
    { "id": 6, "tasks": ["7.1"] },
    { "id": 7, "tasks": ["7.2"] },
    { "id": 8, "tasks": ["7.3"] },
    { "id": 9, "tasks": ["7.4"] },
    { "id": 10, "tasks": ["7.5"] },
    { "id": 11, "tasks": ["8"] },
    { "id": 12, "tasks": ["9.1"] }
  ]
}
```

## Notes

- **Pengujian otomatis dan manual:** `bun test` hanya mencakup logika murni (tugas 1 sampai 2). Perilaku tampilan (animasi, bubble, fokus, pemandangan, layar terima kasih) belum punya test komponen di project ini, jadi diverifikasi manual oleh user memakai daftar periksa pada bagian Testing Strategy di `design.md`, terutama kontras bubble dan teks di atas pemandangan pada tema gelap.
- **Mode sesi:** uji manual perlu mencakup akun pribadi (tanpa kilatan kartu sebelum layar terima kasih), demo (Mood kosong saat awal), dan tamu (status berlaku sampai sesi berakhir).
- **Perilaku store:** `checkin.svelte.ts` memakai runes dan tidak dicakup `bun test`, sehingga `completedInSession` diverifikasi lewat alur tamu dan demo di tugas 7.
- **Referensi bersama:** setiap tugas merujuk ke nomor acceptance criteria di `requirements.md` dan properti di `design.md`.
