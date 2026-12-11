import type { Metadata } from "next";
import Link from "next/link";
import { getProjectSession, listProjects } from "@/lib/projects";
import DashboardFrame from "../DashboardFrame";
import ProjectList from "../ProjectList";
import styles from "../dashboard.module.css";

export const metadata: Metadata = { title: "Projetos | SYNESIS" };
const pageSize = 24;

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const requestedPage = Number((await searchParams).page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 1_000_000 ? requestedPage : 1;
  const [{ userId, claims }, projects] = await Promise.all([
    getProjectSession(),
    listProjects((page - 1) * pageSize, pageSize + 1),
  ]);
  const name = typeof claims.user_metadata?.full_name === "string" ? claims.user_metadata.full_name.trim() : "";
  const rows = projects.data ?? [];
  return (
    <DashboardFrame section={1} name={name} email={claims.email}>
      <h1 className={styles.welcome} lang="en">Projects</h1>
      <ProjectList projects={rows.slice(0, pageSize)} failed={Boolean(projects.error)} owner={userId} />
      {(page > 1 || rows.length > pageSize) && (
        <nav className={styles.pagination} aria-label="Páginas de projetos">
          {page > 1 && <Link href={page === 2 ? "/dashboard/projects" : `?page=${page - 1}`} prefetch={false}>← Anterior</Link>}
          <span>Página {page}</span>
          {rows.length > pageSize && <Link href={`?page=${page + 1}`} prefetch={false}>Próxima →</Link>}
        </nav>
      )}
    </DashboardFrame>
  );
}
