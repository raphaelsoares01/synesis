import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DashboardNavigation from "./DashboardNavigation";
import styles from "./dashboard.module.css";

export const metadata: Metadata = { title: "Painel | SYNESIS" };

const clouds = [
  { file: "top-right-cloud.png", width: 1881, height: 836, sizes: "(max-width: 30rem) clamp(12rem, 60vw, 18rem), clamp(18rem, 42vw, 42rem)", className: styles.topRight },
  { file: "bottom-left-cloud.png", width: 1654, height: 951, sizes: "(max-width: 30rem) clamp(14rem, 70vw, 21rem), clamp(21rem, 58vw, 54rem)", className: styles.bottomLeft },
  { file: "bottom-right-cloud.png", width: 1195, height: 1316, sizes: "(max-width: 30rem) clamp(6rem, 30vw, 9rem), clamp(9rem, 22vw, 18rem)", className: styles.bottomRight },
];

const projectModels = [
  { title: "Whiteboard", icon: "whiteboard.svg", width: 95, height: 88 },
  { title: "Document", icon: "document.svg", width: 63, height: 75 },
  { title: "Flowchart", icon: "flowchart.svg", width: 77, height: 77 },
];

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims.sub) redirect("/login");

  const { user_metadata, email } = data.claims;
  const name = typeof user_metadata?.full_name === "string" ? user_metadata.full_name.trim() : "";
  const initial = Array.from(name || email || "?")[0].toLocaleUpperCase("pt-BR");
  const { error } = await searchParams;

  return (
    <div className={styles.dashboard} lang="en">
      <div className={styles.clouds} aria-hidden="true">
        {clouds.map(({ file, width, height, sizes, className }) => (
          <Image
            key={file}
            className={className}
            src={`/images/clouds/hero/${file}`}
            alt=""
            width={width}
            height={height}
            sizes={sizes}
          />
        ))}
      </div>

      <DashboardNavigation>
        <header className={styles.topBar}>
          <div className={styles.search}>
            <Image src="/icons/Main/search.svg" alt="" width={32} height={32} />
            <span>Search for models or projects...</span>
          </div>

          <div className={styles.account}>
            <div className={styles.notifications}>
              <Image src="/icons/Main/notification.svg" alt="Notifications" width={30} height={36} />
            </div>
            <div className={styles.profile}>
              <span className={styles.avatar} aria-label={name ? `Profile of ${name}` : "Profile"} role="img">
                {initial}
              </span>
              <Image src="/icons/Main/arrow-down.svg" alt="" width={17} height={11} />
            </div>
          </div>
        </header>

        {error === "logout" && (
          <p className={styles.error} lang="pt-BR" role="alert">Não foi possível sair. Tente novamente.</p>
        )}

        <h1 className={styles.welcome}>Welcome, <span>{name || "there"}</span></h1>

        <section className={styles.newProject} aria-labelledby="new-project-heading">
          <h2 id="new-project-heading" className={styles.sectionHeading}>Start a New Project</h2>
          <ul className={styles.models}>
            {projectModels.map(({ title, icon, width, height }) => (
              <li key={title} className={styles.model}>
                <div className={styles.modelIcon}>
                  <Image src={`/icons/Main/Models/${icon}`} alt="" width={width} height={height} />
                </div>
                <span>{title}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.recentProjects} aria-labelledby="recent-projects-heading">
          <h2 id="recent-projects-heading" className={styles.sectionHeading}>Recent Projects</h2>
        </section>
      </DashboardNavigation>
    </div>
  );
}
