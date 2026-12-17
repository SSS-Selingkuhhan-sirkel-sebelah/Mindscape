# Requirements Document

## Introduction

Fitur ini mengganti form check-in harian yang panjang di `src/routes/app/checkin/+page.svelte` dengan alur tiga kartu soal. Setiap kartu memuat dua soal dan tampil satu per satu dengan animasi. Setiap opsi Mood, Energi, Stres, dan Tag Aktivitas menampilkan bubble keterangan yang menjelaskan kapan opsi itu cocok dipilih. Setelah check-in tersimpan, halaman menampilkan layar terima kasih dengan jalur untuk memperbarui data. Jendela "Riwayat 7 Hari Terakhir" terbuka otomatis setelah check-in selesai. Kotak "Poin Check-in" dihapus dari halaman. Latar setiap kartu dan layar terima kasih berupa ilustrasi pemandangan buatan yang tenang.

Logika penyimpanan yang sudah ada tetap dipertahankan: `upsertCheckin`, pengalihan ke `/bantuan` saat `safety.active`, `workspace.upsertLocalCheckin`, `recomputeInsights`, dan penanganan consent `CONSENT_REQUIRED`. Fitur ini tidak menambah library baru. Logika alur dan teks keterangan ditulis sebagai fungsi murni agar dapat diuji dengan `bun test`.

## Glossary

- **Checkin_Page**: Halaman `src/routes/app/checkin/+page.svelte` yang menampilkan alur check-in.
- **Card_Flow**: Alur tiga kartu soal yang menggantikan form panjang.
- **Card**: Satu langkah dalam Card_Flow. Ada tiga Card: Card 1 (Mood dan Energi), Card 2 (Stres dan Jam Tidur), Card 3 (Tag Aktivitas dan Catatan).
- **Step_Indicator**: Teks indikator langkah dengan format "n/3" (contoh "1/3").
- **Card_Title**: Judul yang tampil di bagian atas setiap Card.
- **Live_Announcer**: Wilayah `aria-live` yang mengumumkan perubahan langkah kepada pembaca layar.
- **Auto_Advance**: Perpindahan otomatis dari Card 1 ke Card 2 setelah Mood dan Energi terisi.
- **Auto_Advance_Delay**: Jeda 450 ms antara terisinya Mood dan Energi dan perpindahan ke Card 2.
- **Update_Mode**: Keadaan Card_Flow saat user mengubah data check-in hari ini yang sudah tersimpan.
- **Hint_Bubble**: Bubble chat berisi keterangan kapan sebuah opsi cocok dipilih. Bubble memakai `role="tooltip"` dan dirujuk lewat `aria-describedby`.
- **Option**: Satu pilihan pada soal Mood (5 level), Energi (5 level), Stres (5 level), atau satu Tag Aktivitas.
- **Hint_Text_Resolver**: Fungsi murni yang menghasilkan teks keterangan untuk sebuah Option.
- **Fallback_Hint**: Teks keterangan cadangan. Ada Fallback_Hint per kategori Tag Aktivitas dan satu Fallback_Hint umum.
- **Thank_You_Screen**: Layar yang tampil setelah check-in hari ini tersimpan.
- **History_Window**: Jendela mengambang "Riwayat 7 Hari Terakhir" yang dapat di-drag dan di-minimize.
- **Phase**: Salah satu keadaan tampilan Checkin_Page: `loading`, `flow`, atau `thanks`.
- **Phase_Resolver**: Fungsi murni yang menentukan Phase awal dari mode sesi dan data check-in hari ini.
- **Session_Mode**: Mode sesi pengguna: `account` (akun pribadi, data dari server), `demo`, atau `guest` (tamu).
- **Session_Done_Flag**: Flag baru di CheckinStore yang menandai bahwa check-in telah diselesaikan pada sesi Demo atau Tamu saat ini. Flag direset saat identitas berganti.
- **CheckinStore**: Store lokal `src/lib/stores/checkin.svelte.ts`.
- **Flow_Logic**: Kumpulan fungsi murni untuk urutan Card, kelengkapan Card, keputusan Auto_Advance, dan Phase_Resolver.
- **Consent_Strip**: Strip pemberitahuan yang tampil saat server menolak penyimpanan dengan kode `CONSENT_REQUIRED`.
- **Reduced_Motion**: Preferensi sistem `prefers-reduced-motion: reduce`.
- **Points_Box**: Kotak "Poin Check-in" yang saat ini tampil di Checkin_Page.
- **Scenery**: Ilustrasi pemandangan buatan berupa SVG inline berlapis (langit bergradasi, matahari, perbukitan, dan dua lapis gelombang air) yang tampil sebagai latar di belakang isi Card dan Thank_You_Screen.
- **Scenery_Variant**: Salah satu varian posisi Scenery: `1`, `2`, `3` (mengikuti Card aktif), atau `thanks` (untuk Thank_You_Screen).
- **Scene_Config_Resolver**: Fungsi murni yang menghasilkan posisi matahari dan kekuatan cahayanya untuk sebuah Scenery_Variant.

