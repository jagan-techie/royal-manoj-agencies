import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="carbon-backdrop flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <span className="font-mono text-sm font-bold tracking-widest text-[#F49B5A]">404</span>
      <h1 className="mt-2 font-display text-6xl font-extrabold uppercase text-white">
        Page Not Found
      </h1>
      <p className="mt-2 max-w-md text-sm text-[#96A5BD]">
        The spare-parts page you requested does not exist or may have been moved.
      </p>
      <Link to="/" className="btn-primary mt-6">
        <ArrowLeft className="h-4 w-4" />
        Return to Showroom
      </Link>
    </div>
  );
}
