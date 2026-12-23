import { useEffect } from 'react';
import '../styles/globals.css';
import { useRouter } from 'next/router';
import { AuthProvider } from '../src/contexts/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { AudioProvider } from '../src/audio/AudioProvider';
import AlgoManiaAssistant from '../src/components/chatbot/AlgoManiaAssistant';
import BackToTopButton from '../src/components/common/BackToTopButton';
import AutomationAcademyPromoModal from '../src/components/webinars/AutomationAcademyPromoModal';
import SiteAuthGuard from '../src/components/SiteAuthGuard';
import AppBottomNav from '../src/components/navigation/AppBottomNav';
import AndroidAppPromoBanner from '../src/components/common/AndroidAppPromoBanner';

export default function MyApp({ Component, pageProps }) {
  const router = useRouter();

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      process.env.NEXT_PUBLIC_DISABLE_SW !== 'true'
    ) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  return (
    <AuthProvider>
      <ThemeProvider pathname={router?.pathname}>
        <AudioProvider>
          <SiteAuthGuard>
            <Component {...pageProps} />
          </SiteAuthGuard>
          <BackToTopButton />
          <AndroidAppPromoBanner />
          <AppBottomNav />
          <AutomationAcademyPromoModal />
          <AlgoManiaAssistant />
        </AudioProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}


