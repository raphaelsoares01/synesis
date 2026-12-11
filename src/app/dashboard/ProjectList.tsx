import Image from "next/image";
import Link from "next/link";
import { projectDate, projectHref, projectType, type ProjectSummary } from "@/lib/project-types";
import ProjectMenu from "./ProjectMenu";
import ProjectListRefresh from "./ProjectListRefresh";
import styles from "./dashboard.module.css";

export default function ProjectList({ projects, failed, owner }: {
  projects: ProjectSummary[];
  failed: boolean;
  owner?: string;
}) {
  if (failed) return <><ProjectListRefresh /><p className={styles.projectMessage} role="alert">Não foi possível carregar os projetos. Recarregue a página para tentar novamente.</p></>;
  if (!projects.length) return <><ProjectListRefresh /><p className={styles.projectMessage}>Nenhum projeto por aqui.</p></>;

  return (
    <><ProjectListRefresh /><ul className={styles.projectList}>
      {projects.map((project) => {
        const type = projectType(project.type);
        const updated = project.updated_at ?? project.created_at;
        return (
          <li className={styles.projectRow} key={project.id}>
            <Link className={styles.projectLink} href={projectHref(project.id)} prefetch={false}>
              <span className={styles.projectIcon}><Image src={type.icon} alt="" width={type.width} height={type.height} /></span>
              <span className={styles.projectDetails}>
                <strong>{project.name}</strong>
                <small>{type.label} <span aria-hidden="true">·</span> <time dateTime={updated}>{projectDate(updated)}</time></small>
              </span>
            </Link>
            {owner && <ProjectMenu id={project.id} name={project.name} owner={owner} />}
          </li>
        );
      })}
    </ul></>
  );
}
