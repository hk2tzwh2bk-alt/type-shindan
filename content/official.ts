import type { ThemeId } from "@/lib/themes";
import type { Question, QuizDefinition, QuizType } from "@/lib/schema";

/** 運営が公開する公式診断 */

type Rel = { sec: string; opp: string };

/** 主タイプ +weight、近いタイプ +1、正反対のタイプ −2、ほかは 0 を、全タイプについて作る */
function pts(types: QuizType[], rel: Record<string, Rel>, main: string, weight = 3): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of types) out[t.id] = 0;
  out[main] = weight;
  out[rel[main].sec] = 1;
  out[rel[main].opp] = -2;
  return out;
}

/** 選択肢の質問は、同点が出にくいよう質問ごとに主タイプの点数を変える */
const CHOICE_WEIGHTS = [3, 4, 2.5, 3.5, 2, 4.5, 3, 2.5, 4, 3.5];

function build(opts: {
  title: string;
  description: string;
  theme: ThemeId;
  types: QuizType[];
  rel: Record<string, Rel>;
  likerts?: [string, string][];
  choices?: [string, [string, string][]][];
}): QuizDefinition {
  const { types, rel } = opts;
  const likerts: Question[] = (opts.likerts ?? []).map(([main, text], i) => ({
    id: `l${i + 1}`,
    kind: "likert" as const,
    text,
    points: pts(types, rel, main),
  }));
  const choices: Question[] = (opts.choices ?? []).map(([text, options], i) => ({
    id: `c${i + 1}`,
    kind: "choice" as const,
    text,
    options: options.map(([main, label], j) => ({
      id: String.fromCharCode(97 + j),
      label,
      points: pts(types, rel, main, CHOICE_WEIGHTS[i % CHOICE_WEIGHTS.length]),
    })),
  }));
  const questions = [...likerts, ...choices];
  return {
    version: 1,
    title: opts.title,
    description: opts.description,
    theme: opts.theme,
    types,
    questions,
    settings: { standardize: true, balance: true, tieRule: "first" },
  };
}

// ---------------------------------------------------------------------------

const animal = build({
  theme: "pop",
  title: "あなたを動物にたとえると? 動物タイプ診断",
  description: "12の質問に答えると、あなたの性格にいちばん近い動物がわかります。",
  types: [
    {
      id: "lion",
      name: "ライオン",
      description:
        "群れを率いる、生まれながらのリーダー。\n\n堂々としていて、いざというときに頼られる存在。決断が早く、一度決めたら最後までやり抜く。そのぶん弱みを見せるのは少し苦手。\n\n相性がいいのは: イルカ",
    },
    {
      id: "dog",
      name: "イヌ",
      description:
        "まっすぐで、人を大切にする誠実な人。\n\n仲間の喜びを自分のことのように喜べる。頼まれると断れず、気づけばみんなの支えになっている。ときには自分の気持ちも優先してあげて。\n\n相性がいいのは: ハリネズミ",
    },
    {
      id: "cat",
      name: "ネコ",
      description:
        "気まぐれで自由、でも憎めない人。\n\n自分のペースを何より大事にし、群れなくても平気。そっけなく見えて、気を許した相手にはとことん甘える。そのギャップに惹かれる人は多い。\n\n相性がいいのは: フクロウ",
    },
    {
      id: "owl",
      name: "フクロウ",
      description:
        "静かに世界を観察する、物知りな人。\n\n口数は多くないけれど、話すと深い。調べものや考えごとが好きで、困ったときに知恵を借りに来る人が絶えない。\n\n相性がいいのは: ネコ",
    },
    {
      id: "dolphin",
      name: "イルカ",
      description:
        "いるだけで場が明るくなる、人気者。\n\n誰とでもすぐ仲良くなれて、遊びも仕事も楽しくしてしまう。にぎやかに見えて、実は周りの空気をよく読んでいる。\n\n相性がいいのは: ライオン",
    },
    {
      id: "hedgehog",
      name: "ハリネズミ",
      description:
        "人見知りだけど、心を開くとあたたかい人。\n\n最初はトゲで身を守っているけれど、仲良くなると驚くほど面白くてやさしい。少人数でじっくり付き合う関係を大切にする。\n\n相性がいいのは: イヌ",
    },
  ],
  rel: {
    lion: { sec: "dolphin", opp: "hedgehog" },
    dog: { sec: "hedgehog", opp: "cat" },
    cat: { sec: "owl", opp: "dog" },
    owl: { sec: "cat", opp: "dolphin" },
    dolphin: { sec: "dog", opp: "owl" },
    hedgehog: { sec: "owl", opp: "lion" },
  },
  likerts: [
    ["lion", "グループでは、気づくとまとめ役になっている"],
    ["dog", "頼まれごとは、断るより引き受けてしまう"],
    ["cat", "誘われても、気分が乗らなければ断れる"],
    ["owl", "何かを決める前に、とことん調べる"],
    ["dolphin", "初対面の人とも、すぐに打ち解けられる"],
    ["hedgehog", "親しい人以外には、なかなか本音を見せない"],
    ["lion", "人前に立つのは苦にならない"],
    ["dog", "友だちの誕生日は忘れない"],
    ["cat", "ひとりで行動するほうが気楽だ"],
    ["owl", "にぎやかな場所より、静かな場所が落ち着く"],
    ["dolphin", "予定のない休日は、誰かを誘いたくなる"],
    ["hedgehog", "大勢の飲み会より、少人数で話すほうが好きだ"],
  ],
});

