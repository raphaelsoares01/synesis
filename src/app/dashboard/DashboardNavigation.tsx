"use client";

import Image from "next/image";
import Link from "next/link";
import { Fragment, type CSSProperties, type ReactNode, useState } from "react";
import { profileHref } from "@/lib/account-settings";
import styles from "./dashboard.module.css";

const sections = [
  { label: "Home", icon: "home", width: 35, height: 35, href: "/dashboard" },
  { label: "Projects", icon: "projects", width: 38, height: 30, href: "/dashboard/projects" },
  { label: "Flash Cards", icon: "flashcards", width: 35, height: 36 },
  { label: "Studio", icon: "studio", width: 247, height: 296 },
  { label: "Perfil", icon: "profile", width: 36, height: 40, href: profileHref() },
];

export default function DashboardNavigation({ children, section }: { children: ReactNode; section: 0 | 1 | 4 }) {
  const [activeIndex, setActiveIndex] = useState<number>(section);
  return (
    <>
      <aside className={styles.sidebar}>
        <nav className={styles.navigation} aria-label="Workspace" lang="en"
          style={{ "--active-index": activeIndex } as CSSProperties}>
          <div className={styles.highlight} aria-hidden="true" data-profile={activeIndex === 4 ? "" : undefined} />
          {sections.map(({ label, icon, width, height, href }, index) => {
            const content = (
              <>
                <span className={styles.navIcon}>
                  <Image src={icon === "profile" ? "/icons/user.svg" : `/icons/Main/Sidebar/${icon}.svg`} alt="" width={width} height={height} />
                  <Image src={icon === "profile" ? "/icons/Main/user2.svg" : `/icons/Main/Sidebar/${icon}-on.svg`} alt="" width={width} height={height} />
                </span>
                <span lang={icon === "profile" ? "pt-BR" : undefined}>{label}</span>
              </>
            );
            const props = { className: styles.navButton, "aria-controls": "dashboard-content" };
            return href ? (
              <Fragment key={icon}>
                {icon === "profile" && <span className={styles.navDivider} aria-hidden="true" />}
                <Link href={href} prefetch={false} {...props}
                  data-profile={icon === "profile" ? "" : undefined}
                  aria-current={activeIndex === index ? "page" : undefined}
                  onNavigate={() => { if (index === section) setActiveIndex(section); }}>
                  {content}
                </Link>
              </Fragment>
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