## Requirements

### Requirement 1: Alur Tiga Kartu

**User Story:** Sebagai pengguna, saya ingin mengisi check-in lewat tiga kartu pendek yang tampil satu per satu, supaya mengisi check-in terasa ringan dan tidak melelahkan.

#### Acceptance Criteria

1. WHEN Phase bernilai `flow`, THE Checkin_Page SHALL menampilkan tepat satu Card pada satu waktu.
2. THE Card_Flow SHALL menyusun Card 1 dengan soal Mood dan Energi, Card 2 dengan soal Stres dan Jam Tidur, dan Card 3 dengan soal Tag Aktivitas dan Catatan.
3. THE Card_Flow SHALL menampilkan soal Jam Tidur dengan input jam tidur dan jam bangun, serta menghitung durasi tidur otomatis seperti pada form sebelumnya.
4. THE Card_Flow SHALL menampilkan Step_Indicator dengan format "n/3" yang sesuai dengan Card aktif.
5. WHEN Card aktif berganti, THE Card_Flow SHALL menampilkan animasi Card lama keluar dan Card baru masuk menggunakan token `DURATION` dan `motionSafe` dari `src/lib/utils/motion.ts`.
6. WHILE Reduced_Motion aktif, THE Card_Flow SHALL menjalankan transisi antar Card dengan durasi 0 ms.
7. THE Card_Flow SHALL menggunakan kelas `.glass` pada Card tanpa library animasi tambahan.

### Requirement 2: Kelengkapan Card dan Tombol Navigasi

**User Story:** Sebagai pengguna, saya ingin dapat maju dan mundur antar kartu dengan jelas, supaya saya dapat memperbaiki jawaban sebelum menyimpan.

#### Acceptance Criteria

1. THE Card_Flow SHALL menampilkan tombol "Lanjut" pada Card 1 dan Card 2.
2. THE Card_Flow SHALL menampilkan tombol "Kembali" pada Card 2 dan Card 3.
3. WHEN user menekan tombol "Kembali", THE Card_Flow SHALL menampilkan Card sebelumnya dengan semua isian tetap terisi.
4. IF Mood belum dipilih, THEN THE Card_Flow SHALL menonaktifkan tombol "Lanjut" pada Card 1 dan menampilkan pesan bahwa Mood wajib diisi.
5. WHEN user menekan tombol "Lanjut" pada Card 2, THE Card_Flow SHALL menampilkan Card 3.
6. THE Card_Flow SHALL memperlakukan soal Tag Aktivitas dan Catatan pada Card 3 sebagai soal opsional yang boleh dikosongkan.
7. THE Card_Flow SHALL menampilkan tombol "Selesai" pada Card 3 yang menyimpan data check-in.
8. THE Flow_Logic SHALL menyediakan fungsi murni yang mengembalikan nilai lengkap atau tidak lengkap untuk setiap Card berdasarkan isian yang diberikan.

