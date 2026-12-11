import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import WhiteboardLoader from "@/components/whiteboard/WhiteboardLoader";
import { readBoard } from "@/components/whiteboard/model";
import { projectDate, projectType } from "@/lib/project-types";
import { getProject, getProjectSession } from "@/lib/projects";
import DashboardFrame from "../../DashboardFrame";
import ProjectMenu from "../../ProjectMenu";
import styles from "../../dashboard.module.css";

export const metadata: Metadata = { title: "Projeto | SYNESIS" };

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ data: project, error }, { userId, claims }] = await Promise.all([getProject(id), getProjectSession()]);
  if (error?.code === "22P02") notFound();
  if (error) {
    return <main className="grid min-h-svh place-content-center gap-4 p-6 font-sans">
      <p role="alert">Não foi possível carregar o projeto.</p>
      <Link className="text-primary underline" href="/dashboard/projects">Voltar para Projects</Link>
    </main>;
  }
  if (!project) notFound();

  if (project.type === "whiteboard") {
    const document = readBoard(project.content);
    if (document) {
      return <WhiteboardLoader key={project.id} initial={{ name: project.name, document }}
        version={project.updated_at} projectId={project.id} owner={userId} />;
    }
  }

  const type = projectType(project.type);
  const name = typeof claims.user_metadata?.full_name === "string" ? claims.user_metadata.full_name.trim() : "";
  return (
    <DashboardFrame section={1} name={name} email={claims.email}>
      <h1 className={styles.welcome}>{project.name}</h1>
      <div className={styles.projectRow}>
        <span className={styles.projectLink}>
          <span className={styles.projectIcon}><Image src={type.icon} alt="" width={type.width} height={type.height} /></span>
          <span className={styles.projectDetails}>
            <strong>{type.label}</strong>
            <small>Atualizado em {projectDate(project.updated_at ?? project.created_at)}</small>
          </span>
        </span>
        <ProjectMenu id={project.id} name={project.name} owner={userId} />
      </div>
      {project.type === "whiteboard" && <p className={styles.projectMessage} role="alert">Esta Whiteboard usa um formato de conteúdo incompatível.</p>}
      <Link className={styles.pagination} href="/dashboard/projects">← Voltar para Projects</Link>
    </DashboardFrame>
  );
}
