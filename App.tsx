
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { Download, Play, Volume2, Loader2 } from 'lucide-react';
import { generateImageForWord, analyzeWordText, generateSpeech } from './services/geminiService';
import type { AppResult, Example, RelatedWord } from './types';
import Spinner from './components/Spinner';
import SpeakerIcon from './components/SpeakerIcon';
import SavedWordsSidebar from './components/SavedWordsSidebar';
import CopyButton from './components/CopyButton';
import ThemeToggle from './components/ThemeToggle';
import Footer from './components/Footer';
import { commonTurkishWords } from './data/commonWords';

// Helper functions for audio decoding
function decodeBase64(base64: string): Uint8Array {
  const binaryString = window.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length;
  const buffer = ctx.createBuffer(1, frameCount, 24000);
  const channelData = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    channelData[i] = dataInt16[i] / 32768.0;
  }
  return buffer;
}

function createWavHeader(dataLength: number, sampleRate: number = 24000): ArrayBuffer {
  const buffer = new ArrayBuffer(44);
  const view = new DataView(buffer);
  view.setUint8(0, 'R'.charCodeAt(0));
  view.setUint8(1, 'I'.charCodeAt(0));
  view.setUint8(2, 'F'.charCodeAt(0));
  view.setUint8(3, 'F'.charCodeAt(0));
  view.setUint32(4, 36 + dataLength, true);
  view.setUint8(8, 'W'.charCodeAt(0));
  view.setUint8(9, 'A'.charCodeAt(0));
  view.setUint8(10, 'V'.charCodeAt(0));
  view.setUint8(11, 'E'.charCodeAt(0));
  view.setUint8(12, 'f'.charCodeAt(0));
  view.setUint8(13, 'm'.charCodeAt(0));
  view.setUint8(14, 't'.charCodeAt(0));
  view.setUint8(15, ' '.charCodeAt(0));
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  view.setUint8(36, 'd'.charCodeAt(0));
  view.setUint8(37, 'a'.charCodeAt(0));
  view.setUint8(38, 't'.charCodeAt(0));
  view.setUint8(39, 'a'.charCodeAt(0));
  view.setUint32(40, dataLength, true);
  return buffer;
}

async function concatenateAudio(base64List: string[], silenceSeconds: number = 3): Promise<Blob> {
    const context = new (window.AudioContext || (window as any).webkitAudioContext)();
    const buffers: AudioBuffer[] = [];
    
    for (const b64 of base64List) {
        const bytes = decodeBase64(b64);
        const buffer = await decodeAudioData(bytes, context);
        buffers.push(buffer);
    }
    
    const sampleRate = 24000;
    const silenceSamples = Math.floor(silenceSeconds * sampleRate);
    let totalLength = 0;
    for (let i = 0; i < buffers.length; i++) {
        totalLength += buffers[i].length;
        if (i < buffers.length - 1) totalLength += silenceSamples;
    }
    
    const combinedData = new Int16Array(totalLength);
    let offset = 0;
    
    for (let i = 0; i < buffers.length; i++) {
        const buffer = buffers[i];
        const channelData = buffer.getChannelData(0);
        for (let j = 0; j < channelData.length; j++) {
            // Convert float32 back to int16
            combinedData[offset + j] = Math.max(-32768, Math.min(32767, Math.floor(channelData[j] * 32767)));
        }
        offset += buffer.length;
        if (i < buffers.length - 1) {
            offset += silenceSamples;
        }
    }
    
    const header = createWavHeader(combinedData.byteLength, sampleRate);
    return new Blob([header, combinedData], { type: 'audio/wav' });
}

