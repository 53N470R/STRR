// Everything on the page that you are likely to edit lives here.

// Leave empty to keep email off the site.
export const CONTACT_EMAIL = ''

// Team mailboxes all live on this domain.
export const MAIL_DOMAIN = 'strr.tech'

export const LETITSYNC_URL = 'https://letitsync.strr.tech'

// The team. Paste full profile URLs, e.g. 'https://github.com/username'.
// An empty link is simply not shown. `email` (optional) is just the part before the @ (the site adds @strr.tech itself, so
// email addresses remain public and can be scraped). `photo` (optional) fills the card background;
// put the image in public/team/. `photoPos` (optional) picks the focal point, e.g. '50% 25%'.
export const team = [
  { name: 'Jayesh', role: 'Founder', email: 'jayesh', github: 'https://github.com/53N470R', linkedin: 'https://in.linkedin.com/in/jayesh-seervi', photo: './team/jayesh.webp', photoPos: '49% 50%' },
  { name: 'Manas', role: 'Co-founder', email: 'manas', github: 'https://github.com/manasbillore', linkedin: 'https://in.linkedin.com/in/manas-billore-912b5b384', photo: './team/manas.webp' },
  { name: 'Kushal', role: 'Project Contributor', email: 'kushal@strr.tech', github: 'https://github.com/nanurikushal', linkedin: 'https://www.linkedin.com/in/kushal-nanuri-b07a50452/', photo: './team/kushal-dec-2026.png', photoCrop: '100 480 400 600' },
]

export const letitsync = {
  name: 'LetItSync',
  contributors: ['Jayesh', 'Manas'],
  host: 'letitsync.strr.tech',
  url: LETITSYNC_URL,
  shots: { light: './projects/letitsync-light.webp', dark: './projects/letitsync-dark.webp' },
  blurb: "Play the same song on everyone's phone at the same moment, from one shared queue.",
  facts: [
    ['Rooms with short codes', 'Start a room, share the code, and anyone can join from a browser.'],
    ['One shared queue', 'Everyone in the room can add, reorder and skip. Every device updates at once.'],
    ['Tuning per device', 'A live sync meter and up to 500 ms of manual offset for laggy Bluetooth speakers.'],
    ['Installs like an app', 'Add it to a phone home screen, or install it from Chrome or Edge.'],
  ],
}

export const cioAtlas = {
  name: 'CIO Atlas',
  contributors: ['Jayesh'],
  host: 'cio.strr.tech',
  url: 'https://cio.strr.tech',
  blurb: 'Investment intelligence across institutional capital, strategic sectors and global markets.',
  lenses: [
    { id: 'capital', label: 'Capital', title: 'Institutional capital', description: 'Follow capital across family offices, sovereign wealth, private equity and venture capital.', nodes: ['Family offices', 'Sovereign wealth', 'Private equity', 'Venture capital'] },
    { id: 'sectors', label: 'Sectors', title: 'Strategic sectors', description: 'Explore energy, infrastructure, real estate and the technology shaping global investment.', nodes: ['Energy', 'Infrastructure', 'Real estate', 'AI & technology'] },
    { id: 'markets', label: 'Markets', title: 'Global markets', description: 'Connect macroeconomic developments with commodities, currencies and public markets.', nodes: ['Global macro', 'Commodities', 'Foreign exchange', 'Public markets'] },
  ],
}

export const weekcode = {
  name: 'WeekCode',
  contributors: ['Manas'],
  host: 'weekcode.onrender.com',
  url: 'https://weekcode.onrender.com',
  blurb: 'A focused place for students to solve weekly coding challenges.',
}

export const earthOS = {
  name: 'EarthOS',
  host: 'earthos.strr.tech',
  url: 'https://earthos.strr.tech',
  contributors: ['Kushal'],
  blurb: 'Explore our planet through an interactive globe, local weather, natural events and climate scenarios.',
}
