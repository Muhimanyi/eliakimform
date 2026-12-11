import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useSEO } from '@/lib/seo';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth-context';
import { Loader2, CheckCircle, AlertCircle, Eye, EyeOff } from 'lucide-react';

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { session, loading: authLoading } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const redirect = searchParams.get('redirect') || '/compte';

  useSEO({
    title: mode === 'login' ? 'Connexion' : 'Créer un compte',
    description: 'Connectez-vous à votre compte FormaHub ou créez un nouveau compte.',
    noIndex: true,
  });

  useEffect(() => {
    if (authLoading) return;
    if (session) navigate(redirect);
  }, [session, navigate, redirect, authLoading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      if (mode === 'signup') {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName } },
        });
        if (signUpError) throw signUpError;
        navigate(redirect);
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
        navigate(redirect);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container-narrow py-16">
      <div className="max-w-md mx-auto">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">
            {mode === 'login' ? 'Connexion' : 'Créer un compte'}
          </h1>
          <p className="text-neutral-500">
            {mode === 'login'
              ? 'Accédez à vos formations et à votre compte.'
              : 'Rejoignez FormaHub et accédez aux meilleures formations francophones.'}
          </p>
        </div>

        <div className="flex gap-2 p-1 bg-neutral-100 rounded-lg mb-6">
          <button
            onClick={() => setMode('login')}
            className={`flex-1 py-2.5 rounded-md text-sm font-medium transition-all ${
              mode === 'login' ? 'bg-neutral-200 text-white shadow-sm' : 'text-neutral-500'
            }`}
          >
            Connexion
          </button>
          <button
            onClick={() => setMode('signup')}
            className={`flex-1 py-2.5 rounded-md text-sm font-medium transition-all ${
              mode === 'signup' ? 'bg-neutral-200 text-white shadow-sm' : 'text-neutral-500'
            }`}
          >
            Inscription
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-error-50 text-error-700 text-sm mb-4 animate-fade-in">
            <AlertCircle className="w-4 h-4 flex-shrink-0" /> {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label className="label">Nom complet</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="input"
                placeholder="Votre nom"
              />
            </div>
          )}
          <div>
            <label className="label">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="input"
              placeholder="vous@exemple.com"
            />
          </div>
          <div>
            <label className="label">Mot de passe</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="input pr-11"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 transition-colors"
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>
          <button type="submit" disabled={submitting} className="w-full btn-primary btn-lg">
            {submitting ? (
              <><Loader2 className="w-5 h-5 animate-spin" /> Veuillez patienter...</>
            ) : mode === 'login' ? (
              'Se connecter'
            ) : (
              'Créer mon compte'
            )}
          </button>
        </form>

        <p className="text-xs text-neutral-400 text-center mt-6">
          En créant un compte, vous acceptez nos{' '}
          <Link to="/cgv" className="underline hover:text-neutral-600">CGV</Link> et notre{' '}
          <Link to="/confidentialite" className="underline hover:text-neutral-600">politique de confidentialité</Link>.
        </p>
      </div>
    </div>
  );
}
