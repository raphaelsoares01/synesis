export const projectChangeKey = "synesis:project-change";
let latestChange: string | null = null;

export function markProjectsChanged(notifyCurrentView = true) {
  latestChange = crypto.randomUUID();
  try {
    localStorage.setItem(projectChangeKey, latestChange);
  } catch {}
  if (notifyCurrentView) window.dispatchEvent(new Event(projectChangeKey));
}

export function getProjectChange() {
  try {
    return localStorage.getItem(projectChangeKey) ?? latestChange;
  } catch {
    return latestChange;
  }
}
