export interface Topic {
  id: string;
  name: string;
  path: string;
  keywords: string[];
  description: string;
  caption: string;
  images: string[];
  knowledge: string[];
  hasKnowledge: boolean;
}

export interface TopicsData {
  at: string;
  total: number;
  totalImages: number;
  totalKnowledge: number;
  topics: Topic[];
}

export interface KnowledgeResult {
  topic: string;
  title: string;
  excerpt: string;
}

export interface Analysis {
  topic: string;
  summary: string;
  keywords: string[];
  confidence: number;
  engine: string;
  relatedTopics: string[];
  knowledge?: KnowledgeResult[];
  answer?: string | null;
  outOfScope?: boolean;
  imageFilter?: string;
  answerOnly?: boolean;
  at: number;
}

export interface TranscriptLine {
  text: string;
  isFinal: boolean;
  confidence: number;
  at: number;
  analyzed?: boolean;
}
