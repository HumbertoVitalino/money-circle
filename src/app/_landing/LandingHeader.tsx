"use client";

// Intent 261211, Step 18 (FR1.3): the landing page's quiet header. It stays at the top while the
// page scrolls and gets its background and bottom line only once the page has scrolled, so the
// opening reads as one open page. The brand and the links are rendered on the server and passed in.
import { type ReactNode, useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function LandingHeader({ children }: { children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header
      data-testid="landing-header"
      data-scrolled={scrolled ? "true" : "false"}
      className={cn(
        "sticky top-0 z-20 border-b transition-colors duration-300",
        scrolled ? "border-border bg-background" : "border-transparent bg-transparent",
      )}
    >
      {children}
    </header>
  );
}
