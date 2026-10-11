import { useCallback, useEffect, useState } from 'react';
import Section from '../../components/layout/Section';
import Avatar from '../../components/ui/Avatar';
import Button from '../../components/ui/Button';
import SectionHeader from '../../components/ui/SectionHeader';
import useLiveRefetch from '../../hooks/useLiveRefetch';
import { sameData } from '../../lib/liveContent';
import { splitTenure } from '../../lib/teams';
import { site } from '../../data/site';
import { getPublicTeams } from '../../services/adminTeams';

// Changes an admin can make that this section shows (see lib/liveContent.js).
const LIVE_TOPICS = ['team'];

const TeamPreview = () => {
  const [leads, setLeads] = useState([]);
  const [isCurrent, setIsCurrent] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Loads the members flagged for the home page. Called on mount, and again
  // (silently) whenever an admin saves a change in another tab or this tab is
  // brought back to the front. Current-tenure people win as soon as any are
  // flagged; until then the previous tenure is shown, labelled as such.
  const loadLeads = useCallback(({ silent = false } = {}) => {
    return getPublicTeams()
      .then((data) => {
        const { current, previous } = splitTenure(data, site.chapterYear);
        const flagged = (groups) => groups.flatMap((group) => group.members).filter((m) => m.showOnHomepage);
        const currentLeads = flagged(current);
        const homepageMembers = currentLeads.length > 0 ? currentLeads : flagged(previous);
        setIsCurrent(currentLeads.length > 0);
        setLeads((prev) => (sameData(prev, homepageMembers) ? prev : homepageMembers));
      })
      .catch((err) => {
        if (!silent) console.error('Failed to load team preview:', err);
      })
      .finally(() => setIsLoading(false));
  }, []);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  useLiveRefetch(useCallback(() => loadLeads({ silent: true }), [loadLeads]), LIVE_TOPICS);

  return (
    <Section id="team-preview" labelledBy="team-title">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <SectionHeader
          id="team-title"
          overline={`Team · ${isCurrent ? site.chapterYear : site.previousChapterYear}`}
          title="The people behind it"
          lede={isCurrent ? 'The students leading the chapter this year.' : `The students who led the chapter in ${site.previousChapterYear}.`}
        />
        <div data-reveal>
          <Button to="/team" variant="secondary" icon="arrow-right">
            Meet the team
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="mt-12 py-12 text-center text-ink-2 text-sm border border-dashed border-line-strong rounded-card bg-surface lg:mt-14">
          <span className="inline-block size-5 rounded-full border-2 border-line-strong border-t-primary animate-spin mb-2" />
          <p>Loading team preview...</p>
        </div>
      ) : leads.length === 0 ? (
        <div className="mt-12 py-12 text-center text-ink-2 text-sm border border-dashed border-line-strong rounded-card bg-surface lg:mt-14">
          <p>No members have been marked to show on the homepage yet.</p>
        </div>
      ) : (
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:mt-14 lg:grid-cols-3">
          {leads.map((person) => (
            <li key={person._id || person.name} data-reveal className="flex items-center gap-4 rounded-card border border-line bg-surface p-5">
              {person.image ? (
                <img src={person.image} alt={person.name} className="size-14 rounded-full object-cover bg-surface-2" />
              ) : (
                <Avatar name={person.name} size="size-14" className="text-lg" />
              )}
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold text-ink">{person.name}</p>
                <p className="text-sm text-ink-2">{person.role}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
};

export default TeamPreview;