function createWavHeader(dataLength: number, sampleRate: number = 24000): ArrayBuffer {
  const buffer = new ArrayBuffer(44);
  const view = new DataView(buffer);
  view.setUint8(0, 'R'.charCodeAt(0));
  view.setUint8(1, 'I'.charCodeAt(0));
  view.setUint8(2, 'F'.charCodeAt(0));
  view.setUint8(3, 'F'.charCodeAt(0));
  view.setUint32(4, 36 + dataLength, true);
  view.setUint8(8, 'W'.charCodeAt(0));
  view.setUint8(9, 'A'.charCodeAt(0));
  view.setUint8(10, 'V'.charCodeAt(0));
  view.setUint8(11, 'E'.charCodeAt(0));
  view.setUint8(12, 'f'.charCodeAt(0));
  view.setUint8(13, 'm'.charCodeAt(0));
  view.setUint8(14, 't'.charCodeAt(0));
  view.setUint8(15, ' '.charCodeAt(0));
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  view.setUint8(36, 'd'.charCodeAt(0));
  view.setUint8(37, 'a'.charCodeAt(0));
  view.setUint8(38, 't'.charCodeAt(0));
  view.setUint8(39, 'a'.charCodeAt(0));
  view.setUint32(40, dataLength, true);
  return buffer;
}

async function concatenateAudio(base64List: string[], silenceSeconds: number = 3): Promise<Blob> {
    const context = new (window.AudioContext || (window as any).webkitAudioContext)();
    const buffers: AudioBuffer[] = [];
    
    for (const b64 of base64List) {
        const bytes = decodeBase64(b64);
        const buffer = await decodeAudioData(bytes, context);
        buffers.push(buffer);
    }
    
    const sampleRate = 24000;
    const silenceSamples = Math.floor(silenceSeconds * sampleRate);
    let totalLength = 0;
    for (let i = 0; i < buffers.length; i++) {
        totalLength += buffers[i].length;
        if (i < buffers.length - 1) totalLength += silenceSamples;
    }
    
    const combinedData = new Int16Array(totalLength);
    let offset = 0;
    
    for (let i = 0; i < buffers.length; i++) {
        const buffer = buffers[i];
        const channelData = buffer.getChannelData(0);
        for (let j = 0; j < channelData.length; j++) {
            // Convert float32 back to int16
            combinedData[offset + j] = Math.max(-32768, Math.min(32767, Math.floor(channelData[j] * 32767)));
        }
        offset += buffer.length;
        if (i < buffers.length - 1) {
            offset += silenceSamples;
        }
    }
    
    const header = createWavHeader(combinedData.byteLength, sampleRate);
    return new Blob([header, combinedData], { type: 'audio/wav' });
}

type DropdownItem = {
  text: string;
  type: 'suggestion' | 'history';
};

