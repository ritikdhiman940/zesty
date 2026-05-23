import { useNavigate } from 'react-router-dom';
import { Mic } from 'lucide-react';
import { toast } from 'sonner';

export default function VoiceSearch({ className = '' }) {
  const navigate = useNavigate();

  const startVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.error('Voice search is not supported in this browser.');
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript.trim();
      if (!transcript) return;
      toast.success(`Searching: ${transcript}`);
      navigate(`/restaurants?q=${encodeURIComponent(transcript)}`);
    };

    recognition.onerror = () => {
      toast.error('Could not capture voice. Check microphone permission.');
    };

    recognition.start();
    toast.message('Listening… speak now.');
  };

  return (
    <button
      type="button"
      onClick={startVoice}
      title="Voice search"
      className={`p-2 rounded-xl text-slate-400 hover:text-primary hover:bg-primary/10 transition-colors ${className}`}
    >
      <Mic size={20} />
    </button>
  );
}
