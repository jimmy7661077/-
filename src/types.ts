export type InputMode = "upload" | "camera" | "sample";

export type VoiceId = "Kore" | "Puck" | "Charon" | "Zephyr";

export type NarratorStyle =
  | "naturalist"
  | "monologue"
  | "storybook"
  | "poetic"
  | "critic";

export interface NarratorStyleOption {
  id: NarratorStyle;
  label: string;
  tagline: string;
}

export interface VoiceOption {
  id: VoiceId;
  label: string;
  tone: string;
}

export interface HotspotPin {
  id: string;
  label: string;
  description: string;
  x: number;
  y: number;
}

export interface RecognitionResult {
  title: string;
  englishName: string;
  category: string;
  spokenSummary: string;
  soundscape: string;
  funFact: string;
  hotspots: HotspotPin[];
  followUpSuggestions: string[];
}

export interface QaEntry {
  id: string;
  question: string;
  answer: string;
  createdAt: number;
}

export interface HistoryItem {
  id: string;
  thumbnailDataUrl: string;
  result: RecognitionResult;
  narratorStyle: NarratorStyle;
  paletteColors: string[];
  createdAt: number;
}

export interface SampleSpecimen {
  id: string;
  title: string;
  category: string;
  imageUrl: string;
  hint: string;
}

export interface PreparedImage {
  dataUrl: string;
  base64: string;
  mimeType: string;
  width: number;
  height: number;
  sourceLabel: string;
  paletteColors: string[];
}
