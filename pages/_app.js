import '../styles/globals.css';
import { useRouter } from 'next/router';
import { AuthProvider } from '../src/contexts/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { AudioProvider } from '../src/audio/AudioProvider';
import AlgoManiaAssistant from '../src/components/chatbot/AlgoManiaAssistant';
import BackToTopButton from '../src/components/common/BackToTopButton';
import AutomationAcademyPromoModal from '../src/components/webinars/AutomationAcademyPromoModal';
import SiteAuthGuard from '../src/components/SiteAuthGuard';

export default function MyApp({ Component, pageProps }) {
  const router = useRouter();

  return (
    <AuthProvider>
      <ThemeProvider pathname={router?.pathname}>
        <AudioProvider>
          <SiteAuthGuard>
            <Component {...pageProps} />
          </SiteAuthGuard>
          <BackToTopButton />
          <AutomationAcademyPromoModal />
          <AlgoManiaAssistant />
        </AudioProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}


