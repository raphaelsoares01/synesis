"use client";

import Image from "next/image";
import { type CSSProperties, type ReactNode, useState } from "react";
import styles from "./dashboard.module.css";

const sections = [
  { label: "Home", icon: "home", width: 35, height: 35 },
  { label: "Projects", icon: "projects", width: 38, height: 30 },
  { label: "Flash Cards", icon: "flashcards", width: 35, height: 36 },
  { label: "Studio", icon: "studio", width: 247, height: 296 },
];

export default function DashboardNavigation({ children }: { children: ReactNode }) {
  const [activeIndex, setActiveIndex] = useState(0);

  return (
    <>
      <aside className={styles.sidebar}>
        <nav
          className={styles.navigation}
          aria-label="Workspace"
          style={{ "--active-index": activeIndex } as CSSProperties}
        >
          <div className={styles.highlight} aria-hidden="true" />
          {sections.map(({ label, icon, width, height }, index) => (
            <button
              key={icon}
              type="button"
              className={styles.navButton}
              aria-current={activeIndex === index ? "true" : undefined}
              aria-controls="dashboard-content"
              onClick={() => setActiveIndex(index)}
            >
              <span className={styles.navIcon}>
                <Image src={`/icons/Main/Sidebar/${icon}.svg`} alt="" width={width} height={height} />
                <Image src={`/icons/Main/Sidebar/${icon}-on.svg`} alt="" width={width} height={height} />
              </span>
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </aside>

      <main id="dashboard-content" className={styles.content} aria-label={sections[activeIndex].label}>
        {activeIndex === 0 && <div className={styles.home}>{children}</div>}
      </main>
    </>
  );
}
