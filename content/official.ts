import type { Question, QuizDefinition, QuizType } from "@/lib/schema";

/** 運営が公開する公式診断 */

type Rel = { sec: string; opp: string };

/** 主タイプ +3、近いタイプ +1、正反対のタイプ −2、ほかは 0 を、全タイプについて作る */
function pts(types: QuizType[], rel: Record<string, Rel>, main: string, weight = 3): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of types) out[t.id] = 0;
  out[main] = weight;
  out[rel[main].sec] = Math.round(weight / 3);
  out[rel[main].opp] = -Math.round((weight * 2) / 3);
  return out;
}

function build(opts: {
  title: string;
  description: string;
  types: QuizType[];
  rel: Record<string, Rel>;
  likerts: [string, string][];
  choices: [string, [string, string][]][];
}): QuizDefinition {
  const { types, rel } = opts;
  const questions: Question[] = [];
  const likerts = opts.likerts.map(([main, text], i) => ({
    id: `l${i + 1}`,
    kind: "likert" as const,
    text,
    points: pts(types, rel, main),
  }));
  const choices = opts.choices.map(([text, options], i) => ({
    id: `c${i + 1}`,
    kind: "choice" as const,
    text,
    options: options.map(([main, label], j) => ({ id: String.fromCharCode(97 + j), label, points: pts(types, rel, main) })),
  }));
  // 5段階と選択肢を交互に並べる
  for (let i = 0; i < Math.max(likerts.length, choices.length); i++) {
    if (likerts[i]) questions.push(likerts[i]);
    if (choices[i]) questions.push(choices[i]);
  }
  return {
    version: 1,
    title: opts.title,
    description: opts.description,
    types,
    questions,
    settings: { standardize: true, balance: true, tieRule: "first" },
  };
}

// ---------------------------------------------------------------------------

const animal = build({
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
  ],
  choices: [
    [
      "休みの日、いちばん自分らしい過ごし方は?",
      [
        ["lion", "自分で企画して、仲間を集める"],
        ["dog", "友だちや家族の用事に付き合う"],
        ["cat", "気の向くままに、ひとりで出かける"],
        ["owl", "本や映画にどっぷりひたる"],
        ["dolphin", "予定を入れて、いろんな人と会う"],
        ["hedgehog", "気心の知れた人と家でのんびり"],
      ],
    ],
    [
      "友だちと旅行の計画。あなたの役割は?",
      [
        ["lion", "行き先を決めて、みんなを引っぱる"],
        ["dog", "みんなの希望を聞いて回る"],
        ["cat", "自由行動の時間を確保する"],
        ["owl", "交通や宿を下調べする"],
        ["dolphin", "移動中の盛り上げ役"],
        ["hedgehog", "任されたことをきっちりこなす"],
      ],
    ],
    [
      "人からよく言われるのは?",
      [
        ["lion", "「頼りになる」"],
        ["dog", "「やさしいね」"],
        ["cat", "「つかみどころがない」"],
        ["owl", "「物知りだね」"],
        ["dolphin", "「一緒にいると楽しい」"],
        ["hedgehog", "「話すと意外とおもしろい」"],
      ],
    ],
    [
      "いちばん苦手なのは?",
      [
        ["lion", "いつまでも決まらない話し合い"],
        ["dog", "誰かが仲間外れになっている状況"],
        ["cat", "細かく管理されること"],
        ["owl", "思いつきだけで動くこと"],
        ["dolphin", "しんとした気まずい空気"],
        ["hedgehog", "大勢の前で目立つこと"],
      ],
    ],
    [
      "落ち込んだときは?",
      [
        ["lion", "次の目標を決めて切り替える"],
        ["dog", "信頼できる人に話を聞いてもらう"],
        ["cat", "とりあえず寝て忘れる"],
        ["owl", "なぜそうなったか考える"],
        ["dolphin", "友だちと騒いで忘れる"],
        ["hedgehog", "好きなものに囲まれてこもる"],
      ],
    ],
    [
      "理想の職場は?",
      [
        ["lion", "大きな仕事を任せてもらえる"],
        ["dog", "チームの仲がいい"],
        ["cat", "時間も場所も自由"],
        ["owl", "専門性をとことん深められる"],
        ["dolphin", "いろんな人と出会える"],
        ["hedgehog", "落ち着いた少人数"],
      ],
    ],
  ],
});

