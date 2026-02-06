"use client";

import { Icon } from "@/components/Icon";
import { ThemeToggle } from "@/components/ThemeToggle";

export function Header() {
  return (
    <header className="w-full border-b border-border bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
        <div className="flex items-center gap-2 font-semibold text-lg">
          <Icon name="uma-logo" className="w-12 text-red-600" />
          Vote Notifier
        </div>
        <ThemeToggle />
      </div>
    </header>
  );
}
