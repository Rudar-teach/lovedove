export function spotifyTrackEmbed(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    if (url.origin !== 'https://open.spotify.com' || url.username || url.password) return null;
    const match = /^\/(?:intl-[a-z-]+\/)?(?:embed\/)?track\/([A-Za-z0-9]{22})\/?$/.exec(url.pathname);
    return match ? 'https://open.spotify.com/embed/track/' + match[1] : null;
  } catch {
    return null;
  }
}
