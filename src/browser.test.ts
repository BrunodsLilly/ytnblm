import { expect, test } from "bun:test";
import { isSignedInNotebookLM } from "./browser";

test.each([
  ["https://notebook.google.com/", true],
  ["https://notebook.google.com/notebook/0a1b2c3d-0000-0000-0000-000000000000", true],
  ["https://notebook.google.com/trynow", false],
  ["https://accounts.google.com/v3/signin", false],
  ["about:blank", false],
])("%s signed in: %p", (url, signedIn) => {
  expect(isSignedInNotebookLM(new URL(url))).toBe(signedIn);
});
