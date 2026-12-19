// ─────────────────────────────────────────────────────────────
//  SECRET BIRTHDAY NOTE: everything to fill in lives here.
//
//  The big yellow sun is the key (clickable once a dive is finished).
//  Clicking it opens a phone-style keypad; the right code shows the note below.
//
//  Heads up: this is a static site, so the code and the note ship to the
//  browser. It keeps the note from being stumbled on, but someone who opens
//  dev tools could find it. Fine for a birthday surprise; don't put anything
//  truly private here.
// ─────────────────────────────────────────────────────────────

export const SECRET = {
  /** The keypad code (digits only). */
  code: "1011",

  /** Shown above the keypad. */
  lockPrompt: "Enter the code for a secret message",
  hint: "only you would know this one",

  /** The note itself. */
  title: "Happy Birthday Nidhi",
  // TODO(Azim): write the love letter: one string per paragraph.
  paragraphs: [
    "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
    "Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.",
  ],
  // TODO(Azim): sign it.
  signoff: "love, Azim",
};

export function checkCode(entered: string): boolean {
  return entered === SECRET.code;
}
