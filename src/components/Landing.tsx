"use client";

import { useCallback, useState, type ReactNode } from "react";
import Hero from "./Hero";
import Navbar from "./Navbar";

export default function Landing({ children }: { children: ReactNode }) {
  const [introComplete, setIntroComplete] = useState(false);
  const revealNavbar = useCallback(() => setIntroComplete(true), []);

  return (
    <>
      <Navbar visible={introComplete} />

      <main data-intro-complete={introComplete}>
        <Hero onIntroComplete={revealNavbar} />
        {children}
      </main>
    </>
  );
}
