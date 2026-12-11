"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getProjectChange, projectChangeKey } from "@/lib/project-refresh";

const lastViewed = new Map<string, string>();

export default function ProjectListRefresh() {
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    function refreshIfChanged() {
      const token = getProjectChange();
      if (!token || lastViewed.get(pathname) === token) return;
      lastViewed.set(pathname, token);
      router.refresh();
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === projectChangeKey) refreshIfChanged();
    };
    refreshIfChanged();
    window.addEventListener(projectChangeKey, refreshIfChanged);
    window.addEventListener("pageshow", refreshIfChanged);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(projectChangeKey, refreshIfChanged);
      window.removeEventListener("pageshow", refreshIfChanged);
      window.removeEventListener("storage", onStorage);
    };
  }, [pathname, router]);
  return null;
}
