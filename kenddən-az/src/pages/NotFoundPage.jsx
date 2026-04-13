import { useNavigate } from 'react-router-dom';

export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-cream flex flex-col items-center justify-center text-center px-4">
      <div className="text-7xl mb-4">🌾</div>
      <h1 className="font-display text-3xl font-bold text-bark mb-2">404</h1>
      <p className="text-earth-500 mb-6">Bu səhifə tapılmadı</p>
      <button onClick={() => navigate('/')} className="px-6 py-3 bg-forest-600 text-white rounded-xl font-medium hover:bg-forest-700 transition-colors">
        Ana səhifəyə qayıt
      </button>
    </div>
  );
}
