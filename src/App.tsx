/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { 
  auth, 
  db, 
  handleFirestoreError, 
  OperationType 
} from './lib/firebase';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  User as FirebaseUser 
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  collection, 
  addDoc, 
  query, 
  where, 
  orderBy, 
  onSnapshot,
  serverTimestamp,
  getDocs
} from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Languages, 
  Coffee, 
  Plane, 
  Briefcase, 
  Map as MapIcon, 
  Smile, 
  Mic, 
  MicOff, 
  Send, 
  LogOut, 
  ChevronRight, 
  History,
  AlertCircle,
  CheckCircle2,
  Globe2,
  Sparkles
} from 'lucide-react';
import { generateAIResponse, LANGUAGES, SCENARIOS } from './lib/gemini';
import ReactMarkdown from 'react-markdown';
import { cn } from './lib/utils';

// --- Types ---
interface UserProfile {
  uid: string;
  targetLanguage: string;
  level: string;
  displayName: string;
}

interface Message {
  id: string;
  role: 'user' | 'model';
  content: string;
  feedback?: string;
  translation?: string;
  timestamp: any;
}

const ICON_MAP: Record<string, any> = {
  Coffee,
  Plane,
  Briefcase,
  Map: MapIcon,
  Smile
};

// --- App Component ---
export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeScenario, setActiveScenario] = useState<string | null>(null);
  const [currentConversation, setCurrentConversation] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          const profileDoc = await getDoc(doc(db, 'users', u.uid));
          if (profileDoc.exists()) {
            setProfile(profileDoc.data() as UserProfile);
          }
        } catch (err) {
          console.error("Error fetching profile", err);
        }
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err) {
      setError("Failed to sign in. Please try again.");
    }
  };

  const handleLogout = () => auth.signOut();

  const startScenario = async (scenarioId: string) => {
    if (!user || !profile) return;
    setLoading(true);
    try {
      const convRef = await addDoc(collection(db, 'conversations'), {
        userId: user.uid,
        scenarioId,
        language: profile.targetLanguage,
        createdAt: serverTimestamp(),
      });
      setCurrentConversation(convRef.id);
      setActiveScenario(scenarioId);
      
      // Initialize with a model greeting
      const scenario = SCENARIOS.find(s => s.id === scenarioId);
      const greeting = await generateAIResponse(
        profile.targetLanguage,
        scenario?.title || 'General conversation',
        [],
        profile.level
      );
      
      await addDoc(collection(db, `conversations/${convRef.id}/messages`), {
        role: 'model',
        content: greeting.reply,
        translation: greeting.translation,
        timestamp: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'conversations');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f5f5f5] flex items-center justify-center font-sans">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full"
        />
      </div>
    );
  }

  if (!user) {
    return <LandingSection onLogin={handleLogin} />;
  }

  if (!profile) {
    return <SetupProfile user={user} onComplete={setProfile} />;
  }

  if (activeScenario && currentConversation) {
    return (
      <ChatInterface 
        profile={profile} 
        scenarioId={activeScenario} 
        conversationId={currentConversation}
        onBack={() => {
          setActiveScenario(null);
          setCurrentConversation(null);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f5f5] text-slate-900 font-sans p-6 md:p-12">
      <header className="max-w-5xl mx-auto flex justify-between items-center mb-12">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Bonjour, {profile.displayName.split(' ')[0]}!</h1>
          <p className="text-slate-500 mt-1">Ready for your daily practice in {profile.targetLanguage}?</p>
        </div>
        <button 
          id="logout-button"
          onClick={handleLogout}
          className="flex items-center gap-2 px-4 py-2 text-sm text-slate-500 hover:text-slate-800 transition-colors"
        >
          <LogOut size={16} />
          Sign out
        </button>
      </header>

      <main id="dashboard-main" className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <section id="scenarios-section" className="col-span-full mb-4">
          <h2 className="text-sm font-medium uppercase tracking-wider text-slate-400 mb-6 flex items-center gap-2">
            <Sparkles size={16} className="text-indigo-500" />
            Daily Scenarios
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {SCENARIOS.map((scenario) => {
              const Icon = ICON_MAP[scenario.icon];
              return (
                <motion.div
                  key={scenario.id}
                  id={`scenario-${scenario.id}`}
                  whileHover={{ y: -4 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => startScenario(scenario.id)}
                  className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm cursor-pointer hover:shadow-md transition-all group"
                >
                  <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-4 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                    <Icon size={24} />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">{scenario.title}</h3>
                  <p className="text-slate-500 text-sm leading-relaxed">{scenario.description}</p>
                  <div className="mt-4 flex items-center text-indigo-600 text-sm font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                    Start practice <ChevronRight size={16} />
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}

// --- Sub-components ---

function LandingSection({ onLogin }: { onLogin: () => void }) {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col items-center justify-center p-6 text-center overflow-hidden relative">
      <div className="absolute inset-0 atmosphere opacity-20 pointer-events-none" />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8 }}
        className="z-10 max-w-2xl"
      >
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 rounded-full text-xs font-medium tracking-wider uppercase mb-8 backdrop-blur-sm border border-white/10">
          <Globe2 size={14} className="text-indigo-400" />
          AI-Powered Language Learning
        </div>
        <h1 className="text-5xl md:text-7xl font-light tracking-tight mb-6 leading-[1.1]">
          Master <span className="italic font-serif">conversation</span><br />with your AI partner.
        </h1>
        <p className="text-slate-400 text-lg md:text-xl mb-12 max-w-lg mx-auto leading-relaxed">
          The ultimate immersive experience for language learners. Real-time feedback, realistic scenarios, and instant fluency.
        </p>
        <button
          id="login-button"
          onClick={onLogin}
          className="bg-white text-black px-10 py-4 rounded-full font-semibold text-lg hover:bg-indigo-50 transition-colors shadow-2xl shadow-indigo-500/20"
        >
          Start Practicing Free
        </button>
      </motion.div>

      <style>{`
        .atmosphere {
          background: radial-gradient(circle at 50% 50%, #4f46e5 0%, transparent 70%);
          filter: blur(100px);
        }
      `}</style>
    </div>
  );
}

function SetupProfile({ user, onComplete }: { user: FirebaseUser, onComplete: (p: UserProfile) => void }) {
  const [targetLanguage, setTargetLanguage] = useState('Spanish');
  const [level, setLevel] = useState('Beginner');
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    setLoading(true);
    const profile: UserProfile = {
      uid: user.uid,
      targetLanguage,
      level,
      displayName: user.displayName || 'Learner',
    };
    try {
      await setDoc(doc(db, 'users', user.uid), {
        ...profile,
        createdAt: serverTimestamp(),
      });
      onComplete(profile);
    } catch (err) {
       handleFirestoreError(err, OperationType.WRITE, 'users');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f5f5] flex items-center justify-center p-6">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white p-8 md:p-12 rounded-[40px] shadow-sm border border-slate-100 max-w-md w-full"
      >
        <h2 className="text-3xl font-semibold mb-8 text-center">Hello, {user.displayName?.split(' ')[0]}!</h2>
        <div className="space-y-8">
          <div>
            <label className="text-sm font-medium text-slate-400 uppercase tracking-widest block mb-4">I want to learn</label>
            <div className="grid grid-cols-2 gap-3">
              {LANGUAGES.map(lang => (
                <button
                  key={lang.code}
                  onClick={() => setTargetLanguage(lang.name)}
                  className={cn(
                    "flex items-center gap-2 p-4 rounded-2xl border transition-all text-sm font-medium",
                    targetLanguage === lang.name 
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700 shadow-sm" 
                      : "border-slate-100 hover:border-slate-300 bg-white"
                  )}
                >
                  <span className="text-xl">{lang.flag}</span>
                  {lang.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm font-medium text-slate-400 uppercase tracking-widest block mb-4">My current level</label>
            <div className="flex gap-2 p-1 bg-slate-50 rounded-2xl">
              {['Beginner', 'Intermediate', 'Advanced'].map(l => (
                <button
                  key={l}
                  onClick={() => setLevel(l)}
                  className={cn(
                    "flex-1 py-3 px-4 rounded-xl text-sm font-medium transition-all",
                    level === l ? "bg-white shadow-sm text-indigo-600" : "text-slate-500 hover:text-slate-800"
                  )}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={loading}
            className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-semibold hover:bg-indigo-700 transition-all disabled:opacity-50 mt-4 shadow-lg shadow-indigo-500/20"
          >
            {loading ? "Saving..." : "Start Learning"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function ChatInterface({ profile, scenarioId, conversationId, onBack }: { 
  profile: UserProfile, 
  scenarioId: string, 
  conversationId: string,
  onBack: () => void 
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const scenario = SCENARIOS.find(s => s.id === scenarioId);
  const Icon = scenario ? ICON_MAP[scenario.icon] : Smile;

  useEffect(() => {
    const q = query(
      collection(db, `conversations/${conversationId}/messages`),
      orderBy('timestamp', 'asc')
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message)));
    });
    return unsubscribe;
  }, [conversationId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isTyping) return;
    const userMsg = input.trim();
    setInput('');
    setIsTyping(true);

    try {
      // 1. Save user message
      await addDoc(collection(db, `conversations/${conversationId}/messages`), {
        role: 'user',
        content: userMsg,
        timestamp: serverTimestamp(),
      });

      // 2. Generate AI response
      const history = messages.map(m => ({ role: m.role, content: m.content }));
      history.push({ role: 'user', content: userMsg });

      const aiRes = await generateAIResponse(
        profile.targetLanguage,
        scenario?.title || '',
        history,
        profile.level
      );

      // 3. Save model message
      await addDoc(collection(db, `conversations/${conversationId}/messages`), {
        role: 'model',
        content: aiRes.reply,
        feedback: aiRes.feedback,
        translation: aiRes.translation,
        timestamp: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'messages');
    } finally {
      setIsTyping(false);
    }
  };

  const toggleListening = () => {
    if (!('webkitSpeechRecognition' in window)) {
      alert("Speech recognition is not supported in this browser.");
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    // @ts-ignore
    const recognition = new webkitSpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = profile.targetLanguage === 'Spanish' ? 'es-ES' : 
                      profile.targetLanguage === 'French' ? 'fr-FR' : 
                      profile.targetLanguage === 'German' ? 'de-DE' : 
                      profile.targetLanguage === 'Japanese' ? 'ja-JP' : 'en-US';

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
    };
    recognition.start();
  };

  return (
    <div className="fixed inset-0 bg-[#f5f5f5] flex flex-col font-sans">
      <header className="bg-white border-b border-slate-100 p-4 flex items-center justify-between shadow-sm z-10">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2 hover:bg-slate-50 rounded-full text-slate-500 transition-colors">
            <ChevronRight className="rotate-180" size={20} />
          </button>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center">
              <Icon size={20} />
            </div>
            <div>
              <h2 className="text-sm font-semibold leading-tight">{scenario?.title}</h2>
              <p className="text-[10px] text-indigo-500 uppercase font-medium tracking-widest">{profile.targetLanguage} • {profile.level}</p>
            </div>
          </div>
        </div>
      </header>

      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6 scroll-smooth pb-32"
      >
        <AnimatePresence>
          {messages.map((msg, idx) => (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              key={msg.id || idx}
              className={cn(
                "flex flex-col max-w-[85%] md:max-w-[70%]",
                msg.role === 'user' ? "ml-auto items-end" : "mr-auto items-start"
              )}
            >
              <div className={cn(
                "p-4 rounded-[24px] shadow-sm border",
                msg.role === 'user' 
                  ? "bg-indigo-600 text-white border-indigo-500 rounded-tr-none" 
                  : "bg-white text-slate-900 border-slate-100 rounded-tl-none"
              )}>
                <p className="text-sm md:text-base leading-relaxed">{msg.content}</p>
                {msg.translation && msg.role === 'model' && (
                  <p className="text-[11px] mt-2 opacity-60 italic">{msg.translation}</p>
                )}
              </div>
              
              {msg.feedback && msg.role === 'model' && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="mt-2 text-[11px] bg-amber-50 text-amber-800 p-3 rounded-2xl border border-amber-100 flex items-start gap-2 max-w-full"
                >
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  <div>
                    <span className="font-semibold">Grammar Tip:</span> {msg.feedback}
                  </div>
                </motion.div>
              )}
            </motion.div>
          ))}
          {isTyping && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex gap-1 items-center px-4 py-2 bg-white border border-slate-100 rounded-full w-16"
            >
              <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
              <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
              <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div id="chat-input-container" className="fixed bottom-0 left-0 right-0 p-4 md:p-6 bg-gradient-to-t from-[#f5f5f5] via-[#f5f5f5] to-transparent">
        <div className="max-w-4xl mx-auto flex gap-2 items-end">
          <div className="flex-1 relative">
            <textarea
              id="chat-textarea"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={`Say something in ${profile.targetLanguage}...`}
              className="w-full bg-white border border-slate-200 rounded-[28px] p-4 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent shadow-xl transition-all resize-none max-h-32"
              rows={1}
            />
            <button
              id="mic-toggle-button"
              onClick={toggleListening}
              className={cn(
                "absolute right-2 bottom-2 p-2 rounded-full transition-all",
                isListening ? "bg-red-500 text-white animate-pulse" : "text-slate-400 hover:text-indigo-600"
              )}
            >
              {isListening ? <MicOff size={20} /> : <Mic size={20} />}
            </button>
          </div>
          <button
            id="send-message-button"
            onClick={handleSend}
            disabled={!input.trim() || isTyping}
            className="p-4 bg-indigo-600 text-white rounded-full shadow-lg hover:bg-indigo-700 disabled:opacity-50 transition-all shrink-0"
          >
            <Send size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}
