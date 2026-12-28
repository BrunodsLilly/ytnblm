import { afterEach, expect, spyOn, test } from "bun:test";
import { parseVideoId, singleVideos } from "./playlist";

const ID = "Vsle8PaCW4k";
const fetchSpy = spyOn(globalThis, "fetch");
afterEach(() => fetchSpy.mockReset());

test.each([
  `https://youtu.be/${ID}?is=dF_etTGgM-ED0lq2`,
  `https://www.youtube.com/watch?v=${ID}`,
  `https://m.youtube.com/watch?app=desktop&v=${ID}&t=30s`,
  `https://www.youtube.com/watch?v=${ID}&list=PL123`,
  `https://www.youtube.com/shorts/${ID}`,
  `https://www.youtube.com/live/${ID}?feature=share`,
])("reads the video id from %s", (link) => {
  expect(parseVideoId(link)).toBe(ID);
});

test.each([
  "https://www.youtube.com/playlist?list=PLZcqug8dZUQSmf-4KdsXG2GOFHc_Zifha",
  "https://www.youtube.com/@letsgetrusty",
  "https://youtu.be/short",
  `https://example.com/watch?v=${ID}`,
  "not a link",
])("finds no video id in %s", (link) => {
  expect(parseVideoId(link)).toBeUndefined();
});

test("single videos are deduplicated and share one fixed key", async () => {
  fetchSpy.mockImplementation((async () => Response.json({ title: "A title" })) as unknown as typeof fetch);
  const playlist = await singleVideos([ID, "XULZm2EYSKg", ID]);
  expect(playlist.id).toBe("single-videos");
  expect(playlist.videos.map((v) => v.id)).toEqual([ID, "XULZm2EYSKg"]);
  expect(playlist.videos[0]).toEqual({ id: ID, title: "A title", url: `https://www.youtube.com/watch?v=${ID}` });
});

test("a failed title lookup falls back to the id", async () => {
  fetchSpy.mockRejectedValue(new Error("offline"));
  expect((await singleVideos([ID])).videos[0]!.title).toBe(ID);
});
