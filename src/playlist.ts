export interface Video {
  id: string;
  title: string;
  url: string;
}

export interface Playlist {
  id: string;
  title: string;
  videos: Video[];
  /** Entries yt-dlp listed but that cannot be added (private/deleted). */
  skipped: { id: string; reason: string }[];
}

const UNAVAILABLE_TITLES: Record<string, true> = {
  "[Private video]": true,
  "[Deleted video]": true,
};

/**
 * The video id in a YouTube video link (watch, youtu.be, shorts, live), or undefined for
 * anything else. A watch link that also carries `list=` is the one video, not the playlist.
 */
export function parseVideoId(link: string): string | undefined {
  const url = URL.parse(link);
  if (!url) return undefined;
  const host = url.hostname.replace(/^(www|m|music)\./, "");
  let id: string | null | undefined;
  if (host === "youtu.be") id = url.pathname.split("/")[1];
  else if (host === "youtube.com") {
    id = url.pathname === "/watch"
      ? url.searchParams.get("v")
      : url.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1];
  }
  return id && /^[\w-]{11}$/.test(id) ? id : undefined;
}

/** Title for the log only, so any failure falls back to the id. */
async function fetchTitle(url: string): Promise<string | undefined> {
  try {
    const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`);
    return response.ok ? ((await response.json()) as { title?: string }).title : undefined;
  } catch {
    return undefined;
  }
}

/** Single videos, handled as one ongoing playlist so they share a notebook across runs. */
export async function singleVideos(ids: string[]): Promise<Playlist> {
  const videos = await Promise.all(
    [...new Set(ids)].map(async (id) => {
      const url = `https://www.youtube.com/watch?v=${id}`;
      return { id, title: (await fetchTitle(url)) ?? id, url };
    }),
  );
  return { id: "single-videos", title: "YouTube videos", videos, skipped: [] };
}

export async function fetchPlaylist(url: string): Promise<Playlist> {
  const proc = Bun.spawn(["yt-dlp", "--flat-playlist", "-J", "--no-warnings", url], {
    stdout: "pipe",
    stderr: "pipe",
  });
  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  if (code !== 0) throw new Error(`yt-dlp failed (${code}): ${err.trim()}`);

  const json = JSON.parse(out);
  if (json._type !== "playlist") throw new Error(`Not a playlist URL: ${url}`);
  const entries: { id: string; title?: string; availability?: string | null }[] =
    json.entries ?? [];
  if (json.playlist_count && entries.length < json.playlist_count) {
    // yt-dlp silently drops entries when YouTube's page format outruns it.
    throw new Error(
      `yt-dlp returned ${entries.length}/${json.playlist_count} entries; run \`yt-dlp -U\` (or brew upgrade yt-dlp).`,
    );
  }

  const videos: Video[] = [];
  const skipped: Playlist["skipped"] = [];
  for (const e of entries) {
    const title = e.title ?? e.id;
    if (UNAVAILABLE_TITLES[title] || e.availability === "private") {
      skipped.push({ id: e.id, reason: title });
      continue;
    }
    videos.push({ id: e.id, title, url: `https://www.youtube.com/watch?v=${e.id}` });
  }
  return { id: json.id, title: json.title, videos, skipped };
}
