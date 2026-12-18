/** Editor state with undo/redo, plus saving projects on this computer. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { get, set } from 'idb-keyval';
import { normalise, type EditorProject } from './types';

const KEY = 'sp:editor:projects';

export async function listProjects(): Promise<EditorProject[]> {
  const all = ((await get(KEY)) as EditorProject[] | undefined) ?? [];
  return all.map(normalise).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
export async function saveProject(p: EditorProject) {
  const all = ((await get(KEY)) as EditorProject[] | undefined) ?? [];
  const i = all.findIndex((x) => x.id === p.id);
  if (i >= 0) all[i] = p; else all.push(p);
  await set(KEY, all);
}
export async function deleteProject(id: string) {
  const all = ((await get(KEY)) as EditorProject[] | undefined) ?? [];
  await set(KEY, all.filter((x) => x.id !== id));
}

/**
 * Holds the project being edited. `update` records an undo step; pass `{ merge: true }` for
 * continuous changes (dragging, sliders) so one drag is one undo step.
 */
export function useEditor(initial: EditorProject) {
  const [project, setProject] = useState(initial);
  const past = useRef<EditorProject[]>([]);
  const future = useRef<EditorProject[]>([]);
  const lastMerge = useRef(0);
  const [, force] = useState(0);

  const update = useCallback((fn: (p: EditorProject) => EditorProject, opts: { merge?: boolean } = {}) => {
    setProject((cur) => {
      const next = { ...fn(cur), updatedAt: new Date().toISOString() };
      const now = Date.now();
      if (!(opts.merge && now - lastMerge.current < 600)) {
        past.current.push(cur);
        if (past.current.length > 120) past.current.shift();
        future.current = [];
      }
      lastMerge.current = opts.merge ? now : 0;
      return next;
    });
    force((n) => n + 1);
  }, []);

  const undo = useCallback(() => {
    setProject((cur) => {
      const prev = past.current.pop();
      if (!prev) return cur;
      future.current.push(cur);
      return prev;
    });
    force((n) => n + 1);
  }, []);
  const redo = useCallback(() => {
    setProject((cur) => {
      const nxt = future.current.pop();
      if (!nxt) return cur;
      past.current.push(cur);
      return nxt;
    });
    force((n) => n + 1);
  }, []);

  // Autosave a moment after changes stop.
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    setSaved(false);
    const t = setTimeout(() => { void saveProject(project).then(() => setSaved(true)); }, 700);
    return () => clearTimeout(t);
  }, [project]);

  return { project, update, undo, redo, canUndo: past.current.length > 0, canRedo: future.current.length > 0, saved };
}
