// ─────────────────────────────────────────────────────────────
//  SECRET BIRTHDAY NOTE: everything to fill in lives here.
//
//  A tiny key hides in the corner of the end screen's "Dive complete" box.
//  Clicking it asks for this password, then shows the note below.
//
//  Heads up: this is a static site, so the password and the note ship to the
//  browser. It keeps the note from being stumbled on, but someone who opens
//  dev tools could find it. Fine for a birthday surprise; don't put anything
//  truly private here.
// ─────────────────────────────────────────────────────────────

export const SECRET = {
  // TODO(Azim): set a password only Nidhi would know. Matching ignores
  // capitals, spaces at the ends, and doubled spaces in between.
  password: "changeme",

  /** Shown above the password box. */
  // TODO(Azim): optional hint, or leave as is.
  lockPrompt: "Enter the password for a secret message",
  hint: "only you would know this one",

  /** The note itself. */
  title: "Happy Birthday Nidhi",
  // TODO(Azim): write the note: 1–2 paragraphs, one string per paragraph.
  paragraphs: [
    "Placeholder: the first paragraph of your birthday note goes here. Say what you love about her, a favorite memory from this year, anything.",
    "Placeholder: a second, shorter paragraph. Something to look forward to together.",
  ],
  // TODO(Azim): sign it.
  signoff: "love, Azim",
};

const clean = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

export function checkPassword(guess: string): boolean {
  return clean(guess) !== "" && clean(guess) === clean(SECRET.password);
}
