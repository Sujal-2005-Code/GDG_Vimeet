import { useLocation } from 'react-router-dom';
import Container from './layout/Container';
import Button from './ui/Button';

// Where the prompt would only be in the way: the feedback page itself, and the
// recruitment form (which has its own call to action).
const HIDDEN_ON = ['/feedback', '/join', '/recruitment'];

/**
 * A slim invitation above the footer of every public page, so nobody has to
 * go looking for the feedback form. Rendered once, by RootLayout.
 */
const FeedbackStrip = () => {
  const { pathname } = useLocation();
  if (HIDDEN_ON.some((path) => pathname === path || pathname.startsWith(`${path}/`))) return null;

  return (
    <aside aria-label="Feedback" className="border-t border-line bg-surface-2">
      <Container className="flex flex-col items-start gap-4 py-8 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-lg font-semibold text-ink">Got an idea, a problem or a question?</p>
          <p className="mt-1 max-w-[60ch] text-ink-2">Tell the team what you think. We read everything, and you can see replies on the Feedback page.</p>
        </div>
        <Button to="/feedback" variant="secondary" icon="arrow-right" className="shrink-0">
          Give feedback
        </Button>
      </Container>
    </aside>
  );
};

export default FeedbackStrip;