### Requirement 3: Auto-Advance Card 1

**User Story:** Sebagai pengguna, saya ingin kartu pertama berpindah sendiri setelah Mood dan Energi terisi, supaya saya tidak perlu menekan tombol tambahan.

#### Acceptance Criteria

1. WHEN Mood dan Energi sama-sama terisi pada Card 1 dan Update_Mode tidak aktif, THE Card_Flow SHALL menampilkan Card 2 setelah Auto_Advance_Delay.
2. WHEN user mengubah pilihan Mood atau Energi sebelum Auto_Advance_Delay berakhir, THE Card_Flow SHALL membatalkan Auto_Advance yang tertunda dan memulai penilaian ulang dari pilihan terbaru.
3. WHILE Update_Mode aktif, THE Card_Flow SHALL menonaktifkan Auto_Advance pada Card 1.
4. WHEN Card 1 ditampilkan kembali lewat tombol "Kembali" dengan Mood dan Energi sudah terisi, THE Card_Flow SHALL menunggu user menekan "Lanjut" atau mengubah pilihan, tanpa Auto_Advance langsung.
5. IF user meninggalkan Card 1 sebelum Auto_Advance_Delay berakhir, THEN THE Card_Flow SHALL membatalkan Auto_Advance yang tertunda.
6. THE Flow_Logic SHALL menyediakan fungsi murni yang menentukan apakah Auto_Advance harus dijadwalkan berdasarkan Card aktif, kelengkapan Card 1, dan status Update_Mode.

### Requirement 4: Fokus dan Aksesibilitas Navigasi Kartu

**User Story:** Sebagai pengguna keyboard atau pembaca layar, saya ingin perpindahan kartu terdengar dan terfokus dengan benar, supaya saya tidak kehilangan posisi.

#### Acceptance Criteria

1. WHEN Card aktif berganti, THE Card_Flow SHALL memindahkan fokus keyboard ke Card_Title Card yang baru.
2. WHEN Card aktif berganti, THE Live_Announcer SHALL mengumumkan teks "Langkah n dari 3" dengan n sesuai nomor Card aktif.
3. THE Card_Flow SHALL dapat dioperasikan sepenuhnya dengan keyboard, termasuk memilih Option, tombol "Kembali", "Lanjut", dan "Selesai".
4. THE Checkin_Page SHALL menampilkan fokus keyboard yang terlihat pada setiap elemen interaktif di dalam Card.

### Requirement 5: Hint Bubble pada Option

**User Story:** Sebagai pengguna, saya ingin melihat keterangan singkat saat mengarahkan kursor ke sebuah opsi, supaya saya tahu kapan opsi itu cocok dipilih.

#### Acceptance Criteria

1. WHEN kursor menempel atau mendekati sebuah Option pada soal Mood, Energi, atau Stres, THE Checkin_Page SHALL menampilkan Hint_Bubble berisi keterangan untuk Option tersebut.
2. WHEN kursor menempel atau mendekati sebuah Tag Aktivitas, THE Checkin_Page SHALL menampilkan Hint_Bubble berisi keterangan untuk Tag tersebut.
3. THE Hint_Text_Resolver SHALL menyediakan teks keterangan untuk setiap dari 5 level Mood, 5 level Energi, dan 5 level Stres.
4. THE Hint_Text_Resolver SHALL menulis semua teks keterangan dalam bahasa Indonesia yang hangat tanpa istilah diagnosis medis.
5. THE Hint_Text_Resolver SHALL menghasilkan untuk Mood level "Berat" teks "Pilih ini kalau hari ini terasa berat. Tidak apa-apa, jujur pada dirimu sudah cukup."
6. WHEN sebuah Tag Aktivitas memiliki teks keterangan khusus, THE Hint_Text_Resolver SHALL mengembalikan teks khusus tersebut.
7. IF sebuah Tag Aktivitas tidak memiliki teks keterangan khusus dan kategori Tag tersebut memiliki Fallback_Hint, THEN THE Hint_Text_Resolver SHALL mengembalikan Fallback_Hint kategori tersebut.
8. IF sebuah Tag Aktivitas tidak memiliki teks keterangan khusus dan kategorinya tidak memiliki Fallback_Hint, THEN THE Hint_Text_Resolver SHALL mengembalikan Fallback_Hint umum.
9. THE Hint_Text_Resolver SHALL mengembalikan teks tidak kosong untuk setiap masukan Option yang valid, termasuk Tag baru dari server.