// ---------------------------------------------------------------------------

const manga = build({
  theme: "mono",
  title: "漫画の登場人物にたとえると? キャラタイプ診断",
  description: "もしあなたが少年漫画の登場人物だったら、どんな役回り? 10の質問で診断します。",
  types: [
    {
      id: "hero",
      name: "熱血主人公",
      description:
        "「絶対にあきらめない!」\n\n考えるより先に体が動く、物語の中心人物。無茶もするけれど、そのまっすぐさに仲間が集まってくる。ピンチのときほど強くなるタイプ。\n\n相性がいいのは: お調子者のムードメーカー",
    },
    {
      id: "rival",
      name: "クールなライバル",
      description:
        "「……別に、お前のためじゃない」\n\n口数は少なく、人前で努力は見せない。でも誰よりも負けず嫌いで、陰で黙々と鍛えている。素直になれないだけで、実は仲間思い。\n\n相性がいいのは: 冷静な参謀",
    },
    {
      id: "strategist",
      name: "冷静な参謀",
      description:
        "「ここまで、すべて計算どおり」\n\n一歩引いて全体を見渡し、勝ち筋を考える頭脳派。感情に流されず、最悪の事態まで想定している。チームに一人いると、とても心強い。\n\n相性がいいのは: クールなライバル",
    },
    {
      id: "moodmaker",
      name: "お調子者のムードメーカー",
      description:
        "「まあまあ、なんとかなるって!」\n\n重い空気を冗談で吹き飛ばす、チームの太陽。ふざけているように見えて、仲間の不安にいちばん早く気づいている。いざというときの一言が熱い。\n\n相性がいいのは: 熱血主人公",
    },
  ],
  rel: {
    hero: { sec: "moodmaker", opp: "strategist" },
    rival: { sec: "strategist", opp: "moodmaker" },
    strategist: { sec: "rival", opp: "hero" },
    moodmaker: { sec: "hero", opp: "rival" },
  },
  choices: [
    [
      "仲間がピンチ! あなたは?",
      [
        ["hero", "考えるより先に飛び出す"],
        ["rival", "「仕方ないな」と言いつつ助けに行く"],
        ["strategist", "状況を見て、勝てる作戦を立てる"],
        ["moodmaker", "冗談でみんなの緊張をほぐす"],
      ],
    ],
    [
      "あなたの口ぐせに近いのは?",
      [
        ["hero", "「やってみなきゃわからない!」"],
        ["rival", "「……別に」"],
        ["strategist", "「想定の範囲内」"],
        ["moodmaker", "「なんとかなるって!」"],
      ],
    ],
    [
      "修行するなら?",
      [
        ["hero", "強い相手にひたすら挑む"],
        ["rival", "ひとりで黙々と鍛える"],
        ["strategist", "相手の弱点を研究する"],
        ["moodmaker", "仲間とわいわい特訓する"],
      ],
    ],
    [
      "チームでの立ち位置は?",
      [
        ["hero", "真ん中で引っぱる"],
        ["rival", "少し離れて、でも結果は出す"],
        ["strategist", "後ろから全体を見る"],
        ["moodmaker", "空気をあたためる"],
      ],
    ],
    [
      "テストの前日、あなたは?",
      [
        ["hero", "一夜漬けで全力を出す"],
        ["rival", "普段からやっているので、いつもどおり"],
        ["strategist", "出そうなところを予想して絞る"],
        ["moodmaker", "友だちと勉強会。結局しゃべっている"],
      ],
    ],
    [
      "負けたときは?",
      [
        ["hero", "「次は勝つ!」と燃える"],
        ["rival", "何も言わずに練習を増やす"],
        ["strategist", "負けた理由を分析する"],
        ["moodmaker", "笑って場をなごませる"],
      ],
    ],
    [
      "必殺技に名前をつけるなら?",
      [
        ["hero", "叫びたくなる熱い名前"],
        ["rival", "短くてかっこいい名前"],
        ["strategist", "意味が込められた名前"],
        ["moodmaker", "ちょっとふざけた名前"],
      ],
    ],
    [
      "漫画でいちばん好きな場面は?",
      [
        ["hero", "主人公が逆転する場面"],
        ["rival", "宿敵どうしの決着"],
        ["strategist", "伏線が一気に回収される場面"],
        ["moodmaker", "仲間とのにぎやかな日常回"],
      ],
    ],
    [
      "仲間になるきっかけは?",
      [
        ["hero", "自分から「仲間になれ!」と誘う"],
        ["rival", "何度も戦ううちに認め合う"],
        ["strategist", "目的が同じだから手を組む"],
        ["moodmaker", "気づいたら一緒にいた"],
      ],
    ],
    [
      "いちばん苦手なのは?",
      [
        ["hero", "じっと待つこと"],
        ["rival", "人に頭を下げること"],
        ["strategist", "行き当たりばったり"],
        ["moodmaker", "ひとりきりの時間"],
      ],
    ],
  ],
});

