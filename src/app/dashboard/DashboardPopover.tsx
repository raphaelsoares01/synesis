"use client";

import { useRef, type ReactNode } from "react";
import styles from "./dashboard.module.css";

export default function DashboardPopover({ label, trigger, triggerClass, children }: {
  label: string; trigger: ReactNode; triggerClass: string; children: ReactNode;
}) {
  const details = useRef<HTMLDetailsElement>(null);
  return (
    <details className={styles.headerPopover} ref={details}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && details.current?.open) {
          details.current.open = false;
          details.current.querySelector("summary")?.focus();
        }
      }}>
      <summary className={triggerClass} aria-label={label}>{trigger}</summary>
      <div className={styles.headerPopoverContent}>{children}</div>
    </details>
  );
}
