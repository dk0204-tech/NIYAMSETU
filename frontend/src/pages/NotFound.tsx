import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button, Panel } from '@/components/shared/ui';

export function NotFound() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <Panel className="max-w-md p-8 text-center">
        <div className="mx-auto mb-4 grid h-11 w-11 place-items-center rounded-xl border border-line bg-ink/[0.03] text-ink2">
          <Compass size={20} />
        </div>
        <h1 className="display text-[28px] leading-tight text-ink">This route does not exist</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink2">
          The page you tried to open is not part of this case workspace. Return to the command center to continue.
        </p>
        <Link to="/app/dashboard" className="mt-5 inline-block">
          <Button variant="primary">Go to Overview</Button>
        </Link>
      </Panel>
    </div>
  );
}
