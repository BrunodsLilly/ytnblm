#!/usr/bin/env bun
import { parseArgs } from "node:util";
import { login } from "./src/login";
import { parseNotebookId } from "./src/notebooklm";
import { fetchPlaylist, parseVideoId, singleVideos } from "./src/playlist";
import { sync } from "./src/sync";

const USAGE = `Usage:
  ytnblm login                         Sign in to Google (opens Chrome)
  ytnblm add <url>... [options]        Add videos and/or whole playlists as NotebookLM sources

Options for add:
  --notebook <id|url>   Target notebook (default: the one used last time for this playlist, or for single videos; else a new one)
  --max-sources <n>     Per-notebook source limit before splitting into a new notebook (default 300)
  --headed              Show the browser`;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    notebook: { type: "string" },
    "max-sources": { type: "string", default: "300" },
    headed: { type: "boolean", default: false },
    help: { type: "boolean", short: "h", default: false },
  },
});

const [command, ...urls] = positionals;
if (values.help || !command) {
  console.log(USAGE);
  process.exit(command || values.help ? 0 : 1);
}

if (command === "login") {
  await login();
} else if (command === "add" && urls.length > 0) {
  const maxSources = Number(values["max-sources"]);
  if (!Number.isInteger(maxSources) || maxSources < 1) throw new Error("--max-sources must be a positive integer");
  const notebookId = values.notebook && parseNotebookId(values.notebook);
  const videoIds = urls.map(parseVideoId).filter((id) => id !== undefined);
  const playlists = await Promise.all(urls.filter((url) => !parseVideoId(url)).map(fetchPlaylist));
  if (videoIds.length > 0) playlists.push(await singleVideos(videoIds));

  let ok = true;
  for (const playlist of playlists) {
    ok = (await sync({ playlist, notebookId, maxSources, headed: values.headed })) && ok;
  }
  process.exit(ok ? 0 : 1);
} else {
  console.error(USAGE);
  process.exit(1);
}