// ---------------------------------------------------------------------------

const rpg = build({
  theme: "night",
  title: "異世界に転生したら? RPG職業診断",
  description: "剣と魔法の世界に生まれ変わったら、あなたの職業は何? 10の質問で診断します。",
  types: [
    {
      id: "brave",
      name: "勇者",
      description:
        "困難から逃げない、正義のど真ん中。\n\n強敵にもまっすぐ立ち向かい、背中で仲間を引っぱる。卑怯なことが大嫌いで、損をしてでも筋を通す。気づけば町の人みんなに頼られている。\n\n相性がいいのは: 僧侶",
    },
    {
      id: "mage",
      name: "魔法使い",
      description:
        "知識こそが最強の武器。\n\n古い書物を読み解き、誰も知らない仕組みを理解するのが好き。普段は静かだが、ここぞという場面で大技を決める。\n\n相性がいいのは: 盗賊",
    },
    {
      id: "healer",
      name: "僧侶",
      description:
        "パーティの命綱。\n\n仲間の小さな変化にすぐ気づき、そっと手を差し伸べる。争いを好まないけれど、守るべきものがあるときは誰より強い。\n\n相性がいいのは: 勇者",
    },
    {
      id: "thief",
      name: "盗賊",
      description:
        "抜け道と近道のプロ。\n\n身軽で、ルールにしばられない自由人。誰も気づかない隠し通路や宝箱を見つけ出す。ちょっとずるいけれど、いざというときは仲間を裏切らない。\n\n相性がいいのは: 魔法使い",
    },
  ],
  rel: {
    brave: { sec: "healer", opp: "thief" },
    mage: { sec: "thief", opp: "healer" },
    healer: { sec: "brave", opp: "mage" },
    thief: { sec: "mage", opp: "brave" },
  },
  choices: [
    [
      "冒険にひとつだけ持っていくなら?",
      [
        ["brave", "使い慣れた剣"],
        ["mage", "分厚い魔導書"],
        ["healer", "薬草と包帯"],
        ["thief", "合鍵の束"],
      ],
    ],
    [
      "パーティで任されたい仕事は?",
      [
        ["brave", "先頭に立って道を切り開く"],
        ["mage", "謎解きや仕掛けの解読"],
        ["healer", "仲間の手当てと見守り"],
        ["thief", "偵察と宝探し"],
      ],
    ],
    [
      "ダンジョンの分かれ道。どっちへ行く?",
      [
        ["brave", "強そうな気配のするほう"],
        ["mage", "古文書の記述と合うほう"],
        ["healer", "仲間が疲れずにすむほう"],
        ["thief", "どちらでもない、隠し通路"],
      ],
    ],
    [
      "ボスの前で作戦会議。あなたの意見は?",
      [
        ["brave", "正面から行こう"],
        ["mage", "弱点の属性を突こう"],
        ["healer", "まず回復を整えよう"],
        ["thief", "裏から回りこもう"],
      ],
    ],
    [
      "冒険の報酬でほしいものは?",
      [
        ["brave", "人々からの感謝"],
        ["mage", "失われた知識"],
        ["healer", "仲間全員の無事"],
        ["thief", "伝説のお宝"],
      ],
    ],
    [
      "宿屋での夜、何をしている?",
      [
        ["brave", "明日に備えて剣の手入れ"],
        ["mage", "ろうそくの明かりで読書"],
        ["healer", "仲間の傷の具合を確かめる"],
        ["thief", "こっそり夜の町を探検"],
      ],
    ],
    [
      "町で困っている人を見かけたら?",
      [
        ["brave", "すぐに声をかけて助ける"],
        ["mage", "原因を調べて解決策を考える"],
        ["healer", "まずは話を聞いて寄り添う"],
        ["thief", "こっそり手を回して解決しておく"],
      ],
    ],
    [
      "ほしい能力は?",
      [
        ["brave", "どんな敵にも負けない力"],
        ["mage", "あらゆることを知る力"],
        ["healer", "どんな傷も治す力"],
        ["thief", "誰にも見つからない身のこなし"],
      ],
    ],
    [
      "いちばん苦手なのは?",
      [
        ["brave", "卑怯なやり方"],
        ["mage", "騒がしい場所"],
        ["healer", "争いごと"],
        ["thief", "決まりごとにしばられること"],
      ],
    ],
    [
      "冒険が終わったら?",
      [
        ["brave", "次に困っている町へ向かう"],
        ["mage", "研究に没頭する"],
        ["healer", "故郷で人々の役に立つ"],
        ["thief", "また新しいお宝を探しに行く"],
      ],
    ],
  ],
});

