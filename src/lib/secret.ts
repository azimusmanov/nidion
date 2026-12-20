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

  /** The love letter, word for word as Azim wrote it. */
  greeting: "Dear Nidhi,",
  title: "Happy 20th Birthday! 🎂🎉",
  /** Paragraphs before the list. */
  paragraphs: [
    "I’m not too good at writing letters, but I’ll try my best. I figured that putting some of my messy thoughts here would be worth more than whatever Blob could cook up, even if it's not as good hehe.",
    "Thank you for all the joy and energy that you bring into everybody’s life. You light up everyone's day, and put countless smiles on the people who are lucky enough to be in your presence. The silly jokes you say, the swaggy pictures you take, and the general aura that you bring to a hangout is something truly one in a million, and we’re all so lucky to have you in our lives"
  ],
  /** One line each. */
  loves: [
    "I love the way you talk",
    "I love all the unique talents and interests that you have",
    "I love the way you show up for and support all your friends",
    "I love how passionate you are and how open you are to learning new things",
    "I love the way you bring me out of my comfort zone and help me meet new people and become more social",
    "I love going to concerts with you and caressing you in my arms, even if all our friends see",
    "I love laying in bed next to you, even when you turn away from me to sleep",
    "I love your music taste, and I love it when we sing together",
    "I love your voice, choir and speech really turned you into a great speaker/singer",
    "I love the way you dance, you’re genuinely so talented",
    "I love the feeling of holding your hand",
    "I love it when you say “Hi tired, I’m Nidhi!” ",
    "I love how passionate you are about gift-giving (and receiving!)",
    "I love how open you are to new ideas or trying something new",
    "I love it when you match clothes with your mom (even though she hates me), it’s so cute and wholesome",
    "I love your fashion sense",
    "I love how energetic and fun you are at concerts",
    "I love how hardworking and ambitious you are",
    "I love watching you watch squishy videos, it’s kinda goofy but it’s adorable (lock in this quarter tho twin)",
    "I love it when you meow for me and put on cat ears",
    "I love your taste in shows and movies (Hunter Hunter yayaya)",
    "I love how you listen to me and validate my concerns and change something if I don’t like it",
    "I love watching you make goofy tiktoks and feature me sometimes",
    "I love the slang you use and the way you talk",
    "I love how supportive you are of my music, I was really scared of showing you for a while",
    "I love the way you laugh, especially when you start like coughing or snorting and going crazy, it makes me happy to see that you’re having fun and enjoying yourself",
    "I love the games that you play and make",
    "I love the way your body looks",
    "I love the food you cook",
    "I love how you text, and how you give pretty much everything a response.",
    "I love the way you tease me",
    "I love how you always make me feel included (except that time u dragged me and Reid to Harika’s for the first time, I felt like a bot lol but it happens)",
    "I love your tiger tattoo, honestly perfect tattoo fr",
    "I love making fun of people and talking shit together",
    "I love how you see me and appreciate me for who I am",
    "I love the dynamic you have with your friends",
    "I love how you always make an effort to call and stay in touch during breaks",
    "I love how you start blushing and acting all cutesy after I do sum cute shi",
    "I love how social and outgoing you are, life of the party fr",
    "I love how much care and attention you show me",
    "I love how you make an effort to go to the gym and run consistently (even though you’re always late to Tomas lollll)",
    "I love how excited you get when you see a cute animal (and how you shit-talk small ugly dogs hehe)",
    "I love how artistic and creative you are",
    "I love how excited you get about your running shoes, they’re really pretty",
    "I love the aesthetic of your social media pages",
    "I love how spontaneous you are sometimes, there are so many adventures we’ve gone on, and places you’ve taken me to that I probably would’ve never seen otherwise",
    "I love eating food with you",
    "I love how much effort you put into my halloween makeup",
    "I love the way you use blob to make our lives easier",
    "I love it when you stick your tongue out and go “mm?”",
    "I love all the gifts you get me",
    "I love how much time and care you put into my birthday gifts",
    "I love how sad and concerned you get when you see I’m sad about something",
    "I love how open and accepting you are of most people",
    "I love the picture that you drew for me (still waiting on the note!)",
    "I love it when you send me sexy shi on snapchat (on ur goofy ass ipad lolll jk its tough)",
    "I love when we talk about the future, and plan our lives together",
    "I love how you always bring different people together and introduce them and expand your circle",
    "I love the way you smile, especially the cute one when you shrink your lips and scrunch your eyes and look at me like I’m a little puppy",
    "I love when you blow up my phone and send cute chatbbt messages",
    "I love when we stare into each others eyes, it feels like our souls are connected"
  ],
  /** Paragraphs after the list. */
  closing: [
    "And I love gooning with you 😛",
    "I love love loveeee you, it's us forever. No matter what we go through, I’m sure we can figure it out. I’m your biggest fan, I’ll always support you, and comfort you and help you with whatever you need. May your 20s be filled with love, joy, and hella med school and clinical experience and traveling and everything else thats good and pure yayayayaya"
  ],
  signoff: "- Azim",
};

export function checkCode(entered: string): boolean {
  return entered === SECRET.code;
}
