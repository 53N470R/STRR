// Everything on the page that you are likely to edit lives here.

// Leave empty to keep email off the site.
export const CONTACT_EMAIL = ''

export const LAST_UPDATED = '2026-09-25'

export const LETITSYNC_URL = 'https://letitsync.strr.tech'

// The team. Paste full profile URLs, e.g. 'https://github.com/username'.
// An empty link is simply not shown. `photo` (optional) fills the card background;
// put the image in public/team/. `photoPos` (optional) picks the focal point, e.g. '50% 25%'.
export const team = [
  { name: 'Jayesh', role: 'Founder', github: 'https://github.com/53N470R', linkedin: 'https://in.linkedin.com/in/jayesh-seervi', photo: './team/jayesh.jpg', photoPos: '49% 50%' },
  { name: 'Manas', role: 'Co-founder', github: 'https://github.com/manasbillore', linkedin: 'https://in.linkedin.com/in/manas-billore-912b5b384', photo: './team/manas.webp' },
  { name: 'Kushal', role: '“Mbappe Special”', github: '', linkedin: '', photo: './team/kushal.jpg', photoPos: '52% 24%' },
]

export const letitsync = {
  name: 'LetItSync',
  host: 'letitsync.strr.tech',
  url: LETITSYNC_URL,
  logo: './projects/letitsync.svg',
  shots: { light: './projects/letitsync-light.jpg', dark: './projects/letitsync-dark.jpg' },
  blurb: "Play the same song on everyone's phone at the same moment, from one shared queue.",
  facts: [
    ['Rooms with short codes', 'Start a room, share the code, and anyone can join from a browser.'],
    ['One shared queue', 'Everyone in the room can add, reorder and skip. Every device updates at once.'],
    ['Tuning per device', 'A live sync meter and up to 500 ms of manual offset for laggy Bluetooth speakers.'],
    ['Installs like an app', 'Add it to a phone home screen, or install it from Chrome or Edge.'],
  ],
}

export const steps = [
  {
    kicker: 'Problem',
    title: 'Start with a real problem',
    text: 'Something one of us, or someone we know, runs into often enough to be annoyed by it.',
  },
  {
    kicker: 'Prototype',
    title: 'Build the smallest version',
    text: 'One screen that does the job. It runs on a laptop until it works for the person who asked for it.',
  },
  {
    kicker: 'Launch',
    title: 'Give it its own address',
    text: 'It goes live at name.strr.tech with its own code and data, so it can break without touching anything else.',
  },
  {
    kicker: 'Keep',
    title: 'Keep what gets used',
    text: 'Projects people come back to get more of our time. The rest stay up as experiments, clearly marked.',
  },
]