// ---------------------------------------------------------------------------

const weather = build({
  theme: "pastel",
  title: "あなたを天気にたとえると? お天気タイプ診断",
  description: "晴れ、雨、雷、虹。あなたの性格はどんな空模様? 12の質問で診断します。",
  types: [
    {
      id: "sunny",
      name: "快晴",
      description:
        "雲ひとつない、まぶしい人。\n\nいつも明るく、そばにいる人まで元気にしてしまう。落ち込んでも立ち直りが早く、次の日にはけろっとしている。\n\n相性がいいのは: 虹",
    },
    {
      id: "rain",
      name: "しとしと雨",
      description:
        "静かで、心のこまやかな人。\n\n人の気持ちの変化にいち早く気づき、そっと寄り添える。ひとりの時間を大切にし、その中で感性を育てている。\n\n相性がいいのは: そよ風",
    },
    {
      id: "thunder",
      name: "雷",
      description:
        "一瞬で空気を変える、エネルギーのかたまり。\n\n思い立ったらすぐ行動し、周りを巻き込んで物事を動かす。感情表現がストレートで、裏表がないところが魅力。\n\n相性がいいのは: 快晴",
    },
    {
      id: "rainbow",
      name: "虹",
      description:
        "見た人を驚かせる、個性のかたまり。\n\n人と同じことがつまらなく、いつも自分だけの見方を探している。ひらめきとセンスで、ありふれた日常を色鮮やかにする。\n\n相性がいいのは: 雷",
    },
    {
      id: "fog",
      name: "霧",
      description:
        "つかみどころのない、ミステリアスな人。\n\n本心をなかなか見せず、何を考えているのか気になる存在。一歩引いた場所から、物事を冷静に見ている。\n\n相性がいいのは: しとしと雨",
    },
    {
      id: "breeze",
      name: "そよ風",
      description:
        "一緒にいるとほっとする、穏やかな人。\n\nめったに怒らず、もめごとを自然と丸くおさめてしまう。自分では気づいていないけれど、周りから深く信頼されている。\n\n相性がいいのは: 霧",
    },
  ],
  rel: {
    sunny: { sec: "rainbow", opp: "fog" },
    rain: { sec: "fog", opp: "thunder" },
    thunder: { sec: "sunny", opp: "breeze" },
    rainbow: { sec: "thunder", opp: "rain" },
    fog: { sec: "rain", opp: "sunny" },
    breeze: { sec: "rain", opp: "thunder" },
  },
  likerts: [
    ["sunny", "「いつも笑顔だね」と言われる"],
    ["rain", "人の何気ない一言を、あとまで気にしてしまう"],
    ["thunder", "思い立ったら、すぐ行動しないと気が済まない"],
    ["rainbow", "人と同じでは、つまらないと感じる"],
    ["fog", "「何を考えているかわからない」と言われたことがある"],
    ["breeze", "めったに怒らない"],
    ["sunny", "嫌なことがあっても、寝れば忘れる"],
    ["rain", "ひとりで物思いにふける時間が好きだ"],
    ["thunder", "感情がすぐ顔に出る"],
    ["rainbow", "服や持ち物には、自分なりのこだわりがある"],
    ["fog", "自分の本心は、あまり人に話さない"],
    ["breeze", "もめごとがあると、間に入っておさめることが多い"],
  ],
});

