import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { BoardType } from "@/lib/project-types";
import { markProjectsChanged } from "@/lib/project-refresh";
import { readBoard, type BoardSnapshot } from "./model";

type Version = string | null;
type SaveStatus = "saved" | "pending" | "saving" | "error" | "conflict";
type Draft = { version: Version; snapshot: BoardSnapshot; attempted?: BoardSnapshot };
const delay = 650;

function readSnapshot(value: Partial<BoardSnapshot> | undefined): BoardSnapshot | undefined {
  const document = readBoard(value?.document);
  if (document && typeof value?.name === "string") return { name: value.name, document };
}

function readDraft(key: string): Draft | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const { version, snapshot, attempted } = JSON.parse(raw);
    const local = readSnapshot(snapshot);
    if (!local || (version !== null && typeof version !== "string")) return null;
    return { version, snapshot: local, attempted: attempted === true ? local : readSnapshot(attempted) };
  } catch {
    return null;
  }
}

function snapshotsMatch(a: BoardSnapshot, b: BoardSnapshot) {
  return a.name === b.name && (a.document === b.document
    || JSON.stringify(readBoard(a.document)) === JSON.stringify(readBoard(b.document)));
}

function restore(key: string, initial: BoardSnapshot, version: Version): Draft & { status: SaveStatus } {
  const draft = readDraft(key);
  if (!draft || snapshotsMatch(draft.snapshot, initial)) return { version, snapshot: initial, status: "saved" };
  if (draft.version === version) return { ...draft, status: "pending" };
  if (draft.attempted && snapshotsMatch(draft.attempted, initial)) {
    return { version, snapshot: draft.snapshot, status: "pending" };
  }
  return { ...draft, status: "conflict" };
}

export function useBoardSave(id: string, owner: string, initial: BoardSnapshot, version: Version, type: BoardType) {
  const key = `synesis:${type}:${owner}:${id}`;
  const [start] = useState(() => restore(key, initial, version));
  const [status, setStatus] = useState<SaveStatus>(start.status);
  const [draftError, setDraftError] = useState(false);
  const latest = useRef(start.snapshot);
  const saved = useRef(initial);
  const revision = useRef(start.version);
  const attempted = useRef(start.attempted);
  const conflicted = useRef(start.status === "conflict");
  const running = useRef<Promise<boolean> | null>(null);
  const timeout = useRef<number>(undefined);
  const mounted = useRef(false);
  const stopped = useRef(false);

  const report = useCallback((next: SaveStatus) => {
    if (mounted.current && !stopped.current) setStatus(next);
  }, []);

  const persistDraft = useCallback(() => {
    if (stopped.current) return;
    try {
      if (latest.current === saved.current && !attempted.current) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify({
        version: revision.current,
        snapshot: latest.current,
        attempted: attempted.current === latest.current ? true : attempted.current,
      }));
      if (mounted.current) setDraftError(false);
    } catch {
      if (mounted.current) setDraftError(true);
    }
  }, [key]);

  const flush = useCallback(async function flush(): Promise<boolean> {
    window.clearTimeout(timeout.current);
    if (running.current) {
      if (!await running.current) return false;
      return flush();
    }
    if (stopped.current || conflicted.current) return false;
    if (latest.current === saved.current && !attempted.current) return true;
    report("saving");

    async function checkAttempt() {
      const { data: remote, error } = await createClient().from("projects")
        .select("name,content,updated_at").eq("id", id).eq("user_id", owner).eq("type", type)
        .abortSignal(AbortSignal.timeout(12000)).maybeSingle();
      if (error) throw error;
      if (remote && remote.updated_at === revision.current) {
        attempted.current = undefined;
        persistDraft();
        return true;
      }
      const sent = attempted.current;
      const document = readBoard(remote?.content);
      if (remote && document && sent && snapshotsMatch(sent, { name: remote.name, document })) {
        revision.current = remote.updated_at;
        saved.current = sent;
        attempted.current = undefined;
        persistDraft();
        markProjectsChanged();
        return true;
      }
      conflicted.current = true;
      report("conflict");
      return false;
    }

    const save = async () => {
      try {
        if (attempted.current && !await checkAttempt()) return false;
        if (stopped.current) return false;
        const snapshot = latest.current;
        if (snapshotsMatch(snapshot, saved.current)) {
          saved.current = snapshot;
          persistDraft();
          report("saved");
          return true;
        }
        attempted.current = snapshot;
        persistDraft();

        const query = createClient().from("projects")
          .update({ name: snapshot.name, content: snapshot.document })
          .eq("id", id).eq("user_id", owner).eq("type", type);
        const guarded = revision.current === null
          ? query.is("updated_at", null)
          : query.eq("updated_at", revision.current);
        const { data, error } = await guarded.abortSignal(AbortSignal.timeout(12000)).select("updated_at").maybeSingle();
        if (stopped.current) return false;
        if (error) throw error;
        if (!data) {
          if (!await checkAttempt()) return false;
          if (saved.current !== snapshot) throw new Error("Update was not applied");
        } else {
          revision.current = data.updated_at;
          saved.current = snapshot;
          attempted.current = undefined;
          persistDraft();
          markProjectsChanged();
        }
        report(latest.current === saved.current ? "saved" : "pending");
        return true;
      } catch {
        report("error");
        return false;
      }
    };

    running.current = save();
    let successful = false;
    try {
      successful = await running.current;
      return successful;
    } finally {
      running.current = null;
      if (successful && !mounted.current && latest.current !== saved.current && !stopped.current) void flush();
    }
  }, [id, owner, type, persistDraft, report]);

  async function flushAll(): Promise<boolean> {
    do {
      if (!await flush()) return false;
    } while (latest.current !== saved.current);
    return true;
  }

  function change(update: (snapshot: BoardSnapshot) => BoardSnapshot) {
    const next = update(latest.current);
    if (stopped.current || next === latest.current) return;
    latest.current = next;
    persistDraft();
    if (conflicted.current) return;
    report("pending");
    window.clearTimeout(timeout.current);
    timeout.current = window.setTimeout(() => { void flush(); }, delay);
  }

  function forgetDraft() {
    stopped.current = true;
    window.clearTimeout(timeout.current);
    try { sessionStorage.removeItem(key); } catch {}
  }

  function discardDraft() {
    forgetDraft();
    window.location.reload();
  }

  useEffect(() => {
    mounted.current = true;
    if (start.status === "saved") persistDraft();
    if (start.status === "pending") {
      timeout.current = window.setTimeout(() => { void flush(); }, delay);
    }
    const retry = () => { void flush(); };
    const onHide = () => { if (document.visibilityState === "hidden") retry(); };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!stopped.current && (latest.current !== saved.current || attempted.current)) {
        event.preventDefault();
        event.returnValue = true;
      }
    };
    window.addEventListener("online", retry);
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      mounted.current = false;
      window.clearTimeout(timeout.current);
      window.removeEventListener("online", retry);
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("visibilitychange", onHide);
      if (!stopped.current && !conflicted.current && latest.current !== saved.current) void flush();
    };
  }, [flush, persistDraft, start.status]);

  return { start: start.snapshot, status, draftError, change, flush: flushAll, discardDraft, forgetDraft };
}
