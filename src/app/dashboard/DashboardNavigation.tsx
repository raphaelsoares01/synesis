"use client";

import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, type ReactNode, useState } from "react";
import styles from "./dashboard.module.css";

const sections = [
  { label: "Home", icon: "home", width: 35, height: 35, href: "/dashboard" },
  { label: "Projects", icon: "projects", width: 38, height: 30, href: "/dashboard/projects" },
  { label: "Flash Cards", icon: "flashcards", width: 35, height: 36 },
  { label: "Studio", icon: "studio", width: 247, height: 296 },
];

export default function DashboardNavigation({ children, section }: { children: ReactNode; section: 0 | 1 }) {
  const [activeIndex, setActiveIndex] = useState<number>(section);
  return (
    <>
      <aside className={styles.sidebar}>
        <nav className={styles.navigation} aria-label="Workspace" lang="en"
          style={{ "--active-index": activeIndex } as CSSProperties}>
          <div className={styles.highlight} aria-hidden="true" />
          {sections.map(({ label, icon, width, height, href }, index) => {
            const content = (
              <>
                <span className={styles.navIcon}>
                  <Image src={`/icons/Main/Sidebar/${icon}.svg`} alt="" width={width} height={height} />
                  <Image src={`/icons/Main/Sidebar/${icon}-on.svg`} alt="" width={width} height={height} />
                </span>
                <span>{label}</span>
              </>
            );
            const props = { className: styles.navButton, "aria-controls": "dashboard-content" };
            return href ? (
              <Link key={icon} href={href} prefetch={false} {...props}
                aria-current={activeIndex === index ? "page" : undefined}
                onNavigate={() => { if (index === section) setActiveIndex(section); }}>
                {content}
              </Link>
            ) : (
              <button key={icon} type="button" {...props}
                aria-current={activeIndex === index ? "true" : undefined} onClick={() => setActiveIndex(index)}>
                {content}
              </button>
            );
          })}
        </nav>
      </aside>

      <main id="dashboard-content" className={styles.content} aria-label={sections[activeIndex].label}>
        {activeIndex === section && <div className={styles.home}>{children}</div>}
      </main>
    </>
  );
}