### Requirement 6: Perilaku Hint Bubble di Layar Sentuh, Keyboard, dan Tepi Layar

**User Story:** Sebagai pengguna layar sentuh atau keyboard, saya ingin keterangan opsi tetap dapat dibaca tanpa mengganggu pemilihan, supaya pengalaman sama di semua perangkat.

#### Acceptance Criteria

1. WHEN user menyentuh sebuah Option di layar sentuh, THE Checkin_Page SHALL menampilkan Hint_Bubble untuk Option tersebut.
2. WHEN sebuah Option menerima fokus keyboard, THE Checkin_Page SHALL menampilkan Hint_Bubble untuk Option tersebut.
3. WHEN Hint_Bubble muncul akibat sentuhan atau fokus keyboard, THE Checkin_Page SHALL menyembunyikan Hint_Bubble setelah 2 detik.
4. WHEN user menekan tombol Esc saat Hint_Bubble tampil, THE Checkin_Page SHALL menutup Hint_Bubble.
5. WHEN kursor meninggalkan sebuah Option, THE Checkin_Page SHALL menyembunyikan Hint_Bubble Option tersebut.
6. WHEN Hint_Bubble ditampilkan untuk Option di posisi paling kiri atau paling kanan, THE Checkin_Page SHALL memposisikan Hint_Bubble sehingga seluruh isi bubble berada di dalam tepi layar.
7. THE Hint_Bubble SHALL memiliki `pointer-events: none` sehingga klik pada Option di bawah bubble tetap diterima.
8. THE Hint_Bubble SHALL memiliki atribut `role="tooltip"`, dan Option terkait SHALL merujuk bubble tersebut lewat `aria-describedby` selama bubble tampil.
9. THE Card SHALL tidak memakai `overflow-hidden` pada elemen kartu maupun pembungkus yang memuat Option, sehingga Hint_Bubble tidak terpotong.
10. THE Hint_Bubble SHALL tampil dengan warna yang terbaca pada tema terang dan tema gelap.

### Requirement 7: Thank_You_Screen

**User Story:** Sebagai pengguna, saya ingin melihat ucapan terima kasih setelah check-in tersimpan, supaya saya tahu data saya sudah tercatat.

#### Acceptance Criteria

1. WHEN check-in berhasil disimpan, THE Checkin_Page SHALL menampilkan Thank_You_Screen.
2. THE Thank_You_Screen SHALL menampilkan ikon Lucide `HeartHandshake` di dalam lingkaran berwarna teal dengan efek ripple memakai kelas `.anim-water-ripple`.
3. THE Thank_You_Screen SHALL menampilkan judul dan pesan terima kasih dalam bahasa Indonesia.
4. THE Thank_You_Screen SHALL menampilkan teks "Mau mengganti data check-in hari ini?" dengan tombol "Klik di sini →" di bawah pesan terima kasih.
5. THE Thank_You_Screen SHALL tampil dengan warna dan kontras yang sesuai pada tema terang dan tema gelap.
6. WHILE Reduced_Motion aktif, THE Thank_You_Screen SHALL menonaktifkan efek ripple dan animasi masuk.

### Requirement 8: Jendela Riwayat 7 Hari Terakhir

**User Story:** Sebagai pengguna, saya ingin riwayat terbuka otomatis setelah check-in selesai, supaya saya langsung melihat catatan terbaru saya.

#### Acceptance Criteria

