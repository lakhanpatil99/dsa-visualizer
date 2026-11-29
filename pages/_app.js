import '../styles/globals.css';
import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { AuthProvider } from '../src/contexts/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { AudioProvider } from '../src/audio/AudioProvider';
import { dispatchAudio, AudioEventTypes } from '../src/audio';

function AudioRouteListener() {
  const router = useRouter();

  useEffect(() => {
    const handleRouteChange = () => {
      dispatchAudio(AudioEventTypes.UI_PAGE_ENTER);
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


