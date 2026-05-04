
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { TextAnalysisResult } from '../types';

if (!process.env.API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const textModel = 'gemini-2.5-flash';
const imageModel = 'gemini-2.5-flash-image';
const ttsModel = 'gemini-2.5-flash-preview-tts';

const analysisSchema = {
  type: Type.OBJECT,
  properties: {
    partOfSpeech: { type: Type.STRING, description: 'تحليل نوع الكلمة (اسم، فعل، صفة، ظرف). إذا كانت الكلمة فعلاً، حدد ما إذا كان فعلاً لازماً أم متعدياً وقدم شرحاً بسيطاً لذلك باللغة العربية.' },
    translation: { type: Type.STRING, description: 'ترجمة الكلمة إلى العربية.' },
    explanation: { type: Type.STRING, description: 'شرح مفصل لمعنى الكلمة واستخداماتها باللغة العربية، مع ضبط النص بالشكل (التشكيل) الكامل لمساعدة القارئ على النطق الصحيح.' },
    usageCases: {
      type: Type.ARRAY,
      description: 'قائمة بحالات استخدام مختلفة للكلمة باللغة العربية.',
      items: { type: Type.STRING },
    },
    examples: {
      type: Type.ARRAY,
      description: 'خمسة أمثلة لجمل تستخدم الكلمة في الحياة اليومية بتركيا.',
      items: {
        type: Type.OBJECT,
        properties: {
          turkish: { type: Type.STRING, description: 'الجملة باللغة التركية.' },
          arabic: { type: Type.STRING, description: 'ترجمة الجملة إلى العربية.' },
        },
        required: ['turkish', 'arabic'],
      },
    },
    relatedWords: {
      type: Type.ARRAY,
      description: 'قائمة بـ 3 إلى 5 كلمات أو أفعال تركية ذات صلة بالكلمة المدخلة، مع ترجمتها للعربية.',
      items: {
        type: Type.OBJECT,
        properties: {
          turkish: { type: Type.STRING, description: 'الكلمة التركية ذات الصلة.' },
          arabic: { type: Type.STRING, description: 'ترجمة الكلمة إلى العربية.' },
        },
        required: ['turkish', 'arabic'],
      },
    },
  },
  required: ['partOfSpeech', 'translation', 'explanation', 'usageCases', 'examples', 'relatedWords'],
};

const handleApiError = (err: any, defaultMessage: string) => {
  console.error("API Error:", err);
  if (err?.message?.includes("429") || err?.message?.includes("RESOURCE_EXHAUSTED")) {
    throw new Error("QUOTA_EXCEEDED");
  }
  throw new Error(defaultMessage);
};

export const generateImageForWord = async (word: string, translation: string, explanation: string): Promise<string> => {
  const prompt = `A high-quality, realistic photograph that visually represents the meaning of this concept: "${explanation}". This is the explanation for the Turkish word '${word}', which translates to '${translation}'. The image should focus on the core meaning and the feeling the concept evokes, avoiding any text or labels.`;
  
  try {
    const response = await ai.models.generateContent({
      model: imageModel,
      contents: { parts: [{ text: prompt }] },
    });

    const parts = response.candidates?.[0]?.content?.parts || [];
    for (const part of parts) {
      if (part.inlineData) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
    
    throw new Error("لم يتمكن الذكاء الاصطناعي من توليد صورة.");
  } catch (err) {
    return handleApiError(err, "لم يتمكن الذكاء الاصطناعي من توليد صورة.");
  }
};

export const analyzeWordText = async (word: string): Promise<TextAnalysisResult> => {
    const prompt = `قم بتحليل الكلمة التركية التالية: "${word}". قدم الإجابة باللغة العربية فقط.`;
    try {
        const response = await ai.models.generateContent({
            model: textModel,
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: analysisSchema,
                temperature: 0.2,
            },
        });

        const jsonText = response.text.trim();
        return JSON.parse(jsonText) as TextAnalysisResult;
    } catch (err: any) {
        if (err instanceof SyntaxError) {
             throw new Error("فشل تحليل استجابة الذكاء الاصطناعي. حاول مرة أخرى.");
        }
        return handleApiError(err, "فشل تحليل استجابة الذكاء الاصطناعي. حاول مرة أخرى.");
    }
};

export const generateSpeech = async (text: string, options?: { slow?: boolean }): Promise<string> => {
    try {
        const response = await ai.models.generateContent({
            model: ttsModel,
            contents: [{ parts: [{ text }] }],
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { 
                            voiceName: options?.slow ? 'Puck' : 'Kore' 
                        },
                    },
                },
            },
        });

        const parts = response.candidates?.[0]?.content?.parts || [];
        for (const part of parts) {
            if (part.inlineData && part.inlineData.data) {
                return part.inlineData.data;
            }
        }
        throw new Error("فشل توليد الصوت.");
    } catch (err) {
        return handleApiError(err, "فشل توليد الصوت.");
    }
};
