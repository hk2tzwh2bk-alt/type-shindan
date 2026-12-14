import { z } from "zod";
import { THEME_IDS } from "./themes";

export const LIMITS = {
  minTypes: 2,
  maxTypes: 20,
  minQuestions: 1,
  maxQuestions: 50,
  minOptions: 2,
  maxOptions: 8,
  title: 60,
  description: 400,
  typeName: 40,
  typeDescription: 600,
  questionText: 200,
  optionLabel: 80,
  maxPoints: 100,
} as const;

const id = z.string().min(1).max(32);
const points = z.number().finite().min(-LIMITS.maxPoints).max(LIMITS.maxPoints);

export const QuizTypeSchema = z.object({
  id,
  name: z.string().trim().min(1, "タイプ名を入力してください").max(LIMITS.typeName),
  description: z.string().max(LIMITS.typeDescription),
  /** 結果に出す画像のURL */
  image: z.string().url().max(500).optional(),
});

/**
 * 5段階の質問。タイプごとに点数を持つ。
 * 「そう思う」で点数そのまま、「ややそう思う」で半分、「どちらでもない」で0、
 * 「ややそう思わない」で −半分、「そう思わない」で −点数 が入る。
 */
export const LikertQuestionSchema = z.object({
  id,
  kind: z.literal("likert"),
  text: z.string().trim().min(1, "質問文を入力してください").max(LIMITS.questionText),
  points: z.record(id, points),
});

export const ChoiceOptionSchema = z.object({
  id,
  label: z.string().trim().min(1, "選択肢を入力してください").max(LIMITS.optionLabel),
  points: z.record(id, points),
});

export const ChoiceQuestionSchema = z.object({
  id,
  kind: z.literal("choice"),
  text: z.string().trim().min(1, "質問文を入力してください").max(LIMITS.questionText),
  options: z.array(ChoiceOptionSchema).min(LIMITS.minOptions).max(LIMITS.maxOptions),
});

export const QuestionSchema = z.discriminatedUnion("kind", [LikertQuestionSchema, ChoiceQuestionSchema]);

const numRecord = z.record(id, z.number().finite());

export const CalibrationSchema = z.object({
  mean: numRecord,
  std: numRecord,
  bias: numRecord,
});

export const SettingsSchema = z.object({
  standardize: z.boolean(),
  balance: z.boolean(),
  tieRule: z.enum(["first", "showBoth"]),
  /** 編集画面で「かんたん点数設定」を使うか。判定には使わない */
  easyScoring: z.boolean().optional(),
});

export const QuizDefinitionSchema = z
  .object({
    version: z.literal(1),
    title: z.string().trim().min(1, "タイトルを入力してください").max(LIMITS.title),
    description: z.string().max(LIMITS.description),
    types: z.array(QuizTypeSchema).min(LIMITS.minTypes, "タイプは2つ以上必要です").max(LIMITS.maxTypes),
    questions: z.array(QuestionSchema).min(LIMITS.minQuestions, "質問は1つ以上必要です").max(LIMITS.maxQuestions),
    settings: SettingsSchema,
    /** デザイン。未指定はスタンダード */
    theme: z.enum(THEME_IDS).optional(),
    calibration: CalibrationSchema.optional(),
  })
  .superRefine((def, ctx) => {
    const typeIds = new Set<string>();
    def.types.forEach((t, i) => {
      if (typeIds.has(t.id)) ctx.addIssue({ code: "custom", path: ["types", i, "id"], message: "タイプIDが重複しています" });
      typeIds.add(t.id);
    });
    const qIds = new Set<string>();
    def.questions.forEach((q, qi) => {
      if (qIds.has(q.id)) ctx.addIssue({ code: "custom", path: ["questions", qi, "id"], message: "質問IDが重複しています" });
      qIds.add(q.id);
      const check = (tid: string, path: (string | number)[]) => {
        if (!typeIds.has(tid))
          ctx.addIssue({ code: "custom", path: ["questions", qi, ...path], message: "存在しないタイプを参照しています" });
      };
      if (q.kind === "likert") {
        Object.keys(q.points).forEach((tid) => check(tid, ["points", tid]));
      } else {
        const oIds = new Set<string>();
        q.options.forEach((o, oi) => {
          if (oIds.has(o.id))
            ctx.addIssue({ code: "custom", path: ["questions", qi, "options", oi, "id"], message: "選択肢IDが重複しています" });
          oIds.add(o.id);
          Object.keys(o.points).forEach((tid) => check(tid, ["options", oi, "points", tid]));
        });
      }
    });
  });

export type QuizType = z.infer<typeof QuizTypeSchema>;
export type LikertQuestion = z.infer<typeof LikertQuestionSchema>;
export type ChoiceQuestion = z.infer<typeof ChoiceQuestionSchema>;
export type ChoiceOption = z.infer<typeof ChoiceOptionSchema>;
export type Question = z.infer<typeof QuestionSchema>;
export type Calibration = z.infer<typeof CalibrationSchema>;
export type QuizSettings = z.infer<typeof SettingsSchema>;
export type QuizDefinition = z.infer<typeof QuizDefinitionSchema>;

/** 公開範囲。public = みんなの診断の一覧に載る、unlisted = URLを知っている人だけ、private = 非公開 */
export type Visibility = "public" | "unlisted" | "private";

/** 回答: likert は +2〜−2 の数値、choice は選択肢ID */
export type Answers = Record<string, number | string>;

export function firstIssueMessage(err: z.ZodError): string {
  const issue = err.issues[0];
  if (!issue) return "入力内容を確認してください";
  return issue.message;
}
