import Image from "next/image";
import type { ReactNode } from "react";
import { getAccountSession } from "@/lib/account";
import DashboardAccount from "./DashboardAccount";
import DashboardNavigation from "./DashboardNavigation";
import styles from "./dashboard.module.css";

const clouds = [
  { file: "top-right-cloud.png", width: 1881, height: 836, sizes: "(max-width: 30rem) clamp(12rem, 60vw, 18rem), clamp(18rem, 42vw, 42rem)", className: styles.topRight },
  { file: "bottom-left-cloud.png", width: 1654, height: 951, sizes: "(max-width: 30rem) clamp(14rem, 70vw, 21rem), clamp(21rem, 58vw, 54rem)", className: styles.bottomLeft },
  { file: "bottom-right-cloud.png", width: 1195, height: 1316, sizes: "(max-width: 30rem) clamp(6rem, 30vw, 9rem), clamp(9rem, 22vw, 18rem)", className: styles.bottomRight },
];

export default async function DashboardFrame({ children, section }: {
  children: ReactNode;
  section: 0 | 1 | 4;
}) {
  const { settings } = await getAccountSession();
  return (
    <div className={styles.dashboard} data-density={settings.density}
      data-reduce-motion={settings.reduceMotion ? "" : undefined}>
      <div className={styles.clouds} aria-hidden="true">
        {clouds.map(({ file, ...props }) => (
          <Image key={file} src={`/images/clouds/hero/${file}`} alt=""
            loading={file === "bottom-right-cloud.png" ? "lazy" : "eager"} {...props} />
        ))}
      </div>
      <DashboardNavigation key={section} section={section}>
        <header className={styles.topBar}>
          <div className={styles.search}>
            <Image src="/icons/Main/search.svg" alt="" width={32} height={32} />
            <span lang="en">Search for models or projects...</span>
          </div>
          <DashboardAccount />
        </header>
        {children}
      </DashboardNavigation>
    </div>
  );
}
