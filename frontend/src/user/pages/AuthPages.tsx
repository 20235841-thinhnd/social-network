import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  UserRound,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { Button, ErrorNotice, Input, LoadingState } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useForgotPassword } from '../hooks/useSocialQueries';
import { useAsyncAction } from '../hooks/useAsyncAction';
import { asApiError } from '../services/api/apiClient';
import { landingPage } from '../../shared/auth/roles';

function AuthShell({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_.95fr]">
      <aside className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col">
        <div className="absolute -right-32 -top-32 size-96 rounded-full bg-violet-600/40 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 size-80 rounded-full bg-fuchsia-500/20 blur-3xl" />
        <Link to="/" className="relative flex items-center gap-2 text-xl font-black">
          <span className="grid size-10 place-items-center rounded-xl bg-violet-500">C</span>circlo
        </Link>
        <div className="relative my-auto max-w-xl">
          <p className="mb-5 text-sm font-bold uppercase tracking-[.2em] text-violet-300">
            Better together
          </p>
          <h2 className="text-5xl font-bold leading-[1.1] tracking-tight">
            The people you care about, all in one circle.
          </h2>
          <p className="mt-6 max-w-lg text-lg leading-8 text-slate-300">
            Share ideas, keep up with friends, and make room for conversations that matter.
          </p>
        </div>
        <p className="relative text-sm text-slate-500">A thoughtfully simple social network.</p>
      </aside>
      <section className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <Link
            to="/"
            className="mb-10 inline-flex items-center gap-2 font-black text-slate-950 lg:hidden"
          >
            <span className="grid size-9 place-items-center rounded-xl bg-violet-600 text-white">
              C
            </span>
            circlo
          </Link>
          <p className="text-sm font-bold uppercase tracking-[.16em] text-violet-600">{eyebrow}</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
          <div className="mt-8">{children}</div>
        </div>
      </section>
    </main>
  );
}

export function LoginPage() {
  const { login, user, isAuthenticated, isBootstrapping, isPending } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  if (isBootstrapping) return <LoadingState />;
  if (isAuthenticated) return <Navigate to={landingPage(user?.role)} replace />;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const account = await login({ email, password });
      navigate(landingPage(account.role), { replace: true });
    } catch (err) {
      setError(asApiError(err).message);
    }
  };
  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in to your circle"
      description="In demo mode, use any email address and non-empty password."
    >
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-semibold text-slate-700">
          Email address
          <div className="relative mt-1.5">
            <Mail className="absolute left-3.5 top-3.5 size-4 text-slate-400" />
            <Input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="pl-10"
              required
            />
          </div>
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Password
          <div className="relative mt-1.5">
            <LockKeyhole className="absolute left-3.5 top-3.5 size-4 text-slate-400" />
            <Input
              type={visible ? 'text' : 'password'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="px-10"
              required
            />
            <button
              type="button"
              onClick={() => setVisible(!visible)}
              className="absolute right-3.5 top-3 text-slate-400"
            >
              {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </label>
        <div className="flex justify-end">
          <Link
            to="/forgot-password"
            className="text-sm font-semibold text-violet-600 hover:text-violet-700"
          >
            Forgot password?
          </Link>
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
            {error}
          </p>
        )}
        <Button type="submit" loading={isPending} className="w-full">
          Sign in <ArrowRight className="size-4" />
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        New to Circlo?{' '}
        <Link to="/register" className="font-bold text-violet-600">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register, user, isAuthenticated, isBootstrapping, isPending } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', username: '', email: '', password: '' });
  const [error, setError] = useState('');
  if (isBootstrapping) return <LoadingState />;
  if (isAuthenticated) return <Navigate to={landingPage(user?.role)} replace />;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await register(form);
      navigate('/');
    } catch (err) {
      setError(asApiError(err).message);
    }
  };
  return (
    <AuthShell
      eyebrow="Join circlo"
      title="Create your account"
      description="Start sharing moments and connecting with your people."
    >
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-semibold text-slate-700">
          Full name
          <Input
            value={form.name}
            onChange={e => setForm({ ...form, name: e.target.value })}
            className="mt-1.5"
            placeholder="Your name"
            required
          />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Username
          <div className="relative mt-1.5">
            <UserRound className="absolute left-3.5 top-3.5 size-4 text-slate-400" />
            <Input
              value={form.username}
              onChange={e => setForm({ ...form, username: e.target.value.replace(/\s/g, '') })}
              className="pl-10"
              placeholder="username"
              required
            />
          </div>
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Email
          <Input
            type="email"
            value={form.email}
            onChange={e => setForm({ ...form, email: e.target.value })}
            className="mt-1.5"
            placeholder="you@example.com"
            required
          />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Password
          <Input
            type="password"
            minLength={6}
            value={form.password}
            onChange={e => setForm({ ...form, password: e.target.value })}
            className="mt-1.5"
            placeholder="At least 6 characters"
            required
          />
        </label>
        <ErrorNotice message={error} />
        <Button type="submit" loading={isPending} className="w-full">
          Create account <ArrowRight className="size-4" />
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        Already a member?{' '}
        <Link to="/login" className="font-bold text-violet-600">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const reset = useForgotPassword();
  const action = useAsyncAction();
  const busy = action.pending || reset.isPending;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const succeeded = await action.run(
      () => reset.mutateAsync(email),
      'Could not send the password reset link. Please try again.'
    );
    if (succeeded) setSent(true);
  };
  return (
    <AuthShell
      eyebrow="Account recovery"
      title={sent ? 'Check your inbox' : 'Reset your password'}
      description={
        sent
          ? `We sent password reset instructions to ${email}.`
          : 'Enter your email and we’ll send you instructions to get back in.'
      }
    >
      {sent ? (
        <div className="text-center">
          <CheckCircle2 className="mx-auto size-14 text-emerald-500" />
          <Button
            variant="secondary"
            className="mt-8 w-full"
            onClick={() => {
              action.clearError();
              setSent(false);
            }}
          >
            Use another email
          </Button>
        </div>
      ) : (
        <form onSubmit={submit}>
          <label className="block text-sm font-semibold text-slate-700">
            Email address
            <Input
              type="email"
              value={email}
              disabled={busy}
              onChange={e => {
                setEmail(e.target.value);
                action.clearError();
              }}
              className="mt-1.5"
              required
            />
          </label>
          <ErrorNotice message={action.error} className="mt-3" />
          <Button type="submit" loading={busy} className="mt-5 w-full">
            Send reset link
          </Button>
        </form>
      )}
      <Link
        to="/login"
        className="mt-6 flex items-center justify-center gap-2 text-sm font-semibold text-slate-500 hover:text-violet-600"
      >
        <ArrowLeft className="size-4" />
        Back to sign in
      </Link>
    </AuthShell>
  );
}