// ---------------------------------------------------------------------------

const manga = build({
  title: "漫画の登場人物にたとえると? キャラタイプ診断",
  description: "もしあなたが少年漫画の登場人物だったら、どんな役回り? 12の質問で診断します。",
  types: [
    {
      id: "hero",
      name: "熱血主人公",
      description:
        "「絶対にあきらめない!」\n\n考えるより先に体が動く、物語の中心人物。無茶もするけれど、そのまっすぐさに仲間が集まってくる。ピンチのときほど強くなるタイプ。\n\n相性がいいのは: 頼れる兄貴分・姉御肌",
    },
    {
      id: "rival",
      name: "クールなライバル",
      description:
        "「……別に、お前のためじゃない」\n\n口数は少なく、人前で努力は見せない。でも誰よりも負けず嫌いで、陰で黙々と鍛えている。素直になれないだけで、実は仲間思い。\n\n相性がいいのは: 謎多き実力者",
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
    {
      id: "mentor",
      name: "頼れる兄貴分・姉御肌",
      description:
        "「ちゃんと食べてるか?」\n\n面倒見がよく、後輩や仲間から慕われる存在。誰かが困っていると放っておけず、いつも一歩前に立って守ろうとする。\n\n相性がいいのは: お調子者のムードメーカー",
    },
    {
      id: "mystery",
      name: "謎多き実力者",
      description:
        "「いずれ、わかる」\n\n多くを語らず、いつの間にか問題を片づけている。ひとりでいることを好み、本当の実力は誰も知らない。正体が明かされる回は、いつも人気。\n\n相性がいいのは: 冷静な参謀",
    },
  ],
  rel: {
    hero: { sec: "moodmaker", opp: "strategist" },
    rival: { sec: "mystery", opp: "moodmaker" },
    strategist: { sec: "rival", opp: "hero" },
    moodmaker: { sec: "mentor", opp: "rival" },
    mentor: { sec: "hero", opp: "mystery" },
    mystery: { sec: "strategist", opp: "mentor" },
  },
  likerts: [
    ["hero", "できるかどうかより、やりたいかどうかで決める"],
    ["rival", "負けず嫌いで、人知れず努力している"],
    ["strategist", "何か起きたら、まず最悪のケースを考える"],
    ["moodmaker", "場が静かになると、何か言わずにいられない"],
    ["mentor", "後輩や年下の面倒を見るのが好きだ"],
    ["mystery", "自分のことは、あまり人に話さない"],
  ],
  choices: [
    [
      "仲間がピンチ! あなたは?",
      [
        ["hero", "考えるより先に飛び出す"],
        ["rival", "「仕方ないな」と言いつつ助けに行く"],
        ["strategist", "状況を見て、勝てる作戦を立てる"],
        ["moodmaker", "冗談でみんなの緊張をほぐす"],
        ["mentor", "「ここは任せろ」と前に立つ"],
        ["mystery", "気づけば先回りして片づけている"],
      ],
    ],
    [
      "あなたの口ぐせに近いのは?",
      [
        ["hero", "「やってみなきゃわからない!」"],
        ["rival", "「……別に」"],
        ["strategist", "「想定の範囲内」"],
        ["moodmaker", "「なんとかなるって!」"],
        ["mentor", "「困ったら言えよ」"],
        ["mystery", "「さあ、どうだろうね」"],
      ],
    ],
    [
      "修行するなら?",
      [
        ["hero", "強い相手にひたすら挑む"],
        ["rival", "ひとりで黙々と鍛える"],
        ["strategist", "相手の弱点を研究する"],
        ["moodmaker", "仲間とわいわい特訓する"],
        ["mentor", "後輩に教えながら自分も鍛える"],
        ["mystery", "誰も知らない場所で技を磨く"],
      ],
    ],
    [
      "チームでの立ち位置は?",
      [
        ["hero", "真ん中で引っぱる"],
        ["rival", "少し離れて、でも結果は出す"],
        ["strategist", "後ろから全体を見る"],
        ["moodmaker", "空気をあたためる"],
        ["mentor", "みんなを支える土台"],
        ["mystery", "必要なときだけ現れる"],
      ],
    ],
    [
      "漫画でいちばん好きな場面は?",
      [
        ["hero", "主人公が逆転する場面"],
        ["rival", "宿敵どうしの決着"],
        ["strategist", "伏線が一気に回収される場面"],
        ["moodmaker", "仲間とのにぎやかな日常回"],
        ["mentor", "師匠が弟子を送り出す場面"],
        ["mystery", "正体が明かされる場面"],
      ],
    ],
    [
      "いちばん苦手なのは?",
      [
        ["hero", "じっと待つこと"],
        ["rival", "人に頭を下げること"],
        ["strategist", "行き当たりばったり"],
        ["moodmaker", "ひとりきりの時間"],
        ["mentor", "困っている人を見過ごすこと"],
        ["mystery", "根掘り葉掘り聞かれること"],
      ],
    ],
  ],
});

// ---------------------------------------------------------------------------

const rpg = build({
  title: "異世界に転生したら? RPG職業診断",
  description: "剣と魔法の世界に生まれ変わったら、あなたの職業は何? 12の質問で診断します。",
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
        "知識こそが最強の武器。\n\n古い書物を読み解き、誰も知らない仕組みを理解するのが好き。普段は静かだが、ここぞという場面で大技を決める。\n\n相性がいいのは: 勇者",
    },
    {
      id: "healer",
      name: "僧侶",
      description:
        "パーティの命綱。\n\n仲間の小さな変化にすぐ気づき、そっと手を差し伸べる。争いを好まないけれど、守るべきものがあるときは誰より強い。\n\n相性がいいのは: 吟遊詩人",
    },
    {
      id: "thief",
      name: "盗賊",
      description:
        "抜け道と近道のプロ。\n\n身軽で、ルールにしばられない自由人。誰も気づかない隠し通路や宝箱を見つけ出す。ちょっとずるいけれど、いざというときは仲間を裏切らない。\n\n相性がいいのは: 商人",
    },
    {
      id: "merchant",
      name: "商人",
      description:
        "冒険を支える、現実派の切れ者。\n\nお金と物資のやりくりが得意で、どんな状況でも損をしない道を見つける。パーティが飢えずにすんでいるのは、たいていこの人のおかげ。\n\n相性がいいのは: 魔法使い",
    },
    {
      id: "bard",
      name: "吟遊詩人",
      description:
        "旅の物語を歌にする、感性の人。\n\nどこの町でもすぐに人気者になり、酒場の噂話から重要な手がかりを拾ってくる。退屈が何より嫌いで、毎日に彩りを求める。\n\n相性がいいのは: 盗賊",
    },
  ],
  rel: {
    brave: { sec: "healer", opp: "thief" },
    mage: { sec: "brave", opp: "bard" },
    healer: { sec: "bard", opp: "merchant" },
    thief: { sec: "merchant", opp: "brave" },
    merchant: { sec: "mage", opp: "healer" },
    bard: { sec: "thief", opp: "mage" },
  },
  likerts: [
    ["brave", "困難には、まっすぐ立ち向かうほうだ"],
    ["mage", "ひとつのことを深く学ぶのが好きだ"],
    ["healer", "自分のことより、人の体調や気分が気になる"],
    ["thief", "ルールの抜け道を見つけるのが得意だ"],
    ["merchant", "買いものでは、損をしないかよく考える"],
    ["bard", "歌や絵、文章で気持ちを表すのが好きだ"],
  ],
  choices: [
    [
      "冒険にひとつだけ持っていくなら?",
      [
        ["brave", "使い慣れた剣"],
        ["mage", "分厚い魔導書"],
        ["healer", "薬草と包帯"],
        ["thief", "合鍵の束"],
        ["merchant", "金貨の詰まった袋"],
        ["bard", "古びた竪琴"],
      ],
    ],
    [
      "パーティで任されたい仕事は?",
      [
        ["brave", "先頭に立って道を切り開く"],
        ["mage", "謎解きや仕掛けの解読"],
        ["healer", "仲間の手当てと見守り"],
        ["thief", "偵察と宝探し"],
        ["merchant", "お金と物資のやりくり"],
        ["bard", "町の人から情報を聞き出す"],
      ],
    ],
    [
      "ダンジョンの分かれ道。どっちへ行く?",
      [
        ["brave", "強そうな気配のするほう"],
        ["mage", "古文書の記述と合うほう"],
        ["healer", "仲間が疲れずにすむほう"],
        ["thief", "どちらでもない、隠し通路"],
        ["merchant", "お宝がありそうなほう"],
        ["bard", "歌声が聞こえるほう"],
      ],
    ],
    [
      "冒険の報酬でほしいものは?",
      [
        ["brave", "人々からの感謝"],
        ["mage", "失われた知識"],
        ["healer", "仲間全員の無事"],
        ["thief", "伝説のお宝"],
        ["merchant", "自分の店"],
        ["bard", "語り継がれる物語"],
      ],
    ],
    [
      "宿屋での夜、何をしている?",
      [
        ["brave", "明日に備えて剣の手入れ"],
        ["mage", "ろうそくの明かりで読書"],
        ["healer", "仲間の傷の具合を確かめる"],
        ["thief", "こっそり夜の町を探検"],
        ["merchant", "帳簿をつける"],
        ["bard", "酒場で歌って人気者に"],
      ],
    ],
    [
      "いちばん苦手なのは?",
      [
        ["brave", "卑怯なやり方"],
        ["mage", "騒がしい場所"],
        ["healer", "争いごと"],
        ["thief", "決まりごとにしばられること"],
        ["merchant", "むだづかい"],
        ["bard", "変わりばえのしない毎日"],
      ],
    ],
  ],
});

