import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Titik Rancang Estimator NEXT",
  description: "Prototipe Putaran 1 — workspace profesional untuk RAB, AHSP, quantity takeoff, BIM 4D/5D.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
