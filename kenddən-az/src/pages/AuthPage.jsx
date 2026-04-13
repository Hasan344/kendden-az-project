import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContextAPI';
import { Eye, EyeOff } from 'lucide-react';

export default function AuthPage() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
    password: '',
  });
  const [showPw, setShowPw]   = useState(false);
  const [error,  setError]    = useState('');
  const [loading, setLoading] = useState(false);

  const { login, register, currentUser } = useApp();
  const navigate = useNavigate();

  if (currentUser) { navigate('/'); return null; }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // ── Client-side validation ──────────────────────────────────
    if (mode === 'register') {
      if (!form.fullName.trim()) {
        setError('Ad Soyad tələb olunur');
        return;
      }
      if (!form.email.trim() && !form.phoneNumber.trim()) {
        setError('E-mail və ya telefon nömrəsi tələb olunur');
        return;
      }
      if (form.password.length < 6) {
        setError('Şifrə ən az 6 simvol olmalıdır');
        return;
      }
    } else {
      if (!form.email.trim()) {
        setError('E-mail tələb olunur');
        return;
      }
      if (!form.password) {
        setError('Şifrə tələb olunur');
        return;
      }
    }

    setLoading(true);
    try {
      let res;
      if (mode === 'login') {
        // login(email, password) — AppContextAPI signature
        res = await login(form.email.trim(), form.password);
      } else {
        // register(formData) — AppContextAPI signature
        // API expects "password" field (auth.js route hashes it server-side)
        res = await register({
          fullName:    form.fullName.trim(),
          email:       form.email.trim() || undefined,
          phoneNumber: form.phoneNumber.trim() || undefined,
          password:    form.password,
        });
      }

      if (res?.ok) {
        navigate('/');
      } else {
        setError(res?.error || 'Xəta baş verdi. Yenidən cəhd edin.');
      }
    } catch (err) {
      setError(err?.message || 'Şəbəkə xətası. Yenidən cəhd edin.');
    } finally {
      setLoading(false);
    }
  };

  const switchMode = () => {
    setMode((m) => (m === 'login' ? 'register' : 'login'));
    setError('');
    setForm({ fullName: '', email: '', phoneNumber: '', password: '' });
  };

  return (
    <div className="min-h-screen bg-cream flex">
      {/* ── Left decorative panel ─────────────────────────────── */}
      <div className="hidden lg:flex w-96 bg-forest-800 flex-col justify-between p-10">
        <div>
          <h1 className="font-display text-3xl text-cream font-bold leading-tight">
            Kənddən<br />
            <span className="text-forest-300">.az</span>
          </h1>
          <p className="text-forest-200 text-sm mt-4 leading-relaxed">
            Azərbaycanın ən böyük kənd təsərrüfatı bazar yeri.
            Fermerdən birbaşa masanıza.
          </p>
        </div>

        <div className="space-y-4">
          {['🍎 Quba alması', '🍯 Şamaxı balı', '🥛 Kənd pendiri', '🥚 Ev yumurtası'].map((item) => (
            <div key={item} className="flex items-center gap-3 text-forest-200 text-sm">
              <div className="w-1.5 h-1.5 rounded-full bg-forest-400" />
              {item}
            </div>
          ))}
        </div>

        <p className="text-forest-400 text-xs">© 2026 Kənddən.az</p>
      </div>

      {/* ── Right form ────────────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-sm animate-slide-up">
          {/* Header */}
          <div className="mb-8">
            <h2 className="font-display text-2xl font-bold text-bark">
              {mode === 'login' ? 'Xoş gəlmisiniz' : 'Hesab yaradın'}
            </h2>
            <p className="text-earth-500 text-sm mt-1">
              {mode === 'login' ? 'Hesabınıza daxil olun' : 'Pulsuz qeydiyyatdan keçin'}
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-earth-600 mb-1.5">
                  Ad Soyad <span className="text-red-400">*</span>
                </label>
                <input
                  className="input-field"
                  placeholder="Əli Həsənov"
                  value={form.fullName}
                  onChange={set('fullName')}
                  autoComplete="name"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-earth-600 mb-1.5">
                E-mail <span className="text-red-400">*</span>
              </label>
              <input
                className="input-field"
                type="email"
                placeholder="email@example.com"
                value={form.email}
                onChange={set('email')}
                autoComplete={mode === 'login' ? 'username' : 'email'}
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-earth-600 mb-1.5">
                  Telefon
                </label>
                <input
                  className="input-field"
                  placeholder="+994 50 123 45 67"
                  value={form.phoneNumber}
                  onChange={set('phoneNumber')}
                  autoComplete="tel"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-earth-600 mb-1.5">
                Şifrə <span className="text-red-400">*</span>
              </label>
              <div className="relative">
                <input
                  className="input-field pr-10"
                  type={showPw ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={form.password}
                  onChange={set('password')}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  minLength={mode === 'register' ? 6 : undefined}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-earth-400 hover:text-earth-600 transition-colors"
                  tabIndex={-1}
                >
                  {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              {mode === 'register' && (
                <p className="text-[11px] text-earth-400 mt-1">Ən az 6 simvol</p>
              )}
            </div>

            {/* Error message */}
            {error && (
              <div className="flex items-start gap-2 text-red-700 text-xs bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
                <span className="flex-shrink-0 mt-0.5">⚠️</span>
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-3 text-base"
            >
              {loading && (
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
              )}
              {loading
                ? mode === 'login' ? 'Giriş edilir...' : 'Qeydiyyat olunur...'
                : mode === 'login' ? 'Daxil ol' : 'Qeydiyyat'}
            </button>
          </form>

          {/* Switch mode */}
          <p className="text-center text-sm text-earth-500 mt-6">
            {mode === 'login' ? 'Hesabınız yoxdur?' : 'Hesabınız var?'}{' '}
            <button
              onClick={switchMode}
              className="text-forest-600 font-medium hover:underline focus:outline-none"
            >
              {mode === 'login' ? 'Qeydiyyat' : 'Daxil ol'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}