# Deploy Web Instan

Tool sederhana untuk deploy website ke GitHub Pages secara instan.

## Cara Pakai

1. Buka `index.html` di browser (atau deploy folder ini ke hosting).
2. Siapkan **GitHub Personal Access Token** dengan scope `repo`:
   - Buka https://github.com/settings/tokens
   - Generate new token (classic) → centang `repo`
3. Upload file HTML/CSS/JS atau ZIP.
4. Isi nama website, username GitHub, dan token.
5. Klik **Deploy Sekarang**.

Website akan live di: `https://username.github.io/nama-repo/`

## Fitur

- Drag & drop file / ZIP
- Auto extract ZIP
- Dark / Light theme
- Riwayat deploy (tersimpan di browser)
- Token & username disimpan otomatis

## Catatan

- Token hanya disimpan di browser kamu (localStorage).
- Pastikan repo belum ada atau kamu punya akses write.
- GitHub Pages kadang butuh 1-2 menit untuk aktif.
