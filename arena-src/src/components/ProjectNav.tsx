"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "", label: "Ringkasan", icon: "◧" },
  { href: "/volume", label: "Volume & Pemetaan", icon: "▤" },
  { href: "/harga", label: "Harga & AHSP", icon: "₨" },
  { href: "/rab", label: "RAB & Rekap", icon: "∑" },
  { href: "/jadwal", label: "Jadwal & Kurva S", icon: "◔" },
  { href: "/dokumen", label: "Dokumen & Terbit", icon: "▥" },
];

export function ProjectNav({ projectId }: { projectId: number }) {
  const pathname = usePathname();
  const base = `/proyek/${projectId}`;
  return (
    <nav className="space-y-1">
      {LINKS.map((link) => {
        const href = `${base}${link.href}`;
        const active = link.href === "" ? pathname === base : pathname.startsWith(href);
        return (
          <Link key={link.href} href={href} className="side-link" data-active={active}>
            <span className="flex items-center gap-2">
              <span aria-hidden className="w-3 text-center text-[11px] opacity-70">
                {link.icon}
              </span>
              {link.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
