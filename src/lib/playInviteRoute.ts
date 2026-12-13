const LIVE_GAMES = new Set(['tictactoe', 'spicy_duo']);

export function inviteGameDestination(pair: string, slug: string): string {
  if (LIVE_GAMES.has(slug)) return `/play-together/${encodeURIComponent(pair)}?g=${slug}`;
  if (/^[a-z0-9_-]+$/.test(slug)) return `/games/${slug}`;
  return '/games';
}
