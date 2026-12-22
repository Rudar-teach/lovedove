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
  const { data, error } = await supabase
    .from('games_catalog')
    .select('id, slug, name, description, category, emoji, difficulty, min_players, max_players, is_featured, route_path')
    .order('is_featured', { ascending: false })
    .order('name', { ascending: true });
  const rows = (data || []).map((row: any) => ({
    ...row,
    is_featured: Boolean(row.is_featured),
    // The live catalog table has no play_count column; the UI type expects one.
    play_count: 0,
  }));
  if (!error) {
    cached = { t: Date.now(), rows };
  }
  return cached?.rows ?? rows;
}

/** Force the next read to hit the DB (after an admin edit, e.g.). */
export function invalidateGameCatalog(): void {
  cached = null;
}
