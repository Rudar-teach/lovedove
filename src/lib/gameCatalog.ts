/**
 * Live games_catalog overlay, cached for 5 minutes.
 *
 * /games re-mounts on every navigation back to it — without a cache the
 * whole table is re-fetched each time (and the 150+ row merge re-runs).
 * The overlay only changes when an admin adds a row, so a short TTL is
 * plenty; admin edits surface within 5 minutes.
 */

import { supabase } from './supabase';

let cached: { t: number; rows: any[] } | null = null;
const CATALOG_TTL_MS = 5 * 60 * 1000;

export async function getGameCatalog(): Promise<any[]> {
  if (cached && Date.now() - cached.t < CATALOG_TTL_MS) return cached.rows;
  // The live games_catalog table has no is_featured/play_count columns
  // (see supabase/migrations/20261102_performance_indexes.sql), so ordering
  // by them errors the whole query. Order by the indexed browse columns
  // instead and default the missing fields for the catalog UI.
  const { data, error } = await supabase
    .from('games_catalog')
    .select('*')
    .order('category', { ascending: true })
    .order('route_path', { ascending: true });
  if (!error) {
    const rows = (data || []).map((row: any) => ({
      is_featured: false,
      play_count: 0,
      ...row,
    }));
    cached = { t: Date.now(), rows };
  }
  return cached?.rows ?? [];
}

/** Force the next read to hit the DB (after an admin edit, e.g.). */
export function invalidateGameCatalog(): void {
  cached = null;
}
