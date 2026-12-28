import type { Text } from './services'

/** The general guide that comes with Bishop. The start page points new people to it. Words in bold are the names of buttons, so they change along with those. */
export const firstDay: { id: string; title: Text; body: Text } = {
  id: 'first-day', title: { en: 'Your first day with Bishop', id: 'Hari pertama Anda dengan Bishop' }, body: {
    en: `Bishop helps you check faces, voices, signatures and images. It gives you a reason to look closer. **The decision stays yours.**

## Your first check

1. Open **All services** and choose one you can use.
2. Drag in a photo, recording or document, or choose one from your computer.
3. Read the answer. **How to read this result** explains what it means, and what it doesn’t.

## If a service is locked

Choose **Request access** and say what you need it for. An administrator decides, and the start page tells you as soon as that’s done.

## Reading an answer

- **Unclear**, in yellow, means that a person needs to look.
- A score says how sure the engine is, not that it’s right.
- If there’s no answer, the page says why and what to try next.

## Keeping a result

Bishop doesn’t keep the files you check or the answers you get. Choose **Result sheet** to print an answer, save it as a PDF or copy it as text. The activity log does record who used which service, when, and whether it worked.

## Good habits

- Only check files that belong to a case you’re working on.
- Write down what you saw yourself, not just the score.
- Ask a colleague to look when you aren’t sure.`,
    id: `Bishop membantu Anda memeriksa wajah, suara, tanda tangan, dan gambar. Hasilnya menjadi alasan untuk melihat lebih teliti. **Keputusan tetap di tangan Anda.**

## Pemeriksaan pertama Anda

1. Buka **Semua layanan** dan pilih layanan yang dapat Anda gunakan.
2. Seret foto, rekaman, atau dokumen ke halaman, atau pilih dari komputer Anda.
3. Baca jawabannya. **Cara membaca hasil ini** menjelaskan apa artinya, dan apa yang bukan artinya.

## Jika layanan terkunci

Pilih **Minta akses** dan jelaskan keperluannya. Administrator yang memutuskan, dan halaman awal memberi tahu Anda begitu keputusannya ada.

## Membaca jawaban

- **Belum jelas**, dengan warna kuning, berarti harus dilihat oleh orang.
- Skor menunjukkan seberapa yakin mesinnya, bukan bahwa jawabannya benar.
- Bila tidak ada jawaban, halaman menjelaskan sebabnya dan apa yang dapat dicoba.

## Menyimpan hasil

Bishop tidak menyimpan berkas yang Anda periksa atau jawaban yang Anda dapat. Pilih **Lembar hasil** untuk mencetak jawaban, menyimpannya sebagai PDF, atau menyalinnya sebagai teks. Log aktivitas tetap mencatat siapa yang memakai layanan apa, kapan, dan apakah berhasil.

## Kebiasaan baik

- Periksa hanya berkas yang terkait dengan kasus Anda.
- Catat apa yang Anda lihat sendiri, bukan hanya skornya.
- Minta rekan ikut melihat bila Anda ragu.`,
  },
}
