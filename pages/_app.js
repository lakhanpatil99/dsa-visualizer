import '../styles/globals.css';
import { AuthProvider } from '../src/contexts/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { AudioProvider } from '../src/audio/AudioProvider';
import AlgoManiaAssistant from '../src/components/chatbot/AlgoManiaAssistant';
import BackToTopButton from '../src/components/common/BackToTopButton';
import AutomationAcademyPromoModal from '../src/components/webinars/AutomationAcademyPromoModal';

export default function MyApp({ Component, pageProps }) {
  return (
    <AuthProvider>
      <ThemeProvider>
        <AudioProvider>
          <Component {...pageProps} />
          <BackToTopButton />
          <AutomationAcademyPromoModal />
          <AlgoManiaAssistant />
        </AudioProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}


