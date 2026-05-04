
export interface Example {
  turkish: string;
  arabic: string;
  imageUrl?: string;
}

export interface RelatedWord {
  turkish: string;
  arabic: string;
}

export interface TextAnalysisResult {
  partOfSpeech: string;
  translation: string;
  explanation: string;
  usageCases: string[];
  examples: Example[];
  relatedWords: RelatedWord[];
}

export interface AppResult extends TextAnalysisResult {
  imageUrl: string;
}
