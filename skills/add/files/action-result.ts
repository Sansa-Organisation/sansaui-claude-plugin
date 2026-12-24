"use client";

/**
 * What a callback that sends something returns: nothing when it worked, or a sentence that says what went wrong and what
 * to do ("That code has expired. Send a new code."). It may be a promise; a thrown error shows its message.
 */
export type ActionResult = void | string | Promise<void | string>;

/** Runs a callback and turns its answer into an error sentence, or null when it worked. */
export async function settle(run: () => ActionResult, fallback: string): Promise<string | null> {
  try {
    const out = await run();
    return typeof out === "string" && out ? out : null;
  } catch (e) {
    return e instanceof Error && e.message ? e.message : fallback;
  }
}
