import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { getProjectSession, listProjects } from "@/lib/projects";
import { newProjectTypes } from "@/lib/project-types";
import DashboardFrame from "./DashboardFrame";
import NewWhiteboardButton from "./NewWhiteboardButton";
import ProjectList from "./ProjectList";
import styles from "./dashboard.module.css";

export const metadata: Metadata = { title: "Painel | SYNESIS" };

async function RecentProjects() {
  const recent = await listProjects(0, 4);
  return <ProjectList projects={recent.data ?? []} failed={Boolean(recent.error)} />;
}

export default async function DashboardPage({ searchParams }: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ claims }, { error }] = await Promise.all([
    getProjectSession(),
    searchParams,
  ]);
  const name = typeof claims.user_metadata?.full_name === "string"
    ? claims.user_metadata.full_name.trim()
    : "";

  return (
    <DashboardFrame section={0} name={name} email={claims.email}>
      {error === "logout" && (
        <p className={styles.error} role="alert">Não foi possível sair. Tente novamente.</p>
      )}
      <h1 className={styles.welcome} lang="en">Welcome, <span>{name || "there"}</span></h1>

      <section className={styles.newProject} aria-labelledby="new-project-heading">
        <h2 id="new-project-heading" className={styles.sectionHeading} lang="en">Start a New Project</h2>
        <ul className={styles.models}>
          {newProjectTypes.map(({ label, icon, width, height }) => {
            const art = <div className={styles.modelIcon}><Image src={icon} alt="" width={width} height={height} /></div>;
            return (
              <li key={label}>
                {label === "Whiteboard" ? <NewWhiteboardButton>{art}</NewWhiteboardButton> : (
                  <div className={styles.model}>{art}<span>{label}</span></div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className={styles.recentProjects} aria-labelledby="recent-projects-heading">
        <h2 id="recent-projects-heading" className={styles.sectionHeading} lang="en">Recent Projects</h2>
        <Suspense fallback={<p className={styles.projectMessage} role="status">Carregando projetos…</p>}>
          <RecentProjects />
        </Suspense>
      </section>
    </DashboardFrame>
  );
}
