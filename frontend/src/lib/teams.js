import { recruitmentTeams } from '../data/recruitment';

/** Line icon (components/ui/Icon) for each recruitment team's `iconKey`. */
export const TEAM_ICON = {
  technical: 'code',
  graphics: 'palette',
  content: 'video',
  pr: 'megaphone',
  events: 'calendar',
};

const OFFICIAL_TEAM_NAMES = new Set(recruitmentTeams.map((t) => t.name.toLowerCase()));

/**
 * Tenures. A team group (the API groups members by `teamName`) belongs to the
 * current tenure when it is one of the official recruitment teams ("Technical Team",
 * "Event Management Team", …) or its name carries the chapter year ("CORE TEAM 2026-27").
 * Every other group — "CORE TEAM 2025-26", the old "Web-Dev Team" — is previous tenure.
 */
export const isCurrentTenure = (heading, chapterYear) => {
  const name = String(heading ?? '').trim();
  return name.endsWith(chapterYear) || OFFICIAL_TEAM_NAMES.has(name.toLowerCase());
};

export const splitTenure = (groups, chapterYear) => ({
  current: groups.filter((g) => isCurrentTenure(g.heading, chapterYear)),
  previous: groups.filter((g) => !isCurrentTenure(g.heading, chapterYear)),
});

/** "CORE TEAM 2026-27" → "Core team"; "Technical Team 2026-27" → "Technical Team". */
export const groupLabel = (heading) =>
  String(heading ?? '').replace(/\s*20\d\d-\d\d$/, '').replace(/^CORE TEAM$/, 'Core team');

/** Brand tint + accessible text colour per tone name (decorative surfaces). */
export const TONE = {
  blue: { tint: 'bg-primary-tint', text: 'text-primary-strong', bar: 'bg-google-blue' },
  red: { tint: 'bg-danger-tint', text: 'text-danger', bar: 'bg-google-red' },
  yellow: { tint: 'bg-warning-tint', text: 'text-ink', bar: 'bg-google-yellow' },
  green: { tint: 'bg-success-tint', text: 'text-success', bar: 'bg-google-green' },
};
