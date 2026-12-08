import type { AppProps } from 'next/app';
import { useEffect } from 'react';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '../components/AuthProvider';
import { BrandingProvider } from '../components/BrandingProvider';
import { applyTheme, getTheme } from '../lib/theme';
import '../widgets/plugins/QueueWidgets';
import '../styles/globals.css';

export default function App({ Component, pageProps }: AppProps) {
  useEffect(() => { applyTheme(getTheme()); }, []);

  return (
    <AuthProvider>
      <BrandingProvider>
        <Component {...pageProps} />
        <Toaster
          position="top-right"
          toastOptions={{
            style: { background: '#1f2937', color: '#fff', border: '1px solid #374151' },
            success: { iconTheme: { primary: '#10b981', secondary: '#fff' } },
            error:   { iconTheme: { primary: '#ef4444', secondary: '#fff' } },
          }}
        />
      </BrandingProvider>
    </AuthProvider>
  );
}
