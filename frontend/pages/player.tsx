import dynamic from 'next/dynamic';
import { useRouter } from 'next/router';

const LegacyPlayerApp = dynamic(() => import('../components/PlayerApp'), {
  ssr: false,
  loading: () => (
    <div style={{
      position: 'fixed', inset: 0, background: '#000',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: '#666', fontFamily: 'sans-serif', fontSize: 16,
    }}>
      Loading player...
    </div>
  ),
});

const SmartPlayer = dynamic(() => import('../components/SmartPlayer'), {
  ssr: false,
  loading: () => (
    <div style={{
      position: 'fixed', inset: 0, background: '#000',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: '#666', fontFamily: 'sans-serif', fontSize: 16,
    }}>
      Loading player...
    </div>
  ),
});

export default function PlayerPage() {
  const router = useRouter();
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.has('client')) {
      return <LegacyPlayerApp />;
    }
  }
  if (router.query.client) {
    return <LegacyPlayerApp />;
  }
  return <SmartPlayer />;
}
