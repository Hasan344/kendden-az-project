import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContextAPI';
import { Eye, EyeOff } from 'lucide-react';

export default function AuthPage() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ fullName: '', email: '', phoneNumber: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login, register, currentUser } = useApp();
  const navigate = useNavigate();

  if (currentUser) { navigate('/'); return null; }

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    await new Promise(r => setTimeout(r, 400));

    let res;
    if (mode === 'login') {
      res = login(form.email, form.password);
    } else {
      if (!form.fullName) { setError('Ad Soyad tələb olunur'); setLoading(false); return; }
      res = register({ fullName: form.fullName, email: form.email, phoneNumber: form.phoneNumber, passwordHash: form.password });
    }

    setLoading(false);
    if (res.ok) navigate('/');
    else setError(res.error);
  };

  // Quick demo logins
  const demoLogin = (email) => {
    const res = login(email, 'any');
    if (res.ok) navigate('/');
  };

  return (
    <div className="min-h-screen bg-cream flex">
      {/* Left decorative panel */}
      <div className="hidden lg:flex w-96 bg-forest-800 flex-col justify-between p-10">
        <div>
          <h1 className="font-display text-3xl text-cream font-bold leading-tight">
            Kənddən<br /><span className="text-forest-300">.az</span>
          </h1>
          <p className="text-forest-200 text-sm mt-4 leading-relaxed">
            Azərbaycanın ən böyük kənd təsərrüfatı bazar yeri. Fermerdən birbaşa masanıza.
          </p>
        </div>
        <div className="space-y-4">
          {['🍎 Quba alması', '🍯 Şamaxı balı', '🥛 Kənd pendiri', '🥚 Ev yumurtası'].map(item => (
            <div key={item} className="flex items-center gap-3 text-forest-200 text-sm">
              <div className="w-1.5 h-1.5 rounded-full bg-forest-400" />
              {item}
            </div>
          ))}
        </div>
        <p className="text-forest-400 text-xs">© 2026 Kənddən.az</p>
      </div>

      {/* Right form */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-sm animate-slide-up">
          <div className="mb-8">
            <h2 className="font-display text-2xl font-bold text-bark">
              {mode === 'login' ? 'Xoş gəlmisiniz' : 'Hesab yaradın'}
            </h2>
            <p className="text-earth-500 text-sm mt-1">
              {mode === 'login' ? 'Hesabınıza daxil olun' : 'Pulsuz qeydiyyatdan keçin'}
            </p>
          </div>

          {/* Demo buttons */}
          <div className="mb-6 p-3 bg-amber-50 border border-amber-200 rounded-xl">
            <p className="text-xs text-amber-700 font-medium mb-2">Demo giriş:</p>
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Alıcı', email: 'ali@example.com' },
                { label: 'Satıcı', email: 'nigar@example.com' },
                { label: 'Admin', email: 'admin@kenddən.az' },
              ].map(d => (
                <button key={d.email} onClick={() => demoLogin(d.email)}
                  className="px-3 py-1 bg-amber-100 text-amber-800 rounded-lg text-xs font-medium hover:bg-amber-200 transition-colors">
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-earth-600 mb-1">Ad Soyad</label>
                <input className="input-field" placeholder="Əli Həsənov" value={form.fullName} onChange={set('fullName')} />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-earth-600 mb-1">E-mail</label>
              <input className="input-field" type="email" placeholder="email@example.com" value={form.email} onChange={set('email')} required />
            </div>
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-earth-600 mb-1">Telefon</label>
                <input className="input-field" placeholder="+994 50 123 45 67" value={form.phoneNumber} onChange={set('phoneNumber')} />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-earth-600 mb-1">Şifrə</label>
              <div className="relative">
                <input className="input-field pr-10" type={showPw ? 'text' : 'password'}
                  placeholder="••••••••" value={form.password} onChange={set('password')} required />
                <button type="button" onClick={() => setShowPw(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-earth-400 hover:text-earth-600">
                  {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            {error && <p className="text-red-500 text-xs bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}

            <button type="submit" disabled={loading}
              className="btn-primary w-full justify-center flex items-center gap-2 py-3">
              {loading && <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />}
              {mode === 'login' ? 'Daxil ol' : 'Qeydiyyat'}
            </button>
          </form>

          <p className="text-center text-sm text-earth-500 mt-6">
            {mode === 'login' ? 'Hesabınız yoxdur?' : 'Hesabınız var?'}{' '}
            <button onClick={() => { setMode(m => m === 'login' ? 'register' : 'login'); setError(''); }}
              className="text-forest-600 font-medium hover:underline">
              {mode === 'login' ? 'Qeydiyyat' : 'Daxil ol'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