1. WHEN Phase berubah menjadi `thanks` karena check-in baru saja disimpan, THE History_Window SHALL terbuka dalam keadaan tidak di-minimize.
2. WHEN Checkin_Page dibuka dan Phase awal bernilai `thanks`, THE History_Window SHALL terbuka dalam keadaan tidak di-minimize.
3. WHILE Phase bernilai `thanks`, THE History_Window SHALL memiliki lebar 480 px pada layar yang lebih lebar dari breakpoint `sm`.
4. WHILE Phase bernilai `flow` atau `loading`, THE History_Window SHALL memiliki lebar 430 px dan mempertahankan keadaan minimize bawaan.
5. THE History_Window SHALL mempertahankan perilaku drag dan minimize yang berlaku saat ini.
6. WHILE lebar layar berada pada atau di bawah breakpoint `sm`, THE History_Window SHALL memakai posisi `static` melalui kelas `max-sm:static` sehingga History_Window tidak menutupi Card.
7. WHEN check-in tersimpan, THE History_Window SHALL menampilkan data check-in hari ini yang baru disimpan.

### Requirement 9: Alur Perbarui

**User Story:** Sebagai pengguna, saya ingin dapat mengubah data check-in hari ini setelah tersimpan, supaya data saya tetap akurat.

#### Acceptance Criteria

1. WHEN user menekan tombol "Klik di sini →" pada Thank_You_Screen, THE Checkin_Page SHALL mengaktifkan Update_Mode dan menampilkan Card 1.
2. WHILE Update_Mode aktif, THE Card_Flow SHALL mengisi semua soal dengan data check-in hari ini yang tersimpan.
3. WHILE Update_Mode aktif, THE Card_Flow SHALL menampilkan tombol akhir pada Card 3 dengan teks "Perbarui".
4. WHILE Update_Mode aktif, THE Card_Flow SHALL menampilkan tautan "Batal".
5. WHEN user menekan tautan "Batal", THE Checkin_Page SHALL menampilkan Thank_You_Screen tanpa menyimpan perubahan apa pun.
6. WHEN user menekan tombol "Perbarui" dan penyimpanan berhasil, THE Checkin_Page SHALL menampilkan Thank_You_Screen dan memperbarui data pada History_Window dan dashboard.

### Requirement 10: Penghapusan Kotak Poin Check-in

**User Story:** Sebagai pengguna, saya ingin halaman check-in fokus pada pengisian, supaya tidak ada elemen yang mengalihkan perhatian.

#### Acceptance Criteria

1. THE Checkin_Page SHALL tidak menampilkan Points_Box.
2. WHEN data check-in disimpan atau diperbarui, THE Checkin_Page SHALL memicu perhitungan ulang poin dan indeks melalui `recomputeInsights`, `workspace.loadCore`, dan `checkin.saveToday` yang sudah ada.

### Requirement 11: Penentuan Status Sudah Check-in

**User Story:** Sebagai pengguna, saya ingin halaman langsung menampilkan tampilan yang tepat, supaya saya tidak melihat kilatan alur kartu sebelum layar terima kasih.

#### Acceptance Criteria

1. WHILE Session_Mode bernilai `account` dan data check-in server belum selesai dimuat, THE Checkin_Page SHALL menampilkan skeleton dengan Phase `loading`.
2. WHEN Session_Mode bernilai `account` dan data server menunjukkan check-in hari ini sudah ada, THE Phase_Resolver SHALL mengembalikan Phase `thanks`.
3. WHEN Session_Mode bernilai `account` dan data server menunjukkan check-in hari ini belum ada, THE Phase_Resolver SHALL mengembalikan Phase `flow`.
4. WHILE Phase bernilai `loading`, THE Checkin_Page SHALL tidak menampilkan Card maupun Thank_You_Screen.
5. WHEN Session_Mode bernilai `demo` atau `guest` dan Session_Done_Flag bernilai salah, THE Phase_Resolver SHALL mengembalikan Phase `flow` dengan Mood belum terpilih.
6. WHEN Session_Mode bernilai `demo` atau `guest` dan Session_Done_Flag bernilai benar, THE Phase_Resolver SHALL mengembalikan Phase `thanks`.
7. WHEN check-in selesai disimpan pada Session_Mode `demo` atau `guest`, THE CheckinStore SHALL mengatur Session_Done_Flag menjadi benar.
8. WHEN identitas pengguna berganti, THE CheckinStore SHALL mereset Session_Done_Flag menjadi salah bersama state check-in lainnya.
9. WHEN Checkin_Page dibuka pada Session_Mode `demo`, THE Checkin_Page SHALL membiarkan Mood belum terpilih tanpa mengisi ulang dari data server.
10. THE Checkin_Page SHALL tidak memakai `savedCountToday` sebagai penanda status sudah check-in.
11. THE Phase_Resolver SHALL berupa fungsi murni yang menerima Session_Mode, status pemuatan data server, keberadaan check-in server hari ini, dan Session_Done_Flag, serta mengembalikan salah satu Phase.

### Requirement 12: Penyimpanan dan Pengalihan Keselamatan

**User Story:** Sebagai pengguna, saya ingin data check-in tersimpan dengan perilaku yang sama seperti sebelumnya, supaya fitur keselamatan dan sinkronisasi tetap berjalan.

#### Acceptance Criteria

1. WHEN user menyelesaikan Card 3, THE Checkin_Page SHALL menjalankan logika `handleSubmit` yang ada, yaitu `upsertCheckin`, `workspace.upsertLocalCheckin`, dan `recomputeInsights`.
2. IF respons penyimpanan menunjukkan `safety.active`, THEN THE Checkin_Page SHALL memperbarui `safetyStore` dan mengalihkan user ke `/bantuan` dengan `goto`.
3. WHILE penyimpanan sedang berjalan, THE Card_Flow SHALL menonaktifkan tombol "Selesai" atau "Perbarui" untuk mencegah pengiriman ganda.

### Requirement 13: Penanganan Consent dan Gagal Simpan

**User Story:** Sebagai pengguna, saya ingin isian saya tidak hilang saat penyimpanan gagal atau terblokir consent, supaya saya tidak perlu mengisi ulang.

#### Acceptance Criteria

1. IF server menolak penyimpanan dengan status 403 dan kode `CONSENT_REQUIRED`, THEN THE Checkin_Page SHALL menampilkan Consent_Strip di Card 3 dan mempertahankan semua isian.
2. IF penyimpanan gagal karena kesalahan selain `CONSENT_REQUIRED`, THEN THE Checkin_Page SHALL menahan user di Card 3, menampilkan pesan error, dan mempertahankan semua isian.
3. WHEN penyimpanan gagal, THE Checkin_Page SHALL mengaktifkan kembali tombol "Selesai" atau "Perbarui" sehingga user dapat mencoba lagi.
4. WHEN percobaan simpan berikutnya berhasil, THE Checkin_Page SHALL menghapus pesan error atau Consent_Strip dan menampilkan Thank_You_Screen.

### Requirement 14: Tampilan Mobile dan Tema

**User Story:** Sebagai pengguna ponsel atau mode gelap, saya ingin alur check-in tetap nyaman dipakai, supaya pengalaman konsisten di semua tampilan.

#### Acceptance Criteria

1. WHILE lebar layar berada pada atau di bawah breakpoint `sm`, THE Card_Flow SHALL menampilkan Card dengan seluruh Option dapat dijangkau tanpa scroll horizontal.
2. THE Card_Flow, Hint_Bubble, dan Thank_You_Screen SHALL menampilkan teks dengan kontras yang terbaca pada tema terang dan tema gelap.
3. THE Card_Flow SHALL menggunakan kelas `.press` pada tombol navigasi untuk umpan balik tekan yang konsisten dengan komponen lain.

### Requirement 15: Kemudahan Pengujian dan Batasan Teknis

