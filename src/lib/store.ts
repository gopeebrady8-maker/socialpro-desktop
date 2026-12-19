/**
 * Data layer with offline support.
 *  - Reads: from Supabase when online, cached on this computer (IndexedDB) so saved content
 *    can still be viewed offline.
 *  - Writes: applied locally straight away; if offline (or the request fails because of the
 *    network) they're queued and sent when the connection comes back.
 *  - Demo mode: everything lives locally, seeded with demo data.
 */
import { get, set } from 'idb-keyval';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { TableName } from '@shared/types';
import { supabase } from './supabase';
import { DEMO_MODE } from './env';
import { demoData } from './demo';

type Row = { id?: string; post_id?: string; [k: string]: unknown };
type Op = { kind: 'insert' | 'update' | 'delete'; table: TableName; id?: string; row?: Row; key: string };

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

// ---------- online status ----------
let online = typeof navigator === 'undefined' ? true : navigator.onLine;
let syncing = false;
export function useOnline() {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => (online ? (syncing ? 'syncing' : 'online') : 'offline'));
}
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => { online = true; emit(); void flushQueue(); });
  window.addEventListener('offline', () => { online = false; emit(); });
}

// ---------- local tables (demo + cache) ----------
const cacheKey = (table: TableName, scope: string) => `sp:${DEMO_MODE ? 'demo' : 'cache'}:${table}:${scope}`;
const memory = new Map<string, Row[]>();

async function readLocal(table: TableName, scope: string): Promise<Row[] | undefined> {
  const k = cacheKey(table, scope);
  if (memory.has(k)) return memory.get(k);
  const v = (await get(k)) as Row[] | undefined;
  if (v) memory.set(k, v);
  return v;
}
async function writeLocal(table: TableName, scope: string, rows: Row[]) {
  const k = cacheKey(table, scope);
  memory.set(k, rows);
  await set(k, rows);
}

let demoSeeded: Promise<void> | null = null;
function seedDemo() {
  if (!demoSeeded) demoSeeded = (async () => {
    if (await get('sp:demo:seeded')) return;
    const d = demoData() as unknown as Record<string, Row[]>;
    for (const [t, rows] of Object.entries(d)) {
      await writeLocal(t as TableName, t === 'brands' ? 'all' : 'demo-brand', rows);
    }
    await set('sp:demo:seeded', true);
  })();
  return demoSeeded;
}
export async function resetDemo() {
  await set('sp:demo:seeded', false);
  memory.clear();
  demoSeeded = null;
  await seedDemo();
  emit();
}

// ---------- write queue ----------
const QUEUE_KEY = 'sp:queue';
async function enqueue(op: Op) {
  const q = ((await get(QUEUE_KEY)) as Op[] | undefined) ?? [];
  q.push(op);
  await set(QUEUE_KEY, q);
}
const pk = (table: TableName) => (table === 'post_results' ? 'post_id' : 'id');

async function sendOp(input: Op) {
  let op = input;
  if (!supabase) return;
  const t = supabase.from(op.table);
  const key = pk(op.table);
  if (op.row) { const { posts: _j, ...clean } = op.row as Row & { posts?: unknown }; op = { ...op, row: clean }; }
  const res =
    op.kind === 'insert' ? await t.insert(op.row!) :
    op.kind === 'update' ? await t.update(op.row!).eq(key, op.id!) :
    await t.delete().eq(key, op.id!);
  if (res.error) throw res.error;
}
const isNetworkError = (e: unknown) => /fetch|network|Failed to fetch|Load failed/i.test(String((e as Error)?.message ?? e));

export async function flushQueue() {
  if (DEMO_MODE || !supabase || !online) return;
  const q = ((await get(QUEUE_KEY)) as Op[] | undefined) ?? [];
  if (!q.length) return;
  syncing = true; emit();
  const remaining: Op[] = [];
  for (let i = 0; i < q.length; i++) {
    try { await sendOp(q[i]); } catch (e) {
      if (isNetworkError(e)) { remaining.push(...q.slice(i)); break; }
      console.warn('Dropped a change the server refused:', e); // e.g. RLS or validation
    }
  }
  await set(QUEUE_KEY, remaining);
  syncing = false; emit();
}

// ---------- hook ----------
export interface TableOpts { orderBy?: string; ascending?: boolean; select?: string; filter?: (q: any) => any; scope?: string }

