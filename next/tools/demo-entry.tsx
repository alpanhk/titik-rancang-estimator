// Titik masuk bundel offline Demo-Next.html: pasang AppShell ke #root.
// CSS tidak diimpor di sini — tools/bundle-demo.mjs menyisipkan hasil PostCSS/Tailwind secara inline.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import AppShell from "@/shell/AppShell";

const root = document.getElementById("root");
if (!root) throw new Error("Elemen #root tidak ditemukan (Demo-Next.html korup?)");
createRoot(root).render(
  <StrictMode>
    <AppShell />
  </StrictMode>,
);
