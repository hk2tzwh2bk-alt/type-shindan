import type { QuizDefinition } from "./schema";

/** 動作確認とデモ用のサンプル診断。DBが無くても /q/[id] で回答できる */

const morning: QuizDefinition = {
  version: 1,
  title: "あなたの朝ごはんタイプ診断",
  description: "8つの質問に答えると、あなたの朝のすごし方に近いタイプがわかります。",
  types: [
    { id: "rice", name: "ごはんと味噌汁派", description: "朝はしっかり座って食べたい人。一日の調子は朝ごはんで決まると思っている。" },
    { id: "toast", name: "トースト派", description: "焼いている間にほかの支度ができる、段取りの人。バターは多めでもいい。" },
    { id: "coffee", name: "コーヒーだけ派", description: "朝はまだ胃が起きていない人。香りで目を覚まし、昼にしっかり食べる。" },
    { id: "skip", name: "二度寝派", description: "朝ごはんより5分の睡眠。食べるのはだいたい移動中。" },
  ],
  questions: [
    { id: "m1", kind: "likert", text: "朝起きてすぐにお腹が空いている", agreeTypeId: "rice", disagreeTypeId: "coffee", points: 3 },
    { id: "m2", kind: "likert", text: "目覚ましは2回以上止める", agreeTypeId: "skip", disagreeTypeId: "toast", points: 3 },
    { id: "m3", kind: "likert", text: "朝の支度は前の晩に済ませておく", agreeTypeId: "toast", disagreeTypeId: "skip", points: 3 },
    { id: "m4", kind: "likert", text: "温かい汁物があるとほっとする", agreeTypeId: "rice", disagreeTypeId: null, points: 2 },
    { id: "m5", kind: "likert", text: "朝は甘いものより苦いものがほしい", agreeTypeId: "coffee", disagreeTypeId: "toast", points: 2 },
    { id: "m6", kind: "likert", text: "家を出る時刻はいつもぎりぎりだ", agreeTypeId: "skip", disagreeTypeId: "rice", points: 3 },
    { id: "m7", kind: "likert", text: "朝ごはんの写真を撮ったことがある", agreeTypeId: "toast", disagreeTypeId: "coffee", points: 2 },
    { id: "m8", kind: "likert", text: "昼ごはんが一日でいちばん楽しみだ", agreeTypeId: "coffee", disagreeTypeId: null, points: 2 },
  ],
  settings: { standardize: true, balance: false, tieRule: "first" },
};

const weekend: QuizDefinition = {
  version: 1,
  title: "休日のすごし方タイプ診断",
  description: "選択肢と5段階の質問を組み合わせた診断です。休みの日のあなたを5つのタイプに分けます。",
  types: [
    { id: "out", name: "とりあえず外出タイプ", description: "予定がなくても外に出る。行き先は駅に着いてから決める。" },
    { id: "home", name: "家で完結タイプ", description: "家にいれば一日が満たされる。冷蔵庫の中身で献立を組める。" },
    { id: "plan", name: "計画どおりタイプ", description: "休みの前日にはもう予定表ができている。行列の待ち時間も調べ済み。" },
    { id: "friend", name: "誰かと一緒タイプ", description: "一人の休日は少しさみしい。誘うのも誘われるのも得意。" },
    { id: "craft", name: "黙々と作るタイプ", description: "料理、模型、編み物。手を動かしているうちに日が暮れる。" },
  ],
  questions: [
    {
      id: "w1",
      kind: "choice",
      text: "土曜の朝、最初にすることは?",
      options: [
        { id: "a", label: "天気を見て出かける先を考える", points: { out: 3 } },
        { id: "b", label: "もう一度布団に入る", points: { home: 3 } },
        { id: "c", label: "今日の予定を確認する", points: { plan: 3 } },
        { id: "d", label: "友だちに連絡する", points: { friend: 3 } },
      ],
    },
    {
      id: "w2",
      kind: "choice",
      text: "急に半日空いたら?",
      options: [
        { id: "a", label: "気になっていた店に行く", points: { out: 2, plan: -1 } },
        { id: "b", label: "作りかけのものを進める", points: { craft: 3 } },
        { id: "c", label: "誰か空いていないか聞く", points: { friend: 2 } },
        { id: "d", label: "ソファで映画を見る", points: { home: 2 } },
      ],
    },
    { id: "w3", kind: "likert", text: "旅行の行程表を作るのが好きだ", agreeTypeId: "plan", disagreeTypeId: "out", points: 3 },
    { id: "w4", kind: "likert", text: "一人で過ごす時間がないと疲れる", agreeTypeId: "craft", disagreeTypeId: "friend", points: 3 },
    { id: "w5", kind: "likert", text: "休日に一歩も外に出なくても平気だ", agreeTypeId: "home", disagreeTypeId: "out", points: 3 },
    {
      id: "w6",
      kind: "choice",
      text: "日曜の夜、満足感があるのは?",
      options: [
        { id: "a", label: "たくさん歩いた日", points: { out: 2 } },
        { id: "b", label: "何かが完成した日", points: { craft: 3 } },
        { id: "c", label: "予定をすべてこなした日", points: { plan: 2 } },
        { id: "d", label: "よく笑った日", points: { friend: 2 } },
        { id: "e", label: "よく眠れた日", points: { home: 2 } },
      ],
    },
    { id: "w7", kind: "likert", text: "道具や材料を買いそろえるのが楽しい", agreeTypeId: "craft", disagreeTypeId: null, points: 2 },
  ],
  settings: { standardize: true, balance: true, tieRule: "first" },
};

export const SAMPLES: Record<string, QuizDefinition> = {
  "sample-asagohan": morning,
  "sample-kyujitsu": weekend,
};
