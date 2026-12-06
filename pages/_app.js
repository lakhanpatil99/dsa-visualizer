import '../styles/globals.css';
import { AuthProvider } from '../src/contexts/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { AudioProvider } from '../src/audio/AudioProvider';
import AlgoManiaAssistant from '../src/components/chatbot/AlgoManiaAssistant';

export default function MyApp({ Component, pageProps }) {
  return (
    <AuthProvider>
      <ThemeProvider>
        <AudioProvider>
          <Component {...pageProps} />
          <AlgoManiaAssistant />
        </AudioProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}


