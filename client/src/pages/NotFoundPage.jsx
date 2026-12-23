import { Link } from 'react-router-dom';
import { Compass, ArrowLeft } from 'lucide-react';
import Button from '../components/ui/Button';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
        <Compass className="h-8 w-8" />
      </span>
      <p className="mt-5 text-sm font-bold uppercase tracking-widest text-indigo-600">404</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
        Page not found
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        The page you&apos;re looking for doesn&apos;t exist or may have been moved.
      </p>
      <div className="mt-6 flex gap-3">
        <Link to="/">
          <Button icon={ArrowLeft}>Go Home</Button>
        </Link>
        <Link to="/events">
          <Button variant="outline">Browse Events</Button>
        </Link>
      </div>
    </div>
  );
}