**User Story:** Sebagai developer, saya ingin logika alur dan teks keterangan dapat diuji otomatis tanpa library baru, supaya perubahan aman dan mudah dirawat.

#### Acceptance Criteria

1. THE Flow_Logic SHALL diimplementasikan sebagai fungsi murni tanpa ketergantungan pada DOM, store, atau jaringan.
2. THE Hint_Text_Resolver SHALL diimplementasikan sebagai fungsi murni tanpa ketergantungan pada DOM, store, atau jaringan.
3. THE Flow_Logic SHALL menyediakan fungsi murni untuk urutan Card, kelengkapan Card, keputusan Auto_Advance, dan Phase_Resolver yang dapat diuji dengan `bun test`.
4. THE Checkin_Page SHALL diimplementasikan tanpa menambah dependensi library baru pada `package.json`.

### Requirement 16: Latar Pemandangan Buatan

**User Story:** Sebagai pengguna, saya ingin latar kartu berupa pemandangan buatan yang tenang, supaya mengisi check-in terasa menenangkan dan selaras dengan nuansa "Air Tenang" Mindscape.

#### Acceptance Criteria

1. THE Card SHALL menampilkan Scenery sebagai latar di belakang isi Card.
2. THE Scenery SHALL terdiri dari SVG inline berlapis: langit bergradasi, matahari dengan cahaya lembut, perbukitan jauh, dan dua lapis gelombang air.
3. THE Scenery SHALL memakai warna dari token palet web yang sudah ada tanpa nilai warna hex baru, tanpa file gambar, dan tanpa library tambahan.
4. THE Scenery SHALL tampil dengan warna yang serasi dan terbaca pada tema terang dan tema gelap.
5. THE Scenery SHALL berada dalam pembungkus tersendiri yang dipotong mengikuti sudut Card, sementara Card dan pembungkus Option tetap tanpa `overflow-hidden` sesuai Requirement 6.9.
6. THE Scenery SHALL memiliki `aria-hidden="true"` dan `pointer-events: none`, serta tidak menerima fokus keyboard.
7. THE Scenery SHALL memudar ke warna permukaan Card pada bagian atas dan memakai opasitas rendah, sehingga teks soal, label Option, dan tombol tetap terbaca dengan kontras teks isi minimal 4,5:1 pada kedua tema.
8. WHEN Card aktif berganti, THE Scenery SHALL menggeser posisi matahari secara halus: Card 1 rendah di kiri (pagi), Card 2 tinggi di tengah (siang), dan Card 3 rendah di kanan (senja), menggunakan `motionSafe(DURATION.drawer)`.
9. THE Thank_You_Screen SHALL menampilkan Scenery dengan Scenery_Variant `thanks`, yaitu matahari di tengah pada ketinggian sedang.
10. WHILE Reduced_Motion tidak aktif, THE Scenery SHALL menggerakkan dua lapis gelombang secara perlahan memakai keyframes `wave-drift` dan `wave-drift-slow` yang sudah ada.
11. WHILE Reduced_Motion aktif, THE Scenery SHALL tampil statis tanpa gerakan gelombang maupun pergeseran matahari.
12. THE Scenery SHALL dianimasikan hanya melalui properti `transform` dan `opacity`.
13. THE Scenery SHALL mengisi lebar Card pada semua ukuran layar dengan `preserveAspectRatio` yang menjaga lapisan gelombang tetap menempel di dasar Card.
14. THE Scene_Config_Resolver SHALL berupa fungsi murni tanpa ketergantungan pada DOM, store, atau jaringan, dan SHALL mengembalikan posisi matahari horizontal dan vertikal dalam rentang 0 sampai 100 serta kekuatan cahaya dalam rentang 0 sampai 1 untuk setiap Scenery_Variant.
15. THE Scene_Config_Resolver SHALL mengembalikan posisi horizontal matahari yang meningkat dari Card 1 ke Card 2 ke Card 3, dan posisi vertikal Card 2 yang lebih tinggi di langit (nilai lebih kecil) daripada Card 1 dan Card 3.
