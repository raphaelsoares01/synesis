export type ProjectSummary = {
  id: string;
  name: string;
  type: string | null;
  updated_at: string | null;
  created_at: string;
};

const projectTypes: Record<string, { label: string; icon: string; width: number; height: number }> = {
  whiteboard: { label: "Whiteboard", icon: "/icons/Main/Models/whiteboard.svg", width: 95, height: 88 },
  document: { label: "Document", icon: "/icons/Main/Models/document.svg", width: 63, height: 75 },
  flowchart: { label: "Flowchart", icon: "/icons/Main/Models/flowchart.svg", width: 77, height: 77 },
};

export const newProjectTypes = (["whiteboard", "document", "flowchart"] as const)
  .map((type) => ({ type, ...projectTypes[type] }));
export const maxProjectName = 120;
export const boardNames = { whiteboard: "Nova Whiteboard", flowchart: "Novo Flowchart" };
export type BoardType = keyof typeof boardNames;

export function projectType(type: string | null) {
  return type && Object.hasOwn(projectTypes, type) ? projectTypes[type] : {
    label: !type || type === "project" ? "Projeto" : type,
    icon: "/icons/Main/Sidebar/projects-on.svg",
    width: 38,
    height: 30,
  };
}

export function projectHref(id: string) {
  return `/dashboard/projects/${encodeURIComponent(id)}`;
}

export function projectDate(date: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium",
    timeZone: "America/Sao_Paulo",
  }).format(new Date(date));
}