// ---------------------------------------------------------------------------

const weather = build({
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
  ],
  choices: [
    [
      "好きな時間は?",
      [
        ["sunny", "晴れた日の朝"],
        ["rain", "雨音の聞こえる夜"],
        ["thunder", "何かが始まる直前"],
        ["rainbow", "夕焼けで空の色が変わるころ"],
        ["fog", "誰もいない早朝"],
        ["breeze", "昼下がりのひなたぼっこ"],
      ],
    ],
    [
      "友だちとけんか。そのあとは?",
      [
        ["sunny", "次の日には笑って話しかける"],
        ["rain", "しばらくひとりで反省する"],
        ["thunder", "その場で言いたいことを全部言う"],
        ["rainbow", "意外な方法で仲直りのきっかけを作る"],
        ["fog", "何事もなかったように距離をおく"],
        ["breeze", "そもそもけんかにならない"],
      ],
    ],
    [
      "あなたの部屋に近いのは?",
      [
        ["sunny", "明るくて、人を呼べる部屋"],
        ["rain", "好きな本や音楽に囲まれた部屋"],
        ["thunder", "やりかけのものが散らばった部屋"],
        ["rainbow", "好きな色や雑貨であふれた部屋"],
        ["fog", "ものが少なく、生活感のない部屋"],
        ["breeze", "観葉植物のある、風通しのいい部屋"],
      ],
    ],
    [
      "グループでの役割は?",
      [
        ["sunny", "みんなを明るくする"],
        ["rain", "人の気持ちに気づく"],
        ["thunder", "停滞した空気を変える"],
        ["rainbow", "誰も思いつかない案を出す"],
        ["fog", "一歩引いて全体を見ている"],
        ["breeze", "もめごとを丸くおさめる"],
      ],
    ],
    [
      "旅行に行くなら?",
      [
        ["sunny", "青い海のリゾート"],
        ["rain", "しっとりした古い町"],
        ["thunder", "絶叫マシンのある遊園地"],
        ["rainbow", "アートの島"],
        ["fog", "誰も知らない秘境"],
        ["breeze", "高原の避暑地"],
      ],
    ],
    [
      "言われてうれしいのは?",
      [
        ["sunny", "「元気をもらえる」"],
        ["rain", "「わかってくれてありがとう」"],
        ["thunder", "「行動力がすごい」"],
        ["rainbow", "「センスがいいね」"],
        ["fog", "「ミステリアスだね」"],
        ["breeze", "「一緒にいると落ち着く」"],
      ],
    ],
  ],
});

export const OFFICIAL_QUIZZES: { id: string; def: QuizDefinition }[] = [
  { id: "animal", def: animal },
  { id: "manga-chara", def: manga },
  { id: "rpg-job", def: rpg },
  { id: "weather", def: weather },
];
