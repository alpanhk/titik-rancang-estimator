"use client";
import dynamic from "next/dynamic";

// Aplikasi sepenuhnya berjalan di sisi klien (state lokal, tanpa API/database) agar siap dibungkus sebagai aplikasi desktop.
const AppShell = dynamic(() => import("@/shell/AppShell"), {
  ssr: false,
  loading: () => (
    <div className="boot">
      <span className="dot" />
      <b>TITIK RANCANG</b> Estimator NEXT — memuat ruang kerja…
    </div>
  ),
});

export default function Page() {
  return <AppShell />;
}
