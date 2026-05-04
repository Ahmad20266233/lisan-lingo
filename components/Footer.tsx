
import React from 'react';
import type { AppResult } from '../types';

interface FooterProps {
  word: string;
  result: AppResult;
}

const Footer: React.FC<FooterProps> = ({ word, result }) => {
  const getConciseExplanation = (explanation: string) => {
    if (!explanation) return '';
    // حاول أخذ الجملة الأولى كملخص
    const firstSentence = explanation.split(/[.!?]/)[0];
    // تحقق مما إذا كانت الجملة الأولى ذات طول معقول للملخص
    if (firstSentence && firstSentence.length > 20 && firstSentence.length < 150) {
      return `${firstSentence}.`;
    }
    // إذا لم تكن مناسبة، استخدم جزءًا من النص
    return explanation.length > 150 ? `${explanation.substring(0, 150)}...` : explanation;
  };

  return (
    <footer className="w-full max-w-4xl mx-auto mt-10 mb-6 py-6 border-t-2 border-accent/30 text-center animate-fade-in">
      <div className="flex flex-col items-center gap-3">
        <h3 className="text-2xl font-bold text-text-primary">
          خلاصة "<span className="text-accent font-bold" lang="tr" dir="ltr">{word}</span>"
        </h3>
        <p className="text-lg text-text-secondary leading-loose">
          باختصار، كلمة "<strong className="text-text-primary" lang="tr" dir="ltr">{word}</strong>" 
          هي <strong className="text-text-primary">{result.partOfSpeech}</strong> وتعني 
          "<strong className="text-text-primary">{result.translation}</strong>".
          {' '}{getConciseExplanation(result.explanation)}
        </p>
        <p className="text-sm text-text-secondary mt-2">
          نأمل أن يكون هذا التحليل قد ساعدك في رحلتك لتعلم اللغة التركية!
        </p>
      </div>
    </footer>
  );
};

export default Footer;