/**
 * useTable('posts', brandId) → rows of that brand (or all rows the user can see for 'brands').
 */
export function useTable<T extends object>(table: TableName, brandId: string | null | undefined, opts: TableOpts = {}) {
  const scope = opts.scope ?? (table === 'brands' ? 'all' : brandId ?? '');
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const l = () => setTick((x) => x + 1);
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);

  const load = useCallback(async () => {
    if (!scope) { setRows([]); setLoading(false); return; }
    if (DEMO_MODE) await seedDemo();
    const cached = (await readLocal(table, scope)) as unknown as T[] | undefined;
    if (cached) { setRows(sortRows(cached, opts)); setLoading(false); }
    if (DEMO_MODE || !supabase || !online) { setLoading(false); return; }
    try {
      const viaPost = table === 'post_results' || table === 'post_comments'; // no brand_id column: filter through the post
      let q = supabase.from(table).select(viaPost ? `${opts.select ?? '*'}, posts!inner(brand_id)` : opts.select ?? '*');
      if (viaPost && brandId) q = q.eq('posts.brand_id', brandId);
      else if (table !== 'brands' && brandId) q = q.eq('brand_id', brandId);
      if (opts.filter) q = opts.filter(q);
      if (opts.orderBy) q = q.order(opts.orderBy, { ascending: opts.ascending ?? true });
      // Read in pages of 1 000 (the server's limit per request) so big video libraries load completely.
      const data: unknown[] = [];
      for (let from = 0; ; from += 1000) {
        const { data: page, error: err } = await q.range(from, from + 999);
        if (err) throw err;
        data.push(...(page ?? []));
        if (!page || page.length < 1000 || from >= 20000) break;
      }
      await writeLocal(table, scope, data as unknown as Row[]);
      setRows(sortRows(data as unknown as T[], opts));
      emit(); // other screens showing this table pick up the fresh copy
      setError(null);
    } catch (e) {
      if (!cached) setError(String((e as Error).message ?? e));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, scope, brandId, opts.orderBy, opts.ascending, opts.select]);

  useEffect(() => { void load(); }, [load]);
  // re-read local copy when another hook instance changed the same table
  useEffect(() => {
    if (!tick) return;
    void readLocal(table, scope).then((r) => r && setRows(sortRows(r as unknown as T[], opts)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);

  const mutateLocal = async (fn: (rows: Row[]) => Row[]) => {
    const cur = ((await readLocal(table, scope)) ?? []) as Row[];
    await writeLocal(table, scope, fn(cur));
    emit();
  };

  const run = async (op: Op) => {
    if (DEMO_MODE || !supabase) return;
    if (!online) return enqueue(op);
    try { await sendOp(op); } catch (e) {
      if (isNetworkError(e)) return enqueue(op);
      await load(); // server refused: roll back to the server's truth
      throw e;
    }
  };

  const key = pk(table);
  const insert = async (row: Partial<T>) => {
    const hasBrandCol = !['brands', 'post_results', 'post_comments'].includes(table);
    const full = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...(hasBrandCol && brandId ? { brand_id: brandId } : {}), ...row } as Row;
    if (table === 'post_results') delete full.id;
    await mutateLocal((r) => [...r, full]);
    await run({ kind: 'insert', table, row: full, key: String(full[key]) });
    return full as unknown as T;
  };
  const insertMany = async (list: Partial<T>[]) => { const out: T[] = []; for (const r of list) out.push(await insert(r)); return out; };
  const update = async (id: string, patch: Partial<T>) => {
    await mutateLocal((r) => r.map((x) => (x[key] === id ? { ...x, ...patch, updated_at: new Date().toISOString() } : x)));
    await run({ kind: 'update', table, id, row: patch as unknown as Row, key: id });
  };
  const remove = async (id: string) => {
    await mutateLocal((r) => r.filter((x) => x[key] !== id));
    await run({ kind: 'delete', table, id, key: id });
  };

  return { rows, loading, error, refresh: load, insert, insertMany, update, remove };
}

function sortRows<T extends object>(rows: T[], opts: TableOpts): T[] {
  if (!opts.orderBy) return rows;
  const k = opts.orderBy, asc = opts.ascending ?? true;
  return [...rows].sort((a, b) => {
    const x = (a as Row)[k] as string | number | null, y = (b as Row)[k] as string | number | null;
    if (x == null) return 1; if (y == null) return -1;
    return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1);
  });
}
