import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "./studio.css";

export const metadata: Metadata = {
  title: "Titik Rancang Estimator — RAB, EE, Jadwal & Kurva S",
  description:
    "Ruang kerja penyusunan Rencana Anggaran Biaya, Engineer's Estimate, jadwal, Kurva S, dan dokumen pelaksanaan proyek konstruksi Indonesia.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
