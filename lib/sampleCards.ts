import { SAMPLES } from "./samples";
import type { CardData } from "@/components/QuizCard";

export const SAMPLE_CARDS: CardData[] = Object.entries(SAMPLES).map(([id, s]) => ({
  id,
  title: s.title,
  description: s.description,
  typeCount: s.types.length,
  questionCount: s.questions.length,
}));
