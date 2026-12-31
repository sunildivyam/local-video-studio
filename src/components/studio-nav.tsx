"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { Film, Layers, ListPlus, Activity } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Queue", icon: Activity },
  { href: "/queue/new", label: "New Job", icon: ListPlus },
  { href: "/templates/new", label: "Template Builder", icon: Layers },
];

export function StudioNav() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-5 sm:px-8 gap-4">
        <Link href="/" className="flex items-center gap-3 group shrink-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-foreground shadow-sm transition-transform group-hover:scale-105">
            <Film className="h-4 w-4 stroke-[2.2]" />
          </div>
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-semibold tracking-tight text-foreground">
              Local Video Studio
            </span>
            <span className="font-mono text-[10px] tracking-wider uppercase text-muted">
              Zero-DB Pipeline
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                id={`nav-${item.label.toLowerCase().replace(/\s+/g, "-")}`}
                className={cn(
                  "relative flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors",
                  active
                    ? "text-foreground"
                    : "text-muted hover:text-foreground",
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{item.label}</span>
                {active && (
                  <motion.span
                    layoutId="studio-nav-indicator"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-x-2 -bottom-[13px] h-[2px] rounded-full bg-accent"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-1.5 font-mono text-[11px] text-muted">
          <span className="h-2 w-2 rounded-full bg-secondary" />
          <span>Local Disk</span>
        </div>
      </div>
    </header>
  );
}
