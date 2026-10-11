/**
 * Copy for the home-page scroll story. Every word and number the story shows
 * lives here; components never hard-code them.
 *
 * ACCURACY RULES — these are the user-approved strings. Do not embellish:
 * no rankings ("#4 in India", "top 4 college"), no extra claims. The figures
 * are shared with the Events page (data/events.js reads `studyJams`), so the
 * two can never disagree.
 */
export const studyJams = {
  title: 'Cloud Study Jams',
  // First sentence of the established Study Jams description (data/events.js).
  lede: 'A full learning cycle, executed start to finish.',

  // Shown ONE AT A TIME in the story. `value` counts up; the final value is
  // always present in the HTML (reduced motion, no JS, search engines).
  stats: [
    { value: 245, suffix: '+', label: 'Participants' },
    { value: 107, suffix: '', label: 'Completed Milestones' },
    { value: 20, suffix: '+', label: 'Cloud Labs & Courses' },
  ],

  achievements: {
    badges: ['TIER 1', '3 YEARS STRONG'],
    milestone: '4TH COLLEGE TO COMPLETE THE JAMS',
  },

  credits:
    'Guided by Faculty Coordinator Prof. Charusheela Pandit and led by GDG Lead Pranav Salunkhe, with Cloud Campaign Mentor Nimish Patil and GDG Facilitator Harsh Dhanawade.',

  // Real photos from the event, flown through the final chapter (4 on desktop, 3 on phones).
  photos: [
    '/events/cloud-campaign/1.webp',
    '/events/cloud-campaign/6.webp',
    '/events/cloud-campaign/9.webp',
    '/events/cloud-campaign/7.webp',
  ],
};

/**
 * Scroll order on the home page: TIER 1 / 3 YEARS STRONG (achievements.badges)
 * → cloud.title → studyJams.title + lede → the three stats, one per beat →
 * achievements.milestone → community.
 */
/**
 * Plain-language context for each beat, so a first-time visitor understands
 * what they are looking at. Every sentence restates something already
 * published in data/events.js or backend/content/faq.json — add nothing that
 * is not there (no rankings, no new figures, no new claims).
 *
 * `photo` = [event slug, 1-based photo number]; the picture and its alt text
 * come from data/events.js, so they cannot drift from the Events page.
 */
export const storyCopy = {
  tier1: {
    eyebrow: 'Who we are',
    body: 'GDG On Campus Vishwaniketan is the student-led Google Developer Groups chapter at ViMEET: a community where students learn, build and grow together.',
    topics: ['Workshops', 'Hackathons', 'Study Jams', 'Speaker sessions'],
  },
  cloud: {
    body: 'Our Study Jams run on Google Cloud. Students learn through hands-on labs and courses, and earn official goodies along the way.',
  },
  jams: {
    eyebrow: 'The campaign',
    body: 'In a Study Jam, students work through Google Cloud courses and labs together. Our core team guided them throughout, helping with labs and courses and resolving doubts to keep everyone on track.',
    photo: ['cloud-study-jams', 10],
    next: { prompt: 'Want to join the next one?', label: 'See upcoming events', to: '/events' },
  },
  metrics: {
    title: 'The Study Jams, in numbers',
    // Same order as studyJams.stats.
    notes: [
      'Students took part in the Google Cloud Study Jams campaign.',
      'Of the 245+ participants, 107 completed the campaign.',
      'Participants worked through them, plus an Arcade Game, to earn official goodies.',
    ],
  },
  achieve: {
    body: 'Participants who completed the programme earned official goodies: a laptop bag, a Google Developer Groups T-shirt, a bottle and stickers.',
    photo: ['cloud-study-jams', 11],
  },
};

export const story = {
  cloud: { overline: 'Powered by', title: 'Google Cloud' },
  community: {
    overline: 'From the Cloud Study Jams',
    cta: { label: 'See all events', to: '/events' },
  },
};

export default { studyJams, story, storyCopy };
