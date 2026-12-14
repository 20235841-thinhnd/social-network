import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '../components/ui';

export function NotFoundPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-6 text-center">
      <div>
        <span className="text-sm font-bold uppercase tracking-[.2em] text-violet-600">
          404 error
        </span>
        <h1 className="mt-3 text-5xl font-black tracking-tight text-slate-950">
          This page left the circle.
        </h1>
        <p className="mx-auto mt-4 max-w-md text-slate-500">
          The page you’re looking for doesn’t exist or may have moved.
        </p>
        <Link to="/">
          <Button className="mt-8">
            <ArrowLeft className="size-4" />
            Back home
          </Button>
        </Link>
      </div>
    </main>
  );
}
