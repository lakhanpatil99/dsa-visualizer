import '../styles/globals.css';
import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { AuthProvider } from '../src/contexts/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { AudioProvider } from '../src/audio/AudioProvider';
import { audioManager } from '../src/audio/AudioManager';

function AudioRouteListener() {
  const router = useRouter();

  useEffect(() => {
    const handleRouteChange = () => {
      audioManager.triggerPageEntry({ isRouteChange: true });
    };

    router.events.on('routeChangeComplete', handleRouteChange);
    return () => {
      router.events.off('routeChangeComplete', handleRouteChange);
    };
  }, [router]);

  return null;
}

export default function MyApp({ Component, pageProps }) {
  return (
    <AuthProvider>
      <ThemeProvider>
        <AudioProvider>
          <AudioRouteListener />
          <Component {...pageProps} />
        </AudioProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}