const App: React.FC = () => {
  const [word, setWord] = useState<string>('');
  const [result, setResult] = useState<AppResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isImageLoading, setIsImageLoading] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<string | null>(null);
  const [isDownloadingAll, setIsDownloadingAll] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [speakingSentence, setSpeakingSentence] = useState<string | null>(null);
  const [savedWords, setSavedWords] = useState<string[]>([]);
  const isLoadedRef = useRef(false);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const [dropdownItems, setDropdownItems] = useState<DropdownItem[]>([]);
  const [imageRetryCount, setImageRetryCount] = useState<number>(0);
  const currentSearchRef = useRef<string>('');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('lisanLingoTheme');
      if (savedTheme === 'light' || savedTheme === 'dark') return savedTheme;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'dark';
  });

  // Load state from sessionStorage on mount
  useEffect(() => {
    try {
      const savedResult = sessionStorage.getItem('lisanLingoResult');
      const savedWord = sessionStorage.getItem('lisanLingoWord');
      if (savedResult) setResult(JSON.parse(savedResult));
      if (savedWord) {
        setWord(savedWord);
        currentSearchRef.current = savedWord;
      }
    } catch (e) {
      console.error("Failed to load session data", e);
    }
  }, []);

  // Save state to sessionStorage whenever it changes
  useEffect(() => {
    try {
      if (result) {
        try {
            sessionStorage.setItem('lisanLingoResult', JSON.stringify(result));
        } catch (e) {
            // If quota exceeded, try saving without images
            const resultNoImages = {
                ...result,
                imageUrl: '',
                examples: result.examples.map(ex => ({ ...ex, imageUrl: '' }))
            };
            sessionStorage.setItem('lisanLingoResult', JSON.stringify(resultNoImages));
        }
      } else {
        sessionStorage.removeItem('lisanLingoResult');
      }
    } catch (e) {
      console.error("Failed to save result to session", e);
    }
  }, [result]);

  useEffect(() => {
    sessionStorage.setItem('lisanLingoWord', word);
  }, [word]);

  const audioContextRef = useRef<AudioContext | null>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('lisanLingoTheme', theme);
  }, [theme]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setDropdownItems([]);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    try {
        const storedWords = localStorage.getItem('lisanLingoSavedWords');
        if (storedWords) {
          setSavedWords(JSON.parse(storedWords));
        }

        const storedHistory = localStorage.getItem('lisanLingoSearchHistory');
        if (storedHistory) setSearchHistory(JSON.parse(storedHistory));
        
        isLoadedRef.current = true;
    } catch (error) {
        console.error("Failed to load data from localStorage", error);
        isLoadedRef.current = true;
    }
  }, []);

  useEffect(() => {
      if (!isLoadedRef.current) return;
      try {
          localStorage.setItem('lisanLingoSavedWords', JSON.stringify(savedWords));
      } catch (error) {
          console.error("Failed to save words to localStorage", error);
      }
  }, [savedWords]);

  useEffect(() => {
    try {
      localStorage.setItem('lisanLingoSearchHistory', JSON.stringify(searchHistory));
    } catch (error) {
      console.error("Failed to save history to localStorage", error);
    }
  }, [searchHistory]);

  const toggleTheme = () => {
    setTheme(prevTheme => (prevTheme === 'light' ? 'dark' : 'light'));
  };

  const performSearch = async (searchTerm: string) => {
    if (!searchTerm.trim()) {
      setError('الرجاء إدخال كلمة أو تعبير.');
      return;
    }
    
    setWord(searchTerm);
    currentSearchRef.current = searchTerm;
    setDropdownItems([]);
    setIsLoading(true);
    setIsImageLoading(true);
    setResult(null);
    setError(null);
    setImageError(null);
    setImageRetryCount(0);

    const trimmedSearchTerm = searchTerm.trim();
    setSearchHistory(prev => {
        const newHistory = [trimmedSearchTerm, ...prev.filter(h => h.toLowerCase() !== trimmedSearchTerm.toLowerCase())];
        return newHistory.slice(0, 7);
    });

    try {
      const analysis = await analyzeWordText(searchTerm);
      
      // Safety check: only update if this is still the current search
      if (currentSearchRef.current !== searchTerm) return;

      setResult(prev => {
        return { ...analysis, imageUrl: '' };
      });
      setIsLoading(false);

      // Generate main image in background
      const mainImagePromise = generateImageForWord(searchTerm, analysis.translation, analysis.explanation)
        .then(url => {
          if (url) {
            setResult(prev => prev ? { ...prev, imageUrl: url } : null);
          }
        })
        .catch(err => {
          console.error("Main image generation failed:", err);
          if (err.message === "QUOTA_EXCEEDED") {
            setImageError("QUOTA_EXCEEDED");
          }
        });

      Promise.all([mainImagePromise]).finally(() => {
        setIsImageLoading(false);
      });

    } catch (err: any) {
      if (err.message === "QUOTA_EXCEEDED") {
        setError('انتهت حصة الاستخدام حالياً (Quota Exceeded). يرجى المحاولة لاحقاً.');
      } else {
        setError(err.message || 'حدث خطأ غير متوقع.');
      }
      setIsLoading(false);
      setIsImageLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setWord(value);

    if (value.trim().length > 0) {
        const filteredSuggestions = commonTurkishWords.filter(
            suggestion => suggestion.toLowerCase().startsWith(value.toLowerCase())
        ).slice(0, 7);
        setDropdownItems(filteredSuggestions.map(s => ({ text: s, type: 'suggestion' })));
    } else {
        setDropdownItems(searchHistory.map(h => ({ text: h, type: 'history' })));
    }
  };
  
  const handleInputFocus = () => {
    if (word.trim().length === 0 && searchHistory.length > 0) {
      setDropdownItems(searchHistory.map(h => ({ text: h, type: 'history' })));
    }
  };

  const handleDropdownItemClick = (itemText: string) => {
    performSearch(itemText);
  };

  const handleRemoveHistoryItem = (itemToRemove: string) => {
    const newHistory = searchHistory.filter(h => h !== itemToRemove);
    setSearchHistory(newHistory);
    setDropdownItems(newHistory.map(h => ({ text: h, type: 'history' })));
  };
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performSearch(word);
  };
  
  const handleRetryImage = async () => {
    if (!word || !result) return;
    setImageRetryCount(prev => prev + 1);
    setIsImageLoading(true);
    setImageError(null);
    try {
      const imageUrl = await generateImageForWord(word, result.translation, result.explanation);
      setResult(prev => prev ? { ...prev, imageUrl } : null);
    } catch (imageErr: any) {
      if (imageErr.message === "QUOTA_EXCEEDED") {
        setImageError("QUOTA_EXCEEDED");
      }
    }
    setIsImageLoading(false);
  };
  
  const handleSaveWord = () => {
    const trimmedWord = word.trim();
    if (trimmedWord && !savedWords.find(sw => sw.toLowerCase() === trimmedWord.toLowerCase())) {
        setSavedWords(prev => [trimmedWord, ...prev]);
    }
  };

  const handleRemoveWord = (wordToRemove: string) => {
      setSavedWords(prev => prev.filter(w => w !== wordToRemove));
  };

  const handleSearchSavedWord = (savedWord: string) => {
      setIsSidebarOpen(false);
      performSearch(savedWord);
  };

  const handlePlayAudio = useCallback(async (text: string, options?: { slow?: boolean }) => {
      if (speakingSentence) return;
      
      setSpeakingSentence(text);
      try {
          if (!audioContextRef.current) {
               audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
          }
          const audioContext = audioContextRef.current;
          
          const base64Audio = await generateSpeech(text, options);
          const audioBytes = decodeBase64(base64Audio);
          const audioBuffer = await decodeAudioData(audioBytes, audioContext);

          const source = audioContext.createBufferSource();
          source.buffer = audioBuffer;
          source.connect(audioContext.destination);
          source.onended = () => {
              setSpeakingSentence(null);
          };
          source.start();
      } catch (err: any) {
          if (err.message === "QUOTA_EXCEEDED") {
            setError('انتهت حصة توليد الصوت حالياً. يرجى المحاولة لاحقاً.');
          } else {
            setError('فشل تشغيل الصوت.');
          }
          setSpeakingSentence(null);
      }
  }, [speakingSentence]);

  const handleDownloadAudio = async (text: string, filename: string, id: string, options?: { slow?: boolean }) => {
    if (isDownloading) return;
    setIsDownloading(id);
    try {
      const base64Audio = await generateSpeech(text, options);
      const bytes = decodeBase64(base64Audio);
      const header = createWavHeader(bytes.byteLength, 24000);
      const blob = new Blob([header, bytes], { type: 'audio/wav' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Download failed:", err);
      setError("فشل تحميل الملف الصوتي.");
    } finally {
      setIsDownloading(null);
    }
  };

  const handleDownloadAllExamples = async () => {
    if (!result || result.examples.length === 0 || isDownloadingAll) return;
    setIsDownloadingAll(true);
    try {
        const introText = "والآن إلى الأمثلة والجمل التطبيقية";
        const introAudio = await generateSpeech(introText);
        const audioPromises = result.examples.map(ex => generateSpeech(ex.turkish, { slow: true }));
        const base64List = [introAudio, ...(await Promise.all(audioPromises))];
        const combinedBlob = await concatenateAudio(base64List, 3);
        
        const url = URL.createObjectURL(combinedBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `all_examples_${word}.wav`;
        a.click();
        URL.revokeObjectURL(url);
    } catch (err) {
        console.error("Download all failed:", err);
        setError("فشل تحميل قائمة الجمل الصوتية.");
    } finally {
        setIsDownloadingAll(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center p-4">
      <div className="w-full max-w-7xl mx-auto flex-grow">
        <header className="w-full flex justify-between items-center py-4 mb-4">
            <div className="flex-1">
              <h1 className="text-4xl sm:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-accent to-accent-darker">
                Lisan Lingo
              </h1>
              <p className="mt-2 text-lg text-text-secondary">
                القاموس التركي الذكي
              </p>
            </div>

            <div className="flex items-center gap-4">
                <ThemeToggle theme={theme} toggleTheme={toggleTheme} />
                <button
                    onClick={() => setIsSidebarOpen(true)}
                    className="bg-surface border border-border hover:bg-surface-light text-text-primary font-bold py-2 px-4 rounded-lg flex items-center gap-3 transition-colors"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                    </svg>
                     <span>كلماتي</span>
                     <span className="bg-accent text-text-on-accent text-xs font-bold rounded-full h-6 w-6 flex items-center justify-center">{savedWords.length}</span>
                </button>
            </div>
        </header>

        <main>
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-4 mb-8">
            <div className="relative flex-grow" ref={searchContainerRef}>
                <input
                  type="text"
                  value={word}
                  onChange={handleInputChange}
                  onFocus={handleInputFocus}
                  placeholder="اكتب كلمة تركية هنا..."
                  className="w-full bg-surface border-2 border-border rounded-lg px-4 py-3 text-lg text-text-primary focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent transition"
                  autoComplete="off"
                />
                {dropdownItems.length > 0 && (
                    <ul className="absolute top-full w-full mt-2 bg-surface border border-border rounded-lg shadow-lg z-10 overflow-hidden animate-fade-in-fast">
                        {dropdownItems.map((item, index) => (
                            <li 
                                key={index}
                                onMouseDown={() => handleDropdownItemClick(item.text)}
                                className="px-4 py-3 text-lg text-text-primary hover:bg-surface-light cursor-pointer transition-colors flex items-center justify-between group"
                                lang="tr"
                                dir="ltr"
                            >
                                <div className="flex items-center gap-3">
                                  {item.type === 'history' && (
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-text-secondary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                  )}
                                  <span>{item.text}</span>
                                </div>
                                {item.type === 'history' && (
                                   <button 
                                     onClick={(e) => { e.stopPropagation(); handleRemoveHistoryItem(item.text); }}
                                     className="p-1 rounded-full text-text-secondary opacity-0 group-hover:opacity-100 hover:bg-border hover:text-error transition-all"
                                   >
                                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                      </svg>
                                   </button>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="bg-gradient-to-r from-accent to-accent-darker text-text-on-accent font-bold py-3 px-8 rounded-lg text-lg hover:from-accent-darker hover:to-accent transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
            >
              {isLoading ? <Spinner className="text-text-on-accent h-6 w-6" /> : 'ترجمـــة'}
            </button>
          </form>

          {error && (
            <div className="bg-error-surface border border-error-border text-error px-4 py-3 rounded-lg text-center mb-4">
              {error}
            </div>
          )}

          {isLoading && (
            <div className="flex flex-col items-center justify-center gap-4 p-8">
              <Spinner className="text-accent" />
              <p className="text-text-secondary">جاري تحليل الكلمة...</p>
            </div>
          )}

          {result && !isLoading && (
            <div className="bg-surface/50 rounded-2xl shadow-lg p-6 md:p-8 animate-fade-in">
                <div className="flex justify-between items-center mb-6 border-b-2 border-border pb-4">
                    <div className="flex items-center gap-2">
                        <h2 className="text-3xl font-bold text-accent" lang="tr" dir="ltr">{word}</h2>
                        <CopyButton textToCopy={word} />
                    </div>
                    <button 
                        onClick={handleSaveWord}
                        disabled={savedWords.some(sw => sw.toLowerCase() === word.trim().toLowerCase())}
                        className="flex items-center gap-2 bg-surface-light hover:bg-border disabled:bg-surface disabled:text-text-secondary disabled:cursor-not-allowed text-text-primary font-bold py-2 px-4 rounded-lg transition-colors"
                    >
                         <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                         </svg>
                        {savedWords.some(sw => sw.toLowerCase() === word.trim().toLowerCase()) ? 'تم الحفظ' : 'حفظ الكلمة'}
                    </button>
                </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="flex flex-col gap-8">
                    <div className="relative rounded-xl aspect-video bg-border/50 flex items-center justify-center shadow-md overflow-hidden">
                      {isImageLoading && !result.imageUrl && (
                        <div className="flex flex-col items-center gap-2">
                          <Spinner className="text-accent" />
                          <p className="text-text-secondary text-sm">جاري توليد الصورة...</p>
                        </div>
                      )}
                      {result.imageUrl && (
                        <img src={result.imageUrl} alt={`Representation of ${word}`} className="absolute top-0 left-0 w-full h-full object-cover animate-fade-in"/>
                      )}
                      {!isImageLoading && !result.imageUrl && (
                        <div className="text-center text-text-secondary p-4 flex flex-col items-center justify-center gap-3 h-full">
                           {imageError === "QUOTA_EXCEEDED" ? (
                             <>
                               <p className="font-semibold text-error">انتهت حصة توليد الصور</p>
                               <p className="text-xs">يرجى المحاولة لاحقاً أو غداً</p>
                             </>
                           ) : (
                             <>
                               <p className="font-semibold text-text-primary">صورة غير متوفرة</p>
                               <button onClick={handleRetryImage} className="text-accent underline text-sm">حاول مجدداً</button>
                             </>
                           )}
                        </div>
                      )}
                    </div>
                    
                    <ResultSection title="تحليل الكلمة">
                        <p className="text-xl bg-surface-light/50 px-4 py-2 rounded-md font-semibold">{result.partOfSpeech}</p>
                    </ResultSection>

                    <ResultSection title="الترجمة والشرح">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <h3 className="text-3xl font-bold text-accent">{result.translation}</h3>
                            <CopyButton textToCopy={result.translation} />
                          </div>
                          <div className="flex items-center gap-2">
                              <button
                                onClick={() => handlePlayAudio(`${result.translation}. ${result.explanation}`)}
                                disabled={!!speakingSentence}
                                className="p-2 rounded-full bg-surface-light hover:bg-accent/10 transition-colors disabled:opacity-50"
                                title="قراءة الترجمة والشرح"
                              >
                                <Volume2 className={`w-5 h-5 ${speakingSentence === `${result.translation}. ${result.explanation}` ? 'text-accent animate-pulse' : 'text-text-primary'}`} />
                              </button>
                              <button
                                onClick={() => handleDownloadAudio(`${result.translation}. ${result.explanation}`, `${word}_explanation.wav`, 'explanation')}
                                disabled={isDownloading === 'explanation'}
                                className="p-2 rounded-full bg-surface-light hover:bg-accent/10 transition-colors disabled:opacity-50"
                                title="تحميل ملف الشرح الصوتي"
                              >
                                {isDownloading === 'explanation' ? <Loader2 className="w-5 h-5 animate-spin text-accent" /> : <Download className="w-5 h-5 text-text-primary" />}
                              </button>
                          </div>
                        </div>
                        <p className="text-text-primary leading-loose text-lg">{result.explanation}</p>
                    </ResultSection>
                </div>

                <div className="flex flex-col gap-8">
                    <ResultSection title="حالات الاستخدام">
                        <ul className="list-disc list-inside space-y-2 text-text-primary text-lg">
                            {result.usageCases.map((useCase, index) => (
                                <li key={index}>{useCase}</li>
                            ))}
                        </ul>
                    </ResultSection>

                    {result.relatedWords && result.relatedWords.length > 0 && (
                        <ResultSection title="كلمات ذات صلة">
                            <div className="flex flex-wrap gap-3">
                                {result.relatedWords.map((relatedWord, index) => (
                                    <RelatedWordItem 
                                        key={index} 
                                        word={relatedWord} 
                                        onClick={() => performSearch(relatedWord.turkish)}
                                    />
                                ))}
                            </div>
                        </ResultSection>
                    )}

                    <ResultSection title="أمثلة من الحياة اليومية">
                        <div className="flex justify-between items-center mb-4">
                            <h4 className="text-sm text-text-secondary">الأمثلة المتاحة: {result.examples.length}</h4>
                            <button
                                onClick={handleDownloadAllExamples}
                                disabled={isDownloadingAll}
                                className="flex items-center gap-2 text-sm text-accent hover:text-accent-dark transition-colors disabled:opacity-50 font-semibold"
                            >
                                {isDownloadingAll ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>جاري التحميل...</span>
                                    </>
                                ) : (
                                    <>
                                        <Download className="w-4 h-4" />
                                        <span>تحميل كل الأمثلة (3 ثوان فاصل)</span>
                                    </>
                                )}
                            </button>
                        </div>
                        <div className="space-y-4">
                            {result.examples.map((ex, index) => (
                                <ExampleItem 
                                  key={index} 
                                  example={ex}
                                  onPlayAudio={(text) => handlePlayAudio(text, { slow: true })}
                                  onDownload={(text, filename, id) => handleDownloadAudio(text, filename, id, { slow: true })}
                                  isSpeaking={speakingSentence === ex.turkish}
                                  isDownloading={isDownloading === ex.turkish}
                                />
                            ))}
                        </div>
                    </ResultSection>
                </div>
              </div>
            </div>
          )}
        </main>
        
        <SavedWordsSidebar
            isOpen={isSidebarOpen}
            words={savedWords}
            onClose={() => setIsSidebarOpen(false)}
            onWordClick={handleSearchSavedWord}
            onRemoveClick={handleRemoveWord}
        />

      </div>
      {result && !isLoading && <Footer word={word} result={result} />}
    </div>
  );
};

interface ResultSectionProps {
    title: string;
    children: React.ReactNode;
}

const ResultSection: React.FC<ResultSectionProps> = ({ title, children }) => (
    <div className="bg-surface p-5 rounded-xl border border-border">
        <h2 className="text-2xl font-bold text-text-primary mb-4 border-b-2 border-accent pb-2">{title}</h2>
        <div className="space-y-3">
            {children}
        </div>
    </div>
);

interface ExampleItemProps {
    example: Example;
    onPlayAudio: (text: string) => void;
    onDownload: (text: string, filename: string, id: string) => void;
    isSpeaking: boolean;
    isDownloading: boolean;
}
const ExampleItem: React.FC<ExampleItemProps> = ({ example, onPlayAudio, onDownload, isSpeaking, isDownloading }) => (
    <div className="bg-surface-light/50 p-4 rounded-lg flex flex-col sm:flex-row items-center gap-4 group">
        <div className="flex-grow text-center sm:text-right">
            <p className="text-xl text-text-primary font-semibold mb-1" lang="tr" dir="ltr">{example.turkish}</p>
            <p className="text-lg text-accent font-medium mb-2" lang="tr" dir="ltr">{example.turkish}</p>
            <p className="text-md text-text-secondary">{example.arabic}</p>
        </div>
        <div className="flex items-center gap-2">
            <CopyButton textToCopy={`${example.turkish}\n${example.turkish}\n${example.arabic}`} />
            <button
                onClick={() => onPlayAudio(example.turkish)}
                disabled={isSpeaking}
                className="p-2 rounded-full bg-surface hover:bg-accent/10 transition-colors disabled:cursor-wait"
                aria-label="استمع للمثال"
                title="استمع للمثال"
            >
                <SpeakerIcon isSpeaking={isSpeaking} />
            </button>
            <button
                onClick={() => onDownload(example.turkish, `${example.turkish}.wav`, example.turkish)}
                disabled={isDownloading}
                className="p-2 rounded-full bg-surface hover:bg-accent/10 transition-colors disabled:opacity-50"
                aria-label="تحميل الصوت"
                title="تحميل الصوت"
            >
                {isDownloading ? <Loader2 className="w-5 h-5 animate-spin text-accent" /> : <Download className="w-5 h-5 text-text-primary" />}
            </button>
        </div>
    </div>
);

interface RelatedWordItemProps {
    word: RelatedWord;
    onClick: () => void;
}

const RelatedWordItem: React.FC<RelatedWordItemProps> = ({ word, onClick }) => (
    <div 
        onClick={onClick}
        className="bg-surface-light/50 px-4 py-2 rounded-lg text-center transition-transform hover:scale-105 cursor-pointer hover:bg-accent/10 border border-transparent hover:border-accent/20"
    >
        <p className="font-semibold text-text-primary text-lg" lang="tr" dir="ltr">{word.turkish}</p>
        <p className="text-text-secondary">{word.arabic}</p>
    </div>
);

export default App;
