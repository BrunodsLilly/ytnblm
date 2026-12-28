import { openContext, NOTEBOOKLM_URL, isSignedInNotebookLM } from "./browser";

const LOGIN_TIMEOUT_MS = 10 * 60_000;

/** Opens a visible Chrome window; resolves once NotebookLM loads signed-in. */
export async function login(): Promise<void> {
  const ctx = await openContext(false);
  try {
    const page = ctx.pages()[0] ?? (await ctx.newPage());
    await page.goto(NOTEBOOKLM_URL);
    console.log("Sign in to Google in the opened window. Waiting up to 10 minutes...");
    // Any tab counts, since sign-in may open one. Three checks in a row rule out the moment
    // before NotebookLM redirects a signed-out visitor to its public page.
    const deadline = Date.now() + LOGIN_TIMEOUT_MS;
    for (let seen = 0; seen < 3; ) {
      if (ctx.pages().length === 0) throw new Error("The window was closed before sign-in finished.");
      if (Date.now() > deadline) throw new Error("Not signed in after 10 minutes. Run `ytnblm login` again.");
      seen = ctx.pages().some((p) => isSignedInNotebookLM(new URL(p.url()))) ? seen + 1 : 0;
      await Bun.sleep(1000);
    }
    console.log("Signed in. Session saved.");
  } finally {
    await ctx.close();
  }
}
