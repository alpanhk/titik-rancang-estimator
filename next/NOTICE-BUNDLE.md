# NOTICE — Bundle Demo (`Demo-Next.html`)

`Demo-Next.html` adalah bundle hasil build (`tools/bundle-demo.mjs`: esbuild IIFE minify +
PostCSS/Tailwind inline, satu berkas offline `file://` tanpa CDN/`_next/`). Sumbernya di
folder ini (`src/`, `tools/demo-entry.tsx`); bundle dapat dibangun ulang dengan:

```sh
npm ci
npm run bundle:demo   # menulis Demo-Next.html di folder ini
```

## Dependensi runtime yang masuk bundle

| Paket | Versi | Lisensi |
|---|---|---|
| react | 19.2.6 | MIT |
| react-dom | 19.2.6 | MIT |
| scheduler (via react-dom) | 0.27.0 | MIT |
| lucide-react | 1.92.0 | ISC |
| tailwindcss (CSS terkompilasi) | 4.1.17 | MIT |

Alat build saja (tidak masuk bundle): esbuild 0.25.12 (MIT), postcss 8.5.23 (MIT),
@tailwindcss/postcss 4.1.17 (MIT), typescript 5.9.3 (Apache-2.0), next 16.4.6 (MIT).

Teks lisensi lengkap mengikuti paketnya masing-masing (`node_modules/<paket>/package.json`
dan berkas LICENSE di dalam paket; versi terkunci di `package-lock.json`).
Bundle ini tidak mengubah lisensi kode pemilik — lihat `../NOTICE.txt` di akar repositori
(status lisensi pemilik TIDAK DITENTUKAN di sana).

## Identitas bundle baseline

- `Demo-Next.html`: 628.329 B, SHA256 `4d9374200199d941ac45cd57c5a592227a0803ca67bd15797a22c1ebbbbc9f4e9`
- Dibangun dari ZIP baseline `Source-Next.zip` SHA256 `9e66f5899b0c8e5898c1902e03ad34fd16db23a679abac289536519426749a2c` (481.005 B).