// ---------------------------------------------------------------------------

const yokai = build({
  theme: "wa",
  title: "あなたを妖怪にたとえると? 妖怪タイプ診断",
  description: "日本の昔話や言い伝えに登場する妖怪たち。あなたの性格にいちばん近いのはどれ? 12の質問で診断します。",
  types: [
    {
      id: "tengu",
      name: "天狗",
      description:
        "山に住み、空を自在に飛ぶ誇り高き妖怪。\n\n自分の考えに自信を持ち、人の上に立つことを恐れない。技を磨くことに熱心で、認めた相手にはとことん面倒見がいい。ただ、鼻が高くなりすぎないようにご用心。\n\n相性がいいのは: 九尾の狐",
    },
    {
      id: "kappa",
      name: "河童",
      description:
        "川に住む、いたずら好きの人気者。\n\n遊ぶことが大好きで、ちょっとした冗談で周りを笑わせる。人懐っこく、一度仲良くなった相手との約束はきちんと守る義理堅さも持っている。\n\n相性がいいのは: 鬼",
    },
    {
      id: "oni",
      name: "鬼",
      description:
        "見た目はこわいが、情に厚い力持ち。\n\n感情をまっすぐ表に出し、怒るときも喜ぶときも全力。仲間のためなら損な役回りも引き受ける、頼れる兄貴分・姉御肌。\n\n相性がいいのは: 天狗",
    },
    {
      id: "kitsune",
      name: "九尾の狐",
      description:
        "長い年月を生きた、賢くて美しい妖狐。\n\n相手の考えを先読みし、物事を思いどおりに運ぶ知恵者。本当の姿を見せるのはごく一部の人だけで、そのミステリアスさに惹かれる人が多い。\n\n相性がいいのは: 雪女",
    },
    {
      id: "yukionna",
      name: "雪女",
      description:
        "雪の夜に現れる、静かで美しい妖怪。\n\n第一印象はクールで近寄りがたいが、心の中はとても繊細で一途。一度心を許した相手には、深い愛情を注ぐ。\n\n相性がいいのは: 座敷わらし",
    },
    {
      id: "zashiki",
      name: "座敷わらし",
      description:
        "住みついた家に幸せを運ぶ、小さな妖怪。\n\nいるだけで周りがなごみ、なぜか物事がうまくいく。のんびりしていて争いを好まず、居心地のいい場所を見つけるのが得意。\n\n相性がいいのは: 河童",
    },
  ],
  rel: {
    tengu: { sec: "kitsune", opp: "zashiki" },
    kitsune: { sec: "yukionna", opp: "oni" },
    yukionna: { sec: "zashiki", opp: "kappa" },
    zashiki: { sec: "kappa", opp: "tengu" },
    kappa: { sec: "oni", opp: "yukionna" },
    oni: { sec: "tengu", opp: "kitsune" },
  },
  likerts: [
    ["tengu", "自分の考えには自信があるほうだ"],
    ["kappa", "人をちょっと驚かせたり、笑わせたりするのが好きだ"],
    ["oni", "仲間のためなら、損な役回りも引き受ける"],
    ["kitsune", "相手の考えを先読みするのが得意だ"],
    ["yukionna", "第一印象は「クール」と言われることが多い"],
    ["zashiki", "「そばにいると落ち着く」と言われる"],
    ["tengu", "人に指図されるより、自分で決めたい"],
    ["kappa", "遊びの誘いは、まず断らない"],
    ["oni", "喜怒哀楽がすぐ顔に出る"],
    ["kitsune", "本当の自分を見せるのは、ごく一部の人だけだ"],
    ["yukionna", "一度好きになったら、とことん一途だ"],
    ["zashiki", "家でのんびり過ごす時間がいちばん好きだ"],
  ],
});

export const OFFICIAL_QUIZZES: { id: string; def: QuizDefinition }[] = [
  { id: "animal", def: animal },
  { id: "manga-chara", def: manga },
  { id: "rpg-job", def: rpg },
  { id: "weather", def: weather },
  { id: "yokai", def: yokai },
];
