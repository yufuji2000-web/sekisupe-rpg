'use strict';

/* =========================================================
 * セキスペ・インシデントRPG（第1段階）
 * 数値はすべて設計書「パラメータ表」の初期値。遊びながらここを調整する。
 * ========================================================= */

// 試験の切り替え（12/12 悠斗さん「応用バージョンも作りたい、ゲームの仕組みは全く同じで」）
// 同じアプリ・同じURLのまま、ホームのボタンで支援士版⇔応用情報版を切り替える。記録（キャリア・お金・成績）は別々に保存
const EXAM_KEY = 'sekisupe-rpg-exam';
const IS_AP = (() => { try { return localStorage.getItem(EXAM_KEY) === 'ap'; } catch (e) { return false; } })();
const STORAGE_KEY = IS_AP ? 'sekisupe-rpg-ap-player-v1' : 'sekisupe-rpg-player-v1';
const APP_ID = IS_AP ? 'sekisupe-rpg-ap' : 'sekisupe-rpg';
const APP_TITLE = IS_AP ? '応用情報RPG' : 'インシデントRPG';
function switchExam() {
  localStorage.setItem(EXAM_KEY, IS_AP ? 'sc' : 'ap');
  location.reload();
}
const SAVE_VERSION = 1;

// 役職・年収・住まい（年収と住まいはゲーム内の演出）
// 暮らしのイベント（金額は円）。fun=ごほうび（幸福度↑）、bad=ハプニング（幸福度↓）、lucky=ラッキー
const LIFE_FIXED = [
  { month: 5, day: 3,  icon: '🧳', what: 'GWに旅行',           yen: 30000, joy: 10 },
  { month: 8, day: 13, icon: '🏖', what: '夏休みに旅行',       yen: 50000, joy: 12 },
  { month: 12, day: 29, icon: '🚄', what: '年末に帰省',        yen: 20000, joy: 8 },
];
const LIFE_FUN = [
  { icon: '🎬', what: '映画を観に行った',         yen: 2000,  joy: 4 },
  { icon: '♨️', what: '日帰り温泉でのんびり',     yen: 3000,  joy: 5 },
  { icon: '🧖', what: 'サウナでととのった',       yen: 1500,  joy: 3 },
  { icon: '🎤', what: '友だちとカラオケ',         yen: 3000,  joy: 4 },
  { icon: '👕', what: '新しい服を買った',         yen: 8000,  joy: 5 },
  { icon: '🎮', what: '新作ゲームを買った',       yen: 7000,  joy: 6 },
  { icon: '📚', what: 'マンガをまとめ買い',       yen: 4000,  joy: 4 },
  { icon: '🎸', what: 'ライブに行った',           yen: 9000,  joy: 8 },
  { icon: '⚽', what: 'スポーツ観戦に行った',     yen: 5000,  joy: 6 },
  { icon: '💆', what: 'マッサージで疲れをとった', yen: 6000,  joy: 5 },
];
const LIFE_BAD = [
  { icon: '👛', what: '財布を落とした…',             yen: [10000, 20000], joy: -10 },
  { icon: '📱', what: 'スマホの画面が割れた…',       yen: 20000, joy: -8 },
  { icon: '🚲', what: '自転車がパンクした',           yen: 2000,  joy: -3 },
  { icon: '☔', what: '傘を電車に忘れて買い直した',   yen: 1000,  joy: -2 },
  { icon: '🚨', what: '駐輪違反で自転車を撤去された', yen: 5000,  joy: -6 },
];
// 健康度：ご飯の内容で上下し、低いと病気になりやすい（12/6 悠斗さん案）
const HEALTH = {
  start: 70,
  // 健康度の増減は MEALS の h で決める（下の tier は h がないときの予備）
  tier: { cheap: -3, mid: 1, high: 2, lux: 3 },
  meal: { home: 3 },
  weeklyRecover: 1,   // 1週間ごとに少しだけ自然に回復
  drink: -1,          // 飲み会1回ごと
  // 1週間ごとの病気の確率（健康度が低いほど高い）
  sickChance: [[20, 0.3], [40, 0.15], [60, 0.05], [101, 0.01]],
  low: 40,            // これ未満は「不健康」
  sickRate: 0.9,      // 病気になったあとの次の任務は獲得pt×0.9
};
// たまに暴飲暴食で、超高級なご飯を勝手に食べてしまう（ストレスがたまっていると起きやすい）
const BINGE = { chance: 0.02, stressChance: 0.06, health: -5, lines: ['仕事のストレスで、気づいたら', 'ボーナスを待ちきれず、勢いで', '「今日くらいいいよね」と、つい'] };
const SICK = [
  { icon: '🤧', what: '風邪をひいて通院',           yen: 3000,  joy: -5, heal: 10 },
  { icon: '🤢', what: '胃腸炎で通院',               yen: 5000,  joy: -6, heal: 12 },
  { icon: '🤕', what: '頭痛がひどくて通院',         yen: 2000,  joy: -3, heal: 6 },
  { icon: '🦷', what: '歯が痛くなって歯医者へ',     yen: 4000,  joy: -4, heal: 5 },
];
const SICK_BAD = { icon: '🏥', what: 'インフルエンザで寝込み、点滴を受けた', yen: 15000, joy: -12, heal: 25 };
function mealHealth(m) { return m.h ?? HEALTH.meal[m.key] ?? HEALTH.tier[mealTier(m)] ?? 0; }
function healthLabel(h) { return h < 20 ? 'ボロボロ（とても病気になりやすい）' : h < HEALTH.low ? '不健康（病気になりやすい）' : h >= 80 ? '元気いっぱい' : 'ふつう'; }

const LIFE_LUCKY = [
  { icon: '🎫', what: '宝くじが当たった！',     yen: -3000, joy: 5 },
  { icon: '💰', what: '道で拾った財布を届けたらお礼をもらった', yen: -5000, joy: 6 },
];

// min＝昇進に必要な累計pt（12/7 試験日ごろにCISOに届くくらいに引き上げ）。年収（annual）は賞与を含まない＝月給×12。賞与は6月・12月に別で出る（12/6 悠斗さん：新人は300万円＋賞与）
const ROLES = [
  { step: 1, name: '新人アナリスト',           min: 0,    annual: 300,  monthly: 25,  home: '社員寮' },
  { step: 2, name: 'SOCアナリスト',            min: 1000, annual: 360,  monthly: 30,  home: '1Kアパート' },
  { step: 3, name: 'インシデントレスポンダー', min: 3000, annual: 432,  monthly: 36,  home: '1DKマンション' },
  { step: 4, name: 'セキュリティエンジニア',   min: 6000, annual: 516,  monthly: 43,  home: '1LDKマンション' },
  { step: 5, name: 'チームリーダー',           min: 10000, annual: 648,  monthly: 54,  home: '2LDKマンション' },
  { step: 6, name: 'セキュリティ部長',         min: 18000, annual: 816,  monthly: 68,  home: '分譲マンション' },
  { step: 7, name: 'CISO',                     min: 30000, annual: 1032, monthly: 86, home: 'タワーマンション' },
];
// 応用情報版は、ptや年収はそのままで役職名だけITエンジニアのキャリアに
if (IS_AP) ['新人エンジニア', 'プログラマ', 'システムエンジニア', 'テックリード', 'プロジェクトマネージャ', '開発部長', 'CTO'].forEach((n, i) => { ROLES[i].name = n; });

// 給料・賞与から引かれるもの（実際の会社員に近い、ざっくりの率）
const TAX = {
  social: 0.15,              // 社会保険料（健康保険・厚生年金・雇用保険）：額面の約15%
  // 所得税：年収（役職）に応じた率を、社会保険料を引いた後の額にかける
  incomeRates: [[400, 0.03], [600, 0.05], [800, 0.08], [1000, 0.12], [Infinity, 0.16]],
  resident: 0.06,            // 住民税：額面の約6%。前の年の収入にかかるので、入社2年目の6月から
  residentFromDay: 420,      // 入社（4月1日）から数えて、翌年6月1日ごろ
};
function payDeductions(gross, player, day, isBonus) {
  const annual = roleOf(player.role).annual;
  const r2 = x => Math.round(x * 100) / 100;
  const social = r2(gross * TAX.social);
  const income = r2((gross - social) * TAX.incomeRates.find(([max]) => annual < max)[1]);
  const resident = !isBonus && day >= TAX.residentFromDay ? r2(gross * TAX.resident) : 0;
  return { social, income, resident, total: r2(social + income + resident), net: r2(gross - social - income - resident) };
}

const RULES = {
  correctPt: 10,
  streakFrom: 3,          // 3問以上の連続正解で
  streakBonusPt: 5,       // 1問ごとに+5pt上乗せ
  damageWrong: 25,
  damageTimeout: 15,
  damageCorrect: -10,
  damageMax: 100,
  passRate: 0.6,          // 新人の成功ライン。役職が1つ上がるごとに+5%（最大90%）
  passRateStep: 0.05,
  passRateMax: 0.9,
  // ゲーム内の時間：任務を1つ終えるごとに進む（30日で1か月、月が変わると給料日）
  daysPerMission: { practice: 0, short: 7, lab: 7, seminar: 7, long: 30, case: 30 },
  startMonth: 4,          // 入社1年目の4月から始まる
  startAge: 22,           // 入社時（1年目の4月）の年齢
  birthday: [6, 28],      // 主人公の誕生日（この日を過ぎると1つ年を取る）
  // 全問正解の「金一封」（万円）。その場で貯金に入る
  perfectBonus: { short: 2, lab: 2, seminar: 3, long: 10, case: 10 },
  // 飲み会：ゲーム内の1週間ごとに25%（だいたい月1回）。4月の歓迎会と12月の忘年会は必ずある
  drinkChancePerWeek: 0.25,
  happyMonthlyDecay: 10,
  happyFail: 5,             // 任務に失敗したとき
  happyFailRookie: 2,       // 新人の間は小さめ    // 毎月1日に幸福度が下がる（ごほうびで取り戻す）
  lifeFunChancePerWeek: 0.3,  // ごほうびイベント（借金中はなし）
  lifeBadChancePerWeek: 0.06, // ハプニング
  lifeLuckyChancePerWeek: 0.03,
  drinkYen: [5000, 10000],    // 1000円単位でランダム
  drinkFill: 10,              // 飲み会でもお腹は少し満たされる
  drinkFixed: [[4, 10, '歓迎会'], [12, 20, '忘年会']],
  // 借金（貯金がマイナス）：給料日に利息、返すまでぜいたく禁止、大きすぎると社員寮へ
  debtInterest: 0.02,         // 月2%
  debtLuxuryYen: 5000,        // これ以上のご飯は借金中は食べられない
  debtEvictMonths: 3,         // 借金が月給の3か月分を超えたら社員寮へ強制引っ越し
  // 幸福度（0〜100）：いいご飯・昇進・結婚で上がり、飲み会はたまに下がる
  happyStart: 60,
  happyLow: 20,               // これ未満は「どんより」：獲得pt×0.9
  happyHigh: 80,              // これ以上は「しあわせ」：獲得pt×1.1（12/6 コイン廃止にともない変更）
  highHappyRate: 1.1,
  lowHappyRate: 0.9,
  drinkJoyUpChance: 0.75,     // 飲み会は75%で楽しい（+3〜+8）、25%でいやな思い（−3〜−8）
  payday: 25,             // 毎月25日が給料日
  // 満腹度：任務のあと日数分減り、ご飯で回復（0以上に戻すまで次へ進めない）。任務中の満腹度で獲得ptが変わる
  hungerStart: 80,
  mealWeeksPerMonth: 4,
  baseFood: 3,            // 毎月25日に引かれる普段の食費（万円・結婚後は2人分）
  hungerPerDay: 5,        // 任務のあと、進んだ日数×5だけ満腹度が減る（7日で−35、30日で−150）。マイナスのままでは次へ進めない
  hungerHungry: 30,       // これ未満は空腹：獲得pt×0.8
  hungerFull: 80,         // これ以上は満腹：獲得pt×1.1
  hungryRate: 0.8,
  fullRate: 1.1,
  bonusMonths: [6, 12],   // 賞与が出る月
  // 賞与＝月給×倍率（前回の賞与以降の正答率で決まる）
  bonusTable: [
    { rate: 0.8, months: 3 },
    { rate: 0.6, months: 2 },
    { rate: 0.4, months: 1 },
    { rate: 0, months: 0.5 },
  ],
};

const MODES = {
  short: {
    key: 'short', name: '朝のアラート', sub: '短時間モード・10問・約10分',
    count: 10, seconds: 60, successPt: 30, failPt: -50, demoteOnFail: false,
  },
  long: {
    key: 'long', name: '大規模インシデント', sub: '長時間モード・科目A-2の1回分25問',
    count: 25, seconds: 90, successPt: 100, failPt: -150, demoteOnFail: true,
  },
  case: {
    key: 'case', name: '事件ファイル', sub: '科目B・記述式のシチュエーション',
    successPt: 100, failPt: -50, demoteOnFail: false,
    correctPt: 20,
  },
  practice: {
    key: 'practice', name: '1問だけ練習', sub: '問題一覧から選んだ1問',
    count: 1, seconds: 120, successPt: 0, failPt: 0, demoteOnFail: false,
  },
  lab: {
    key: 'lab', name: '検証ラボ', sub: '間違えた問題・苦手分野を10問',
    count: 10, seconds: 90, successPt: 30, failPt: 0, demoteOnFail: false,
  },
};

if (IS_AP) MODES.long.sub = '長時間モード・応用情報 午前の1回分から25問';

// ショップ（値段は万円。貯金から払う）
const SHOP = [
  { key: 'book', icon: '📘', name: '専門書', price: 15, uses: 3,
    desc: '事件ファイルで「ヒント」を見られる（3回分）。' },
  { key: 'forensic', icon: '🔍', name: 'フォレンジックツール', price: 20, uses: 3,
    desc: '誤答の選択肢を1つ消せる（3回分）。どの任務でも使える。' },
  { key: 'ticket', icon: '🎟', name: 'セミナー参加券', price: 40,
    desc: '特別なシチュエーション問題（オリジナル事件）を1つ解放する。' },
  { key: 'lab', icon: '🖥', name: '検証用サーバー', price: 80, permanent: true,
    desc: '間違えた問題・苦手分野だけを集中して解く「検証ラボ」を解放する。' },
  { key: 'conf', icon: '✈️', name: '海外カンファレンス', price: 300, permanent: true, soon: true,
    desc: '海外企業のインシデント対応編を解放する。' },
];
// 応用情報版には事件ファイル・セミナーがまだないので、それ用の品は並べない
if (IS_AP) for (const k of ['book', 'ticket']) SHOP.splice(SHOP.findIndex(x => x.key === k), 1);
const AID_RATE = 0.5;
const DRINK_GOOD = ['大いに盛り上がった', '先輩にいい話を聞けた', '同僚と打ち解けた', '料理がおいしかった'];
const DRINK_BAD = ['上司の説教が長かった', '終電を逃した', '飲みすぎて二日酔い', '話が合わず気まずかった'];
const DRINK_NAMES = ['チームの飲み会', 'インシデント収束の打ち上げ', '課長のおごり…と思ったら割り勘', '同期会', '取引先との懇親会', 'SOCの夜勤明け飲み'];

// 住まい（家賃は万円/月、毎月1日に引かれる）。役職が上がると審査に通る家が増える
const HOMES = [
  { key: 'dorm',   name: '社員寮',           rent: 3,  role: 1, icon: '🏢' },
  { key: '1k',     name: '1Kアパート',       rent: 6,  role: 1, icon: '🏠' },
  { key: '1dk',    name: '1DKマンション',    rent: 8,  role: 2, icon: '🏠' },
  { key: '1ldk',   name: '1LDKマンション',   rent: 11, role: 3, icon: '🏘' },
  { key: '2ldk',   name: '2LDKマンション',   rent: 15, role: 4, icon: '🏘' },
  { key: 'condo',  name: '分譲マンション',   rent: 22, role: 5, icon: '🏙' },
  { key: 'tower',  name: 'タワーマンション', rent: 35, role: 6, icon: '🌆' },
  { key: 'house',  name: '庭付き一戸建て',   rent: 45, role: 7, icon: '🏡' },
];
const MOVE_COST_MONTHS = 1;

// 結婚：条件を満たすとプロポーズできる。結婚後は食費が2人分、毎月の生活費がかかり、狭い家には住めない
const MARRIAGE = {
  minAge: 25,
  minRole: 3,                 // インシデントレスポンダー以上
  minSavings: 100,            // 貯金100万円以上
  coupleHomes: ['1dk', '1ldk', '2ldk', 'condo', 'tower', 'house'],
  livingCost: 5,              // 毎月25日に引かれる2人分の生活費（万円）
  mealMultiplier: 2,          // ご飯代は2人分
  weddings: [
    { key: 'none',  name: '入籍だけ',         cost: 10,  icon: '📝' },
    { key: 'small', name: '家族だけの結婚式', cost: 60,  icon: '💐' },
    { key: 'big',   name: '盛大な披露宴',     cost: 200, icon: '💒' },
  ],
};   // 引っ越し費用＝新しい家の家賃1か月分

// ご飯タイム（値段は円）
const MEALS = [
  // h=健康度の増減。ガッツリ系は幸福度が高いが健康度−、ヘルシー系は幸福度そのまま〜少し下がるが健康度＋（12/6 悠斗さん）
  { key: 'skip',     name: '食べない',             yen: 0,     fill: 0,   icon: '💨', joy: -3, h: 0, always: true },
  { key: 'home',     name: '家で手料理',           yen: 800,   fill: 25,  icon: '🍳', joy: 5, h: 3, married: true, always: true },
  // 自炊（独身）：安くて健康に良いが、幸福度は上がらない（12/7）
  { key: 'jisui',    name: '自炊（作り置き）',     yen: 400,   fill: 25,  icon: '🥘', joy: 0, h: 3, single: true, always: true },
  // 安い
  { key: 'onigiri',  name: 'コンビニおにぎり',     yen: 300,   fill: 10,  icon: '🍙', joy: 0, h: -2, always: true },
  { key: 'cupmen',   name: 'カップ麺',             yen: 250,   fill: 10,  icon: '🍜', joy: 1, h: -3 },
  { key: 'pan',      name: '菓子パンとコーヒー',   yen: 400,   fill: 10,  icon: '🥐', joy: 1, h: -2 },
  { key: 'bento',    name: 'コンビニ弁当',         yen: 600,   fill: 20,  icon: '🍱', joy: 1, h: -1 },
  { key: 'gyudon',   name: '牛丼',                 yen: 600,   fill: 20,  icon: '🍚', joy: 2, h: -2 },
  { key: 'soba',     name: '立ち食いそば',         yen: 500,   fill: 15,  icon: '🥢', joy: 1, h: 0 },
  { key: 'natto',    name: '納豆ご飯と味噌汁', yen: 300, fill: 15, icon: '🍚', joy: -1, h: 2 },
  { key: 'salad',    name: 'サラダチキンとサラダ', yen: 500,   fill: 10,  icon: '🥗', joy: -1, h: 2 },
  { key: 'banana',   name: 'バナナとヨーグルト',   yen: 250,   fill: 10,  icon: '🍌', joy: 0, h: 1 },
  // 普通
  { key: 'curry',    name: 'カレーライス',         yen: 800,   fill: 25,  icon: '🍛', joy: 3, h: -2 },
  { key: 'ramen',    name: 'ラーメン',             yen: 1000,  fill: 25,  icon: '🍜', joy: 4, h: -3 },
  { key: 'burger',   name: 'ハンバーガーセット',   yen: 800,   fill: 20,  icon: '🍔', joy: 3, h: -3 },
  { key: 'teishoku', name: '定食屋',               yen: 1200,  fill: 30,  icon: '🍱', joy: 2, h: 1 },
  { key: 'pasta',    name: 'パスタ',               yen: 1300,  fill: 25,  icon: '🍝', joy: 3, h: -1 },
  { key: 'tonkatsu', name: 'とんかつ定食',         yen: 1500,  fill: 35,  icon: '🐷', joy: 4, h: -2 },
  { key: 'gyoza',    name: '町中華（餃子セット）', yen: 1100,  fill: 30,  icon: '🥟', joy: 3, h: -2 },
  { key: 'fish',     name: '焼き魚定食',           yen: 1000,  fill: 25,  icon: '🐟', joy: 0, h: 3 },
  { key: 'bowl',     name: 'サラダボウル',         yen: 1200,  fill: 20,  icon: '🥗', joy: 0, h: 3 },
  { key: 'nabe',     name: '野菜たっぷり鍋',       yen: 900,   fill: 25,  icon: '🍲', joy: 1, h: 3 },
  // 高い
  { key: 'pizza',    name: 'ピザのデリバリー',     yen: 3000,  fill: 35,  icon: '🍕', joy: 6, h: -3 },
  { key: 'izakaya',  name: 'ひとり居酒屋',         yen: 3000,  fill: 30,  icon: '🏮', joy: 6, h: -3 },
  { key: 'unagi',    name: 'うな重',               yen: 4500,  fill: 40,  icon: '🐟', joy: 8, h: 1 },
  { key: 'yakiniku', name: '焼肉',                 yen: 5000,  fill: 50,  icon: '🥩', joy: 10, h: -3 },
  { key: 'tempura',  name: '天ぷら屋',             yen: 6000,  fill: 40,  icon: '🍤', joy: 9, h: -2 },
  { key: 'buffet',   name: 'ホテルのビュッフェ',   yen: 8000,  fill: 60, icon: '🍽', joy: 12, h: -3 },
  { key: 'gozen',    name: '季節の和食御膳',       yen: 3000,  fill: 35,  icon: '🍱', joy: 1, h: 4 },
  { key: 'yakuzen',  name: '薬膳料理',             yen: 4000,  fill: 35,  icon: '🌿', joy: 0, h: 5 },
  { key: 'bistro',   name: '野菜中心のビストロ',   yen: 5000,  fill: 40,  icon: '🥦', joy: 2, h: 4 },
  // 超高級
  { key: 'steak',    name: '高級ステーキ',         yen: 12000, fill: 55,  icon: '🥩', joy: 15, h: -3 },
  { key: 'sushi',    name: '回らないお寿司',       yen: 20000, fill: 60, icon: '🍣', joy: 20, h: 1 },
  { key: 'french',   name: 'フレンチのフルコース', yen: 30000, fill: 55,  icon: '🍷', joy: 25, h: -2 },
  { key: 'kaiseki',  name: '料亭の懐石',           yen: 40000, fill: 60, icon: '🎎', joy: 30, h: 2 },
  { key: 'shojin',   name: '精進料理のコース',     yen: 12000, fill: 45,  icon: '🍵', joy: 3, h: 6 },
  { key: 'organic',  name: 'オーガニックのコース', yen: 20000, fill: 50,  icon: '🌱', joy: 5, h: 6 },
];
// ランク分け（1人分の値段で決まる）
const MEAL_TIERS = [
  { key: 'cheap', name: '安い',   max: 700 },
  { key: 'mid',   name: '普通',   max: 2000 },
  { key: 'high',  name: '高い',   max: 10000 },
  { key: 'lux',   name: '超高級', max: Infinity },
];
function mealTier(m) { return MEAL_TIERS.find(t => m.yen < t.max || t.max === Infinity).key; }

// インシデント・スロット。貯金をかけて回す（12/6 悠斗さん：コインをやめて貯金で）
const COIN = {
  start: 0,
  spinsPerDay: 10,        // 1日に回せる回数（勉強時間を削らないため）
  bets: [1000, 5000, 10000],  // かける金額（円）
};
const REEL = [
  { s: '🐛', w: 6, pay: 3, name: 'バグ' },
  { s: '🔑', w: 5, pay: 4, name: '鍵' },
  { s: '🛡', w: 4, pay: 5, name: '盾', prize: 'forensic' },
  { s: '🔥', w: 2, pay: 10, name: 'ファイアウォール' },
  { s: '💎', w: 2, pay: 15, name: 'ダイヤ', prize: 'book' },
  { s: '7️⃣', w: 1, pay: 50, name: 'セブン', prize: 'both' },
];   // ヒント・フォレンジックを使った問題の獲得ptの倍率


const KANA = ['ア', 'イ', 'ウ', 'エ'];

// 事件の場面（雰囲気づけ。分野ごとに足していける）
const SCENES = [
  '経理部から「請求書を名乗る不審なメールが届いた」と連絡が入った。｜標的型メール・ビジネスメール詐欺（BEC）',
  '深夜、社外向けWebサーバへのアクセスが急増している。｜DDoS攻撃',
  'EDRが営業部PCで不審なプロセスの起動を検知した。｜マルウェア感染・EDR',
  '退職予定者のアカウントから大量のファイルダウンロードが記録された。｜内部不正・情報持ち出し',
  'VPN装置のログに海外からの連続ログイン失敗が並んでいる。｜ブルートフォース・パスワードスプレー',
  '取引先から「御社ドメインのなりすましメールが来た」と問い合わせがあった。｜送信ドメイン認証（SPF・DKIM・DMARC）',
  '社内Wi-Fiに見慣れないアクセスポイントが現れた。｜不正アクセスポイント（悪魔の双子）',
  '開発チームのリポジトリに鍵情報がコミットされていたと報告があった。｜シークレット漏えい',
  '基幹システムのバックアップが失敗し続けていることが判明した。｜バックアップ運用・ランサムウェア対策',
  '経営会議で「この対策は本当に必要か」と説明を求められた。｜リスクアセスメント・経営への説明',
  'ファイルサーバのファイルが次々と拡張子を変えられ、開けなくなっている。｜ランサムウェア',
  '「データを公開されたくなければ払え」という脅迫メールが届いた。｜二重脅迫型ランサムウェア',
  '社長名で「至急この口座に振り込んで」というメールが経理に届いた。｜ビジネスメール詐欺（BEC）',
  '自社のECサイトのカード決済画面が、偽の入力フォームに書き換えられていた。｜Webスキミング（フォームジャッキング）',
  '問い合わせフォームに「\' OR 1=1 --」のような入力が大量に送られている。｜SQLインジェクション',
  '掲示板の投稿欄に<script>タグを含む書き込みが見つかった。｜クロスサイトスクリプティング（XSS）',
  '利用者から「勝手にパスワードが変更されていた」と問い合わせが相次いでいる。｜CSRF・アカウント乗っ取り',
  '他社で漏えいしたID・パスワードの組合せで、自社サービスへのログインが試されている。｜パスワードリスト攻撃',
  '社員が「MFAの承認通知が何十回も届く」と言っている。｜MFA疲労攻撃（プッシュ爆撃）',
  '本物そっくりのログイン画面のURLが、社内チャットで共有されていた。｜フィッシング',
  '社員のスマホに「宅配便の不在通知」SMSが届き、リンクを開いてしまった。｜スミッシング',
  'サポート窓口に「社長の秘書です。社長のパスワードを再発行して」と電話があった。｜ソーシャルエンジニアリング',
  'よく見るニュースサイトを閲覧しただけで、PCがマルウェアに感染した。｜水飲み場攻撃・ドライブバイダウンロード',
  '使っているOSSライブラリに、深刻な脆弱性が公表された。｜脆弱性管理・SBOM',
  'ベンダが修正パッチを出す前の脆弱性が、すでに攻撃に使われている。｜ゼロデイ攻撃',
  '業務委託先がランサムウェアに感染し、自社の預けたデータも暗号化された。｜サプライチェーン攻撃・委託先管理',
  '正規ソフトのアップデートに、マルウェアが仕込まれていたと報道された。｜ソフトウェアサプライチェーン攻撃',
  '社内DNSサーバが、偽のIPアドレスを返していることが分かった。｜DNSキャッシュポイズニング',
  '使われていない自社サブドメインが、第三者のサイトを表示している。｜サブドメインテイクオーバー',
  'クラウドストレージのバケットが「誰でも閲覧可」の設定になっていた。｜クラウドの設定ミス',
  'クラウドの請求額が、先月の20倍に跳ね上がった。｜認証情報の悪用・暗号資産マイニング',
  'プロキシのログに、深夜に一定間隔で外部へ通信している端末がある。｜C&Cサーバ通信（ビーコン）',
  'ファイアウォールで、DNSの問合せに大量のデータが埋め込まれた通信を見つけた。｜DNSトンネリング',
  'ADのドメイン管理者グループに、見覚えのないアカウントが追加されていた。｜権限昇格・横展開',
  '複数のサーバで、同じ管理者アカウントによるログインが短時間に連続している。｜ラテラルムーブメント（横展開）',
  'USBメモリを拾った社員が、中身を確かめようと社内PCに挿した。｜USB経由のマルウェア感染',
  '営業担当がノートPCを電車に置き忘れた。｜紛失・盗難とディスク暗号化',
  '顧客リストを添付したメールを、別の取引先に誤送信した。｜誤送信・個人情報漏えい',
  '監視カメラ（IoT機器）が、初期パスワードのままネットにつながっていた。｜IoT機器の乗っ取り（ボットネット）',
  '工場の制御システムに、保守用のリモート接続口が開いたままになっていた。｜制御システム（OT）のセキュリティ',
  'メールサーバが、外部から外部へのメールを中継している。｜オープンリレー・迷惑メール踏み台',
  '自社のサーバが、他社への攻撃の踏み台になっていると連絡を受けた。｜踏み台・インシデント対応',
  '管理画面のログインページが、インターネットから誰でも開ける状態だった。｜アクセス制御・攻撃対象領域の縮小',
  '脆弱性診断で、Webアプリの設定ファイルがURLを指定するだけで読めると指摘された。｜ディレクトリトラバーサル・不適切な公開',
  '社内システムが、利用者の入力したURLへサーバ側から通信できてしまう。｜SSRF',
  'SSL/TLS証明書の期限切れで、顧客向けサイトに警告が出ている。｜証明書管理・PKI',
  '社員が業務データを、許可されていない個人のクラウドに保存していた。｜シャドーIT',
  '生成AIのチャットに、社外秘のソースコードが貼り付けられていた。｜生成AIの利用と情報漏えい',
  'ログを調べようとしたら、肝心の期間のログがすでに消えていた。｜ログ管理・保存期間',
  'サーバの時刻がずれていて、ログの前後関係が分からない。｜時刻同期（NTP）とフォレンジック',
  '感染したPCを、担当者が調査前に初期化してしまった。｜証拠保全（フォレンジック）',
  '個人情報の漏えいが確定し、報告期限を確認する必要が出てきた。｜個人情報保護委員会への報告',
  'セキュリティ監査で、アクセス権の見直しが2年間行われていないと指摘された。｜アクセス権の棚卸し',
  '退職者のアカウントが、退職から半年たっても有効なままだった。｜アカウント管理（ID棚卸し）',
  '取引先から「御社のセキュリティ対策を回答してほしい」と質問票が届いた。｜セキュリティチェックシート・委託先管理',
  '新しいWebサービスを公開する前に、どんな検査をすべきか相談された。｜脆弱性診断・セキュア開発',
  '社員の自宅ルータの脆弱性を突かれ、在宅勤務PCが狙われた。｜テレワークのセキュリティ',
  '無線LANのパスワードが、会議室の壁に貼られていた。｜物理的セキュリティ・認証情報の管理',
  'サーバ室の入退室記録に、退職者のICカードでの入室が残っていた。｜入退室管理',
  'Webサイトが改ざんされ、トップページに見知らぬ画像が表示されている。｜Web改ざん',
  '攻撃者が社内の端末になりすまし、通信を横取りしている形跡がある。｜ARPスプーフィング・中間者攻撃',
  '暗号化通信が、古いバージョンのTLSのままだと分かった。｜TLSの設定・ダウングレード攻撃',
  'メールの添付ファイルを開いたら、マクロを有効にするよう表示された。｜マクロ型マルウェア（Emotet等）',
  'システム障害の復旧に、計画の倍の時間がかかった。｜事業継続計画（BCP）・RTO',
  'CSIRTの連絡先が古いままで、夜間の第一報が誰にも届かなかった。｜CSIRTの体制・エスカレーション',
];

// 分野別の任務（12/6 悠斗さん：朝のアラートはジャンルがばらばらで頭に入らない）。10問・7日・場面も分野に合わせる
const THEMES = [
  { key: 'th_strategy', icon: '🏢', name: '経営企画からの相談', area: 'ストラテジ・法規', fields: ['ストラテジ', '法規'],
    scenes: [
      '社長から「新規事業の戦略を、フレームワークで整理してほしい」と頼まれた。｜経営戦略（SWOT・PPM・バランススコアカード）',
      '経理部長が「この投資、何年で回収できる？」と相談に来た。｜投資評価（回収期間法・NPV）',
      '来期の売上計画で、損益分岐点を計算することになった。｜損益分岐点・財務',
      '契約書のレビューで「請負」と「準委任」の違いを聞かれた。｜契約形態・労働者派遣法',
      '自社サイトに他社の写真を無断で使っていたと指摘された。｜著作権法',
      '新システムの企画書に、業務フローの図を入れることになった。｜システム企画・業務モデリング',
      '販売部門から「在庫を減らしたい」と相談された。｜生産・在庫管理（JIT・EOQ）',
      '品質のばらつきをグラフで説明してほしいと頼まれた。｜QC七つ道具',
    ] },
  { key: 'th_mgmt', icon: '📋', name: 'プロジェクト炎上', area: 'マネジメント・監査', fields: ['マネジメント', 'システム監査'],
    scenes: [
      'システム更改プロジェクトが、予定より2週間遅れている。｜進捗管理（EVM・クリティカルパス）',
      'PMから「この作業、何人日かかる？」と見積りを頼まれた。｜見積り手法（ファンクションポイント法）',
      'サービスデスクに、同じ障害の問い合わせが何十件も来ている。｜インシデント管理・問題管理（ITIL）',
      'SLAで約束した稼働率を、先月下回ってしまった。｜サービスレベル管理',
      '内部監査で、変更作業の承認記録がないと指摘された。｜システム監査・変更管理',
      '監査人から「この証拠で十分と言える？」と問われた。｜監査証拠・監査調書',
      '本番リリースの手順書に、切り戻し手順が書かれていなかった。｜リリース管理',
      'プロジェクトのリスク一覧を作ることになった。｜リスクマネジメント',
    ] },
  { key: 'th_security', icon: '🛡', name: '攻撃者との攻防', area: 'セキュリティ全般（暗号・認証・攻撃・Web）', fields: ['セキュリティ', '暗号', '認証・PKI', '攻撃手法', 'Webの脆弱性', 'セキュリティ管理'],
    scenes: SCENES },
  { key: 'th_network', icon: '🌐', name: 'ネットワーク障害', area: 'ネットワーク', fields: ['ネットワーク'],
    scenes: [
      '本社と支店の間の通信が、ときどき途切れる。｜ルーティング・冗長化',
      '新しいフロアのPCだけ、IPアドレスが取れない。｜DHCP・サブネット',
      'Webサイトの名前が引けず、IPアドレスなら開ける。｜DNS',
      '社内の無線LANが遅いと苦情が出ている。｜無線LAN（IEEE 802.11）',
      'VLANを分けたら、プリンタが見えなくなった。｜VLAN・L2/L3スイッチ',
      'ファイアウォールで、どのポートを開けるべきか聞かれた。｜TCP/UDPとポート番号',
      'メールが一部の宛先にだけ届かない。｜SMTP・メールの仕組み',
      'IPv6を導入するか検討することになった。｜IPv6',
    ] },
  { key: 'th_infra', icon: '🖥', name: 'サーバ室トラブル', area: 'コンピュータシステム・基礎理論', fields: ['コンピュータシステム', '基礎理論'],
    scenes: [
      'サーバの処理が遅く、CPU使用率が張り付いている。｜CPU性能・キャッシュ',
      'ディスクが1本壊れたが、システムは動き続けている。｜RAID',
      '「このシステムの稼働率は？」と経営層に聞かれた。｜稼働率・MTBF/MTTR',
      '仮想サーバを増やしすぎて、物理サーバが苦しそうだ。｜仮想化',
      'バッチ処理が夜のうちに終わらない。｜性能評価・待ち行列',
      'ログの集計プログラムが、データが増えるほど遅くなる。｜アルゴリズムと計算量',
      'センサーから届くデータの誤りを見つけたい。｜誤り検出（パリティ・CRC）',
      'システムを二重化して、止まらないようにしたい。｜フォールトトレランス・デュアルシステム',
    ] },
  { key: 'th_dev', icon: '🧑‍💻', name: '開発部からの相談', area: '開発技術・データベース', fields: ['開発技術', '開発・運用', 'データベース'],
    scenes: [
      '新しいアプリの設計レビューに呼ばれた。｜設計・UML',
      'テストケースをどう作ればよいか相談された。｜テスト技法（同値分割・境界値）',
      'アジャイル開発に切り替えたいと開発チームが言っている。｜アジャイル（スクラム）',
      '顧客テーブルに同じ情報がいくつも重複している。｜正規化',
      '同時に更新したら、データの整合性がくずれた。｜排他制御・トランザクション',
      'データベースが障害で止まり、復旧手順を確認している。｜障害回復（ロールバック・ロールフォワード）',
      'SQLの集計結果が、思っていた件数と違う。｜SQL（JOIN・GROUP BY）',
      'ソースコードのどこを変えたか、追えなくなっている。｜構成管理・バージョン管理',
    ] },
];
for (const t of THEMES) {
  MODES[t.key] = { key: t.key, name: `${t.icon} ${t.name}`, sub: `分野別・${t.area}・10問`, count: 10, seconds: 60, successPt: 30, failPt: -50, demoteOnFail: false, theme: t };
}


/* ---------------- 保存 ---------------- */

function todayStr(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return todayStr(new Date(y, m - 1, d + days));
}

function newPlayer() {
  const t = todayStr();
  return {
    role: 1,
    points: 0,
    savings: 10,            // 初期貯金10万円
    startDate: t,
    lastPayday: t,
    gameDays: 0,
    bonusFrom: 0,
    home: 'dorm',
    spouse: null,
    hunger: RULES.hungerStart,
    happy: RULES.happyStart,
    health: HEALTH.start,
    mealLog: [],
    sick: false,
    history: [],
    flagged: [],
    missionLog: [],
    mockLog: [],
    bonusLog: [],
    lastExport: null,
    items: { book: 0, forensic: 0 },
    owned: { lab: false, conf: false },
    seminars: [],
    purchases: [],
    coins: COIN.start,
    slotDay: '',
    slotSpins: 0,
    ledger: {},
    goalsDone: [],
    goal: null,
    gym: false,
    streakLast: '',
    streakN: 0,
    streakBest: 0,
  };
}

function loadPlayer() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return normalizePlayer(JSON.parse(raw));
  } catch (e) {
    console.error(e);
    return null;
  }
}

function savePlayer() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(S.player));
}

// 読み込んだデータの形を整える（壊れていたら例外）
function normalizePlayer(p) {
  if (!p || typeof p !== 'object') throw new Error('データの形が正しくありません');
  const base = newPlayer();
  const out = { ...base, ...p };
  out.role = Math.min(7, Math.max(1, parseInt(out.role, 10) || 1));
  out.points = Math.max(0, Number(out.points) || 0);
  out.savings = Number(out.savings) || 0;
  out.items = { ...base.items, ...(out.items || {}) };
  out.owned = { ...base.owned, ...(out.owned || {}) };
  for (const k of ['history', 'flagged', 'missionLog', 'mockLog', 'bonusLog', 'seminars', 'purchases', 'goalsDone']) {
    if (!Array.isArray(out[k])) out[k] = [];
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(out.startDate)) out.startDate = base.startDate;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(out.lastPayday)) out.lastPayday = out.startDate;
  out.gameDays = Math.max(0, Number(out.gameDays) || 0);
  out.coins = Math.max(0, Number.isFinite(Number(out.coins)) ? Number(out.coins) : COIN.start);
  out.slotSpins = Math.max(0, Number(out.slotSpins) || 0);
  if (!HOMES.some(h => h.key === out.home)) out.home = 'dorm';
  if (out.spouse && typeof out.spouse !== 'object') out.spouse = null;
  out.happy = Math.min(100, Math.max(0, Number.isFinite(Number(out.happy)) ? Number(out.happy) : RULES.happyStart));
  out.health = Math.min(100, Math.max(0, Number.isFinite(Number(out.health)) ? Number(out.health) : HEALTH.start));
  if (!Array.isArray(out.mealLog)) out.mealLog = [];
  out.sick = !!out.sick;
  out.hunger = Math.min(100, Math.max(-300, Number.isFinite(Number(out.hunger)) ? Number(out.hunger) : RULES.hungerStart));
  out.savings = Math.round(out.savings * 100) / 100;
  out.bonusFrom = Math.max(0, Number(out.bonusFrom) || 0);
  if (!out.ledger || typeof out.ledger !== 'object' || Array.isArray(out.ledger)) out.ledger = {};
  out.gym = !!out.gym;
  out.streakN = Math.max(0, Number(out.streakN) || 0);
  return out;
}

/* ---------------- ゲームの計算 ---------------- */

function roleOf(step) { return ROLES[step - 1]; }

// ゲーム内の暦。gameDays 0 = 入社1年目の4月1日
function gameMonthIndex(days) { return Math.floor(days / 30); }
function gameCalendar(days) {
  const m = gameMonthIndex(days);
  const abs = RULES.startMonth - 1 + m;
  return { year: Math.floor(m / 12) + 1, month: (abs % 12) + 1, day: (days % 30) + 1, calYear: Math.floor(abs / 12) };
}
// 誕生日を何回迎えたかで年齢を出す（暦の年は1月で切り替わる）
function gameAge(days) {
  const m = gameMonthIndex(days);
  const abs = RULES.startMonth - 1 + m;
  const calYear = Math.floor(abs / 12) - Math.floor((RULES.startMonth - 1) / 12);
  const month = (abs % 12) + 1;
  const day = (days % 30) + 1;
  const [bm, bd] = RULES.birthday;
  const passedThisYear = month > bm || (month === bm && day >= bd);
  const startPassed = RULES.startMonth > bm;   // 入社月が誕生日より後なら、その年の誕生日は数えない
  return RULES.startAge + calYear + (passedThisYear ? 1 : 0) - (startPassed ? 1 : 0);
}
function gameDateLabel(days) {
  const c = gameCalendar(days);
  return `入社${c.year}年目（${gameAge(days)}歳）${c.month}月${c.day}日`;
}
function daysToPayday(player) {
  const day = (player.gameDays % 30) + 1;
  return day < RULES.payday ? RULES.payday - day : 30 - day + RULES.payday;
}

function moodAfterMission(player, res, success, time) {
  const notes = [];
  const rv = time.review;
  if (rv && rv.after > rv.before) { changeHappy(player, 10); notes.push('昇進して幸福度 +10'); }
  else if (rv && rv.after < rv.before) { changeHappy(player, -10); notes.push('降格して幸福度 −10'); }
  if (!success) {
    const rookie = (rv ? rv.before : player.role) <= 1;
    const down = rookie ? RULES.happyFailRookie : RULES.happyFail;
    changeHappy(player, -down);
    notes.push(`任務に失敗して落ちこんだ（幸福度 −${down}${rookie ? '・新人なので小さめ' : ''}）`);
  }
  if (time.perfect) { changeHappy(player, 3); notes.push('全問正解で幸福度 +3'); }
  if (time.birthday) { changeHappy(player, 5); notes.push('誕生日で幸福度 +5'); }
  time.moods = notes;
}

function givePerfect(player, modeKey) {
  const amount = RULES.perfectBonus[modeKey] || 0;
  player.savings = Math.round((player.savings + amount) * 100) / 100;
  book(player, '金一封', amount);
  return amount;
}

// 任務を終えたらゲーム内の時間を進め、25日に給料、1日に家賃、月末に賞与
function advanceGameTime(player, modeKey) {
  const days = RULES.daysPerMission[modeKey] ?? 7;
  const hungerBefore = player.hunger;
  const ageBefore = gameAge(player.gameDays);
  const start = player.gameDays;
  player.gameDays += days;
  const birthday = gameAge(player.gameDays) > ageBefore ? gameAge(player.gameDays) : null;
  const pays = [];
  const drinks = [];
  const life = [];
  const debtNotes = [];
  const rents = [];
  let bonus = null;
  let review = null;
  for (let d = start + 1; d <= player.gameDays; d++) {
    const cal = gameCalendar(d);
    const fixed = RULES.drinkFixed.find(([m, dd]) => cal.month === m && cal.day === dd);
    if (fixed || (d % 7 === 0 && Math.random() < RULES.drinkChancePerWeek)) {
      const [lo, hi] = RULES.drinkYen;
      const yenCost = (Math.floor(Math.random() * ((hi - lo) / 1000 + 1)) * 1000) + lo;
      const what = fixed ? fixed[2] : DRINK_NAMES[Math.floor(Math.random() * DRINK_NAMES.length)];
      player.savings -= yenCost / 10000;
      book(player, '飲み会', -yenCost / 10000, d);
      player.hunger = Math.min(100, player.hunger + RULES.drinkFill);
      player.health = Math.max(0, player.health + HEALTH.drink);
      const up = Math.random() < RULES.drinkJoyUpChance;
      const joy = (up ? 1 : -1) * (3 + Math.floor(Math.random() * 6));
      changeHappy(player, joy);
      drinks.push({ label: `${cal.month}月${cal.day}日`, what, yen: yenCost, joy,
        mood: up ? DRINK_GOOD[Math.floor(Math.random() * DRINK_GOOD.length)] : DRINK_BAD[Math.floor(Math.random() * DRINK_BAD.length)] });
    }
    const pick = a => a[Math.floor(Math.random() * a.length)];
    if (d % 7 === 1 && Math.random() < (player.happy < RULES.happyLow ? BINGE.stressChance : BINGE.chance)) {
      const m = pick(MEALS.filter(x => x.fill && mealTier(x) === 'lux' && x.joy >= 10));
      const y = mealYen(m);
      player.savings = Math.round((player.savings - y / 10000) * 100) / 100;
      book(player, '暴飲暴食', -y / 10000, d);
      player.hunger = Math.min(100, player.hunger + m.fill);
      player.health = Math.max(0, player.health + BINGE.health);
      changeHappy(player, m.joy);
      life.push({ label: `${cal.month}月${cal.day}日`, icon: m.icon, what: `暴飲暴食！${pick(BINGE.lines)}${m.name}を食べてしまった（満腹度 +${m.fill}・健康度 ${BINGE.health}）`, yen: y, joy: m.joy });
    }
    if (d % 7 === 5) {
      const chance = HEALTH.sickChance.find(([max]) => player.health < max)[1];
      if (Math.random() < chance) {
        const sk = player.health < 20 && Math.random() < 0.5 ? SICK_BAD : pick(SICK);
        player.savings = Math.round((player.savings - sk.yen / 10000) * 100) / 100;
        book(player, '通院', -sk.yen / 10000, d);
        changeHappy(player, sk.joy);
        player.health = Math.min(100, player.health + sk.heal);
        player.sick = true;
        life.push({ label: `${cal.month}月${cal.day}日`, icon: sk.icon, what: `${sk.what}（健康度 +${sk.heal}・次の任務は体調不良）`, yen: sk.yen, joy: sk.joy });
      } else {
        player.health = Math.min(100, player.health + HEALTH.weeklyRecover);
      }
      if (player.gym) { player.health = Math.min(100, player.health + GYM.health); changeHappy(player, GYM.joy); }
    }
    const lifeFixed = LIFE_FIXED.find(e => e.month === cal.month && e.day === cal.day);
    const weekly = d % 7 === 3;
    let ev = null;
    if (lifeFixed && player.savings >= 0) ev = lifeFixed;
    else if (weekly) {
      const x = Math.random();
      if (x < RULES.lifeBadChancePerWeek) ev = pick(LIFE_BAD);
      else if (x < RULES.lifeBadChancePerWeek + RULES.lifeLuckyChancePerWeek) ev = pick(LIFE_LUCKY);
      else if (player.savings >= 0 && x < RULES.lifeBadChancePerWeek + RULES.lifeLuckyChancePerWeek + RULES.lifeFunChancePerWeek) ev = pick(LIFE_FUN);
    }
    if (ev) {
      let yenCost = Array.isArray(ev.yen) ? ev.yen[0] + Math.floor(Math.random() * ((ev.yen[1] - ev.yen[0]) / 1000 + 1)) * 1000 : ev.yen;
      player.savings = Math.round((player.savings - yenCost / 10000) * 100) / 100;
      book(player, yenCost < 0 ? '臨時収入' : 'ごほうび・ハプニング', -yenCost / 10000, d);
      changeHappy(player, ev.joy);
      life.push({ label: `${cal.month}月${cal.day}日`, icon: ev.icon, what: ev.what, yen: yenCost, joy: ev.joy });
    }
    const monthly = roleOf(player.role).monthly;
    // 家賃は毎月1日（入社した4月分はかからない）
    if (cal.day === 1) {
      const rent = homeOf(player).rent;
      player.savings -= rent;
      book(player, '家賃', -rent, d);
      const extra = [];
      if (player.gym) { player.savings -= GYM.fee; book(player, 'ジム', -GYM.fee, d); extra.push(`ジム −${man(GYM.fee)}`); }
      const car = GOALS.find(g => g.key === 'car');
      if (goalOwned(player, 'car')) { player.savings -= car.upkeep; book(player, '車の維持費', -car.upkeep, d); extra.push(`車の維持費 −${man(car.upkeep)}`); }
      const decay = monthlyDecay(player);
      rents.push({ label: `${cal.month}月1日`, rent, home: homeOf(player).name, decay, extra });
      changeHappy(player, -decay);
    }
    if (cal.day === RULES.payday) {
      const rent = 0;
      const living = player.spouse ? MARRIAGE.livingCost : 0;
      const food = RULES.baseFood * (player.spouse ? MARRIAGE.mealMultiplier : 1);
      const interest = player.savings < 0 ? Math.round(-player.savings * RULES.debtInterest * 100) / 100 : 0;
      const tax = payDeductions(monthly, player, d, false);
      player.savings += tax.net - rent - living - food - interest;
      book(player, '給料（額面）', monthly, d);
      book(player, '税金・社会保険', -tax.total, d);
      book(player, 'ふだんの食費', -food, d);
      book(player, '2人の生活費', -living, d);
      book(player, '借金の利息', -interest, d);
      const inv = GOALS.find(g => g.key === 'invest');
      const invest = goalOwned(player, 'invest') ? inv.income : 0;
      if (invest) { player.savings += invest; book(player, '投資の利益', invest, d); }
      if (interest) { debtNotes.push(`💸 借金の利息 −${man(interest)}（幸福度 −5）`); changeHappy(player, -5); }
      if (player.savings < -monthly * RULES.debtEvictMonths) {
        const ok = player.spouse ? HOMES.find(h => MARRIAGE.coupleHomes.includes(h.key)) : HOMES[0];
        if (player.home !== ok.key && homeOf(player).rent > ok.rent) {
          player.home = ok.key;
          debtNotes.push(`🏚 借金がふくらみ、${ok.name}に引っ越すことになった`);
        }
      }
      pays.push({ label: `${cal.month}月25日`, amount: tax.net, gross: monthly, tax, rent, living, food, invest, home: homeOf(player).name });
    }
    // 賞与は6月・12月の末日。評価期間は6月分が1〜6月、12月分が7〜12月の正答率
    if (cal.day === 30 && RULES.bonusMonths.includes(cal.month)) {
      const half = cal.month <= 6 ? [1, 6] : [7, 12];
      const hist = player.history.filter(h => {
        const c = gameCalendar(Number(h.g) || 0);
        return c.calYear === cal.calYear && c.month >= half[0] && c.month <= half[1];
      });
      const rate = hist.length ? hist.filter(h => h.correct).length / hist.length : 0;
      const row = RULES.bonusTable.find(r => rate >= r.rate);
      const gross = Math.round(monthly * row.months);
      const btax = payDeductions(gross, player, d, true);
      const amount = btax.net;
      player.savings += amount;
      book(player, '賞与（額面）', gross, d);
      book(player, '税金・社会保険', -btax.total, d);
      review = holdReview(player, cal, hist);
      bonus = { label: `${cal.month === 6 ? '6月30日' : '12月31日'}、賞与`, amount, gross, tax: btax, rate, months: row.months, answered: hist.length, period: `${half[0]}〜${half[1]}月`, byMode: modeRates(hist) };
      player.bonusLog = [...(player.bonusLog || []), { year: cal.calYear, month: cal.month, label: `入社${cal.year}年目・${cal.month === 6 ? '夏' : '冬'}の賞与（${gameAge(d)}歳）`, period: bonus.period, rate, answered: hist.length, months: row.months, gross, net: amount, role: roleOf(player.role).name, byMode: bonus.byMode }];
    }
  }
  player.savings = Math.round(player.savings * 100) / 100;
  player.hunger = Math.max(-300, player.hunger - days * RULES.hungerPerDay);
  return { days, pays, rents, drinks, life, debtNotes, bonus, review, birthday, hungerBefore, hungerUsed: days * RULES.hungerPerDay, hungerAfter: player.hunger, date: gameDateLabel(player.gameDays) };
}

// 任務の結果を評価ptに反映する（役職は半年ごとの面談で決まる）
function applyMission(player, mode, success, answerPt) {
  const before = player.role;
  // 新人アナリスト（最初の役職）の間は、任務に失敗したときの減点が半分（12/6 悠斗さん：減点なしだとすぐ昇格してしまう）
  const rookie = !success && player.role === 1;
  const missionPt = success ? mode.successPt : rookie ? Math.round(mode.failPt / 2) : mode.failPt;
  const pts = Math.max(0, player.points + answerPt + missionPt);
  const delta = pts - player.points;
  player.points = pts;
  return { before, after: before, answerPt, missionPt, delta, reason: '', rookie };
}

// 評価ptから見込みの役職
function roleForPoints(pts) {
  let role = 1;
  while (role < 7 && pts >= roleOf(role + 1).min) role += 1;
  return role;
}

// 半年に1回の面談：役職を決め、評価期間の苦手分野を伝える
const REVIEW_CAST = { boss: '課長（面談）' };
function reviewHtml(rv) {
  const face = rv.after > rv.before ? 'happy' : rv.after < rv.before ? 'angry' : 'normal';
  return `<div class="scene-title">🗣 ${esc(rv.label)}</div>
    ${stageHtml({ cast: REVIEW_CAST }, { bg: 'meeting', who: 'boss', face, text: rv.comment })}
    ${rv.fields.length ? `<div class="card small"><b>評価期間の分野別正答率（低い順）</b><table class="kv">${rv.fields.map(f => `<tr><td>${esc(f.field)}</td><td>${f.rate}%（${f.n}問）</td></tr>`).join('')}</table></div>` : ''}`;
}

function nextReviewDays(player) {
  // 次の6月30日・12月31日（ゲーム内の各月30日目）までの日数
  for (let d = player.gameDays + 1; d <= player.gameDays + 400; d++) {
    const c = gameCalendar(d);
    if (c.day === 30 && RULES.bonusMonths.includes(c.month)) return { days: d - player.gameDays, label: c.month === 6 ? '6月30日' : '12月31日' };
  }
  return null;
}

// 任務の種類ごとの正答率（賞与の評価期間など）
function modeRates(hist) {
  const st = {};
  for (const h of hist) {
    const k = h.mode || 'other';
    st[k] = st[k] || { n: 0, ok: 0 };
    st[k].n++; if (h.correct) st[k].ok++;
  }
  return Object.entries(st).map(([mode, v]) => ({ mode, name: MODES[mode]?.name || (mode === 'case' ? '事件ファイル' : 'その他'), n: v.n, ok: v.ok, rate: Math.round(v.ok / v.n * 100) }))
    .sort((a, b) => b.n - a.n);
}
function modeRatesHtml(rows) {
  if (!rows || !rows.length) return '';
  return `<table class="kv small">${rows.map(r => `<tr><td>${esc(r.name)}</td><td><b class="${r.rate >= 60 ? 'ok' : 'ng'}">${r.rate}%</b>（${r.ok}/${r.n}問）</td></tr>`).join('')}</table>`;
}

function holdReview(player, cal, hist) {
  const before = player.role;
  // 昇進・降格は1回の面談で1段階まで。昇進には累計ptに加え、半年の正答率（科目A・科目Bは別々）の条件がある
  const target = roleForPoints(player.points);
  const hr = halfRates(hist);
  let after = before;
  let blockers = [];
  if (target > before) {
    blockers = promoteBlockers(before + 1, hr);
    if (!blockers.length) after = before + 1;
  } else if (target < before) after = before - 1;
  const held = blockers.length > 0;
  player.role = after;
  const byId = new Map(S.questions.map(q => [q.id, q.field || 'その他']));
  const caseIds = new Set(S.cases.flatMap(c => caseQuestions(c).map(q => q.id)));
  const stat = {};
  for (const h of hist) {
    const f = byId.get(h.id) || (caseIds.has(h.id) ? '午後（事件ファイル）' : null);
    if (!f) continue;
    stat[f] = stat[f] || { n: 0, ok: 0 };
    stat[f].n++; if (h.correct) stat[f].ok++;
  }
  const fields = Object.entries(stat).map(([field, v]) => ({ field, n: v.n, rate: Math.round(v.ok / v.n * 100) }))
    .sort((a, b) => a.rate - b.rate);
  const weak = fields.filter(f => f.n >= 2).slice(0, 2);
  const strong = fields.filter(f => f.n >= 2 && f.rate >= 70).slice(-1)[0];
  let comment;
  if (!hist.length) comment = 'この半年、ほとんど任務に出ていなかったね。まずは朝のアラートから毎日やってみよう。';
  else if (after > before) comment = `よく頑張った。${roleOf(after).name}に昇進だ。この調子で頼むよ。`;
  else if (after < before) comment = `厳しいことを言うが、評価が下がっている。${roleOf(after).name}からやり直そう。`;
  else if (held) comment = `ptは足りているが、${roleOf(before + 1).name}に上がるには${blockers.join('、')}。今回は見送りだ。`;
  else comment = '役職はこのまま。次の面談までにもう一段上を目指そう。';
  if (weak.length) comment += `\n${weak.map(w => `「${w.field}」`).join('と')}が苦手みたいだね（正答率 ${weak.map(w => w.rate + '%').join('・')}）。検証ラボや成績画面で重点的に復習しておこう。`;
  if (strong) comment += `\n「${strong.field}」は${strong.rate}%、よくできている。`;
  return { label: `${cal.month === 6 ? '6月30日' : '12月31日'}の面談`, before, after, comment, fields: fields.slice(0, 5) };
}

/* ---------------- 状態 ---------------- */

const S = {
  screen: 'home',
  player: null,
  questions: [],
  cases: [],
  battle: null,
  caseRun: null,
  lastResult: null,
  timerId: null,
};

/* ---------------- 便利関数 ---------------- */

const $app = () => document.getElementById('app');

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function man(n) {
  const v = Math.round(Number(n) * 100) / 100;
  return `${v.toLocaleString('ja-JP', { maximumFractionDigits: 2 })}万円`;
}
function yen(n) { return `${Number(n).toLocaleString('ja-JP')}円`; }
function homeOf(p) { return HOMES.find(h => h.key === p.home) || HOMES[0]; }
function hungerLabel(h) {
  return h < 0 ? '空腹で動けない（ご飯が必要）' : h < RULES.hungerHungry ? 'ぺこぺこ（獲得pt×0.8）' : h >= RULES.hungerFull ? '満腹（獲得pt×1.1）' : 'ふつう';
}
function changeHappy(player, n) {
  player.happy = Math.min(100, Math.max(0, player.happy + n));
}
function happyLabel(h) {
  return h < RULES.happyLow ? 'どんより（獲得pt×0.9）' : h >= RULES.happyHigh ? 'しあわせ（獲得pt×1.1）' : 'ふつう';
}
function hungerRate(h) {
  return h < RULES.hungerHungry ? RULES.hungryRate : h >= RULES.hungerFull ? RULES.fullRate : 1;
}

/* ---------------- コンディション・連続学習・家計簿・目標・ジム（12/7 悠斗さん「ぜんぶいれよう」） ---------------- */

// 任務の獲得pt倍率と、その理由
function conditionOf(p) {
  const parts = [];
  const hr = hungerRate(p.hunger);
  if (hr < 1) parts.push({ label: `空腹（満腹度 ${p.hunger}）`, x: hr, fix: `ご飯を食べて満腹度を${RULES.hungerHungry}以上に（${RULES.hungerFull}以上なら×${RULES.fullRate}）` });
  else if (hr > 1) parts.push({ label: `満腹（満腹度 ${p.hunger}）`, x: hr });
  if (p.happy < RULES.happyLow) parts.push({ label: `どんより（幸福度 ${p.happy}）`, x: RULES.lowHappyRate, fix: `ごほうびのご飯などで幸福度を${RULES.happyLow}以上に` });
  else if (p.happy >= RULES.happyHigh) parts.push({ label: `しあわせ（幸福度 ${p.happy}）`, x: RULES.highHappyRate });
  if (p.sick) parts.push({ label: '体調不良（通院したばかり）', x: HEALTH.sickRate, fix: '次の任務が終われば治ります' });
  const rate = Math.round(parts.reduce((a, b) => a * b.x, 1) * 100) / 100;
  return { rate, parts };
}
function conditionHtml(p) {
  const c = conditionOf(p);
  const cls = c.rate < 1 ? 'ng' : c.rate > 1 ? 'ok' : '';
  const fixes = c.parts.filter(x => x.fix);
  return `<div class="card cond-card ${c.rate < 1 ? 'warn-card' : ''}">
    <b>🧭 今日のコンディション：獲得pt <span class="${cls}">×${c.rate}</span></b>
    ${c.parts.length ? `<div class="small">${c.parts.map(x => `${esc(x.label)} ×${x.x}`).join('<br>')}</div>` : '<div class="small muted">いつもどおり（倍率なし）</div>'}
    ${fixes.length ? `<p class="small muted">${fixes.map(x => '💡 ' + esc(x.fix)).join('<br>')}</p>` : ''}
    ${p.hunger < RULES.hungerFull ? `<button class="btn secondary" data-eat-now>🍽 任務の前にご飯を食べる</button>` : ''}
  </div>`;
}

// 本物の日付で毎日1つ任務（または模試）を終えると、連続記録が伸びて幸福度が上がる
const STREAK = { joy: 2, weekJoy: 10 };
function studyStreak(p) {
  const t = todayStr();
  if (p.streakLast === t) return null;
  const n = p.streakLast === addDays(t, -1) ? (p.streakN || 0) + 1 : 1;
  p.streakLast = t;
  p.streakN = n;
  p.streakBest = Math.max(p.streakBest || 0, n);
  const joy = STREAK.joy + (n % 7 === 0 ? STREAK.weekJoy : 0);
  changeHappy(p, joy);
  return `🔥 ${n}日連続で勉強！ 幸福度 +${joy}${n % 7 === 0 ? `（${n}日達成ボーナス）` : ''}`;
}
function streakHtml(p) {
  const t = todayStr();
  const n = p.streakLast === t || p.streakLast === addDays(t, -1) ? (p.streakN || 0) : 0;
  const done = p.streakLast === t;
  return `<div class="card small streak-card">🔥 連続 <b>${n}日</b>${p.streakBest ? `<span class="muted">（最高 ${p.streakBest}日）</span>` : ''}<br>
    ${done ? '<span class="ok">今日の勉強は記録済み</span>' : `<span class="muted">今日はまだ。任務か模試を1つ終えると${n ? '記録が伸びて' : ''}幸福度 +${STREAK.joy}（7日ごとに +${STREAK.weekJoy}）</span>`}</div>`;
}

// 家計簿：ゲーム内の月ごとに、項目別の出入り（万円・入金は+、出金は−）
function book(p, cat, amount, day = p.gameDays) {
  if (!amount) return;
  const k = String(gameMonthIndex(day));
  p.ledger = p.ledger || {};
  const m = p.ledger[k] = p.ledger[k] || {};
  m[cat] = Math.round(((m[cat] || 0) + amount) * 100) / 100;
  const keys = Object.keys(p.ledger).map(Number).sort((a, b) => a - b);
  while (keys.length > 24) delete p.ledger[keys.shift()];
}
function monthLabel(mi) {
  const c = gameCalendar(mi * 30);
  return `入社${c.year}年目 ${c.month}月`;
}
function renderBudget() {
  const p = S.player;
  const cur = gameMonthIndex(p.gameDays);
  const mi = Math.min(cur, Math.max(0, S.budgetMonth ?? cur));
  const m = (p.ledger || {})[String(mi)] || {};
  const rows = Object.entries(m);
  const ins = rows.filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const outs = rows.filter(([, v]) => v < 0).sort((a, b) => a[1] - b[1]);
  const sum = a => Math.round(a.reduce((s, [, v]) => s + v, 0) * 100) / 100;
  const tin = sum(ins), tout = sum(outs), net = Math.round((tin + tout) * 100) / 100;
  // 毎月かならず出ていくお金の目安
  const r = roleOf(p.role);
  const tax = payDeductions(r.monthly, p, p.gameDays, false);
  const fixed = [
    ['家賃', homeOf(p).rent],
    ['ふだんの食費', RULES.baseFood * (p.spouse ? MARRIAGE.mealMultiplier : 1)],
    ...(p.spouse ? [['2人の生活費', MARRIAGE.livingCost]] : []),
    ...(p.gym ? [['ジム', GYM.fee]] : []),
    ...((p.goalsDone || []).includes('car') ? [['車の維持費', GOALS.find(g => g.key === 'car').upkeep]] : []),
  ];
  const fixedSum = Math.round(fixed.reduce((s, [, v]) => s + v, 0) * 100) / 100;
  const left = Math.round((tax.net - fixedSum) * 100) / 100;
  const tbl = list => list.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="${v < 0 ? 'ng' : 'ok'}">${v > 0 ? '+' : '−'}${man(Math.abs(v))}</td></tr>`).join('');
  return `
    <div class="topbar">
      <button class="btn ghost" data-go="home">← 戻る</button>
      <div class="title">家計簿</div>
      <span style="width:48px"></span>
    </div>
    <div class="card">
      <b>毎月の固定費の目安（今の暮らし）</b>
      <table class="kv small">
        <tr><td>給料（額面）</td><td>${man(r.monthly)}</td></tr>
        <tr><td>税金・社会保険</td><td class="ng">−${man(tax.total)}</td></tr>
        <tr><td><b>手取り</b></td><td><b>${man(tax.net)}</b></td></tr>
        ${fixed.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="ng">−${man(v)}</td></tr>`).join('')}
        <tr><td><b>自由に使えるお金</b></td><td><b class="${left < 0 ? 'ng' : 'ok'}">${man(left)}</b></td></tr>
      </table>
      <p class="small muted">ここからご飯タイム・飲み会・ごほうびなどが出ていきます。${left < 5 ? '<b class="ng">余裕が少ないので、家賃の安い家も考えてみよう。</b>' : ''}</p>
    </div>
    <div class="card">
      <div class="budget-nav">
        <button class="btn ghost" data-budget-m="${mi - 1}" ${mi <= 0 || !(p.ledger || {})[String(mi - 1)] ? 'disabled' : ''}>◀</button>
        <b>${esc(monthLabel(mi))}${mi === cur ? '（今月）' : ''}</b>
        <button class="btn ghost" data-budget-m="${mi + 1}" ${mi >= cur ? 'disabled' : ''}>▶</button>
      </div>
      ${rows.length ? `
        <table class="kv small">
          <tr><td colspan="2"><b>入ったお金 +${man(tin)}</b></td></tr>${tbl(ins)}
          <tr><td colspan="2"><b>出ていったお金 −${man(Math.abs(tout))}</b></td></tr>${tbl(outs)}
          <tr><td><b>この月の収支</b></td><td><b class="${net < 0 ? 'ng' : 'ok'}">${net >= 0 ? '+' : '−'}${man(Math.abs(net))}</b></td></tr>
        </table>` : '<p class="small muted">この月の記録はありません（家計簿は12月7日の更新から記録しています）。</p>'}
    </div>`;
}

// 貯金の目標：買うと幸福度が上がり、ものによってはずっと続く効果がある
const GOALS = [
  { key: 'watch',   icon: '⌚', name: 'いい腕時計',             cost: 30,  joy: 10, desc: 'がんばった自分へのごほうび。' },
  { key: 'parents', icon: '♨️', name: '親に温泉旅行をプレゼント', cost: 50,  joy: 15, desc: '育ててくれた親に恩返し。' },
  { key: 'invest',  icon: '📈', name: 'つみたて投資を始める',     cost: 100, joy: 5,  income: 0.4, desc: '100万円を運用に回す。毎月25日に利益 +4,000円。' },
  { key: 'car',     icon: '🚗', name: '車を買う',                 cost: 250, joy: 15, decay: 3, upkeep: 1, desc: '休日のドライブで気分転換。毎月1日の幸福度の下がり方が −10 → −7 に（維持費 月1万円）。' },
  { key: 'world',   icon: '🌏', name: '世界一周旅行',             cost: 400, joy: 30, desc: '一生の思い出。' },
];
function goalOwned(p, key) { return (p.goalsDone || []).includes(key); }
function monthlyDecay(p) { return RULES.happyMonthlyDecay - GOALS.filter(g => g.decay && goalOwned(p, g.key)).reduce((s, g) => s + g.decay, 0); }
function goalHtml(p) {
  const g = GOALS.find(x => x.key === p.goal && !goalOwned(p, x.key));
  if (!g) return `<button class="btn secondary" data-go="goals">🎯 貯金の目標を決める</button>`;
  const pct = Math.max(0, Math.min(100, Math.round(p.savings / g.cost * 100)));
  return `<div class="card small"><b>🎯 目標：${g.icon} ${esc(g.name)}</b>　${man(Math.max(0, p.savings))} / ${man(g.cost)}（${pct}%）
    <div class="bar"><span style="width:${pct}%"></span></div>
    <button class="btn secondary" data-go="goals">${pct >= 100 ? '達成できます！ 目標の画面へ' : '目標を見る'}</button></div>`;
}
function buyGoal(key) {
  const p = S.player;
  const g = GOALS.find(x => x.key === key);
  if (!g || goalOwned(p, key)) return;
  if (p.savings < 0) return toast('借金を返すまで買えません');
  if (p.savings < g.cost) return toast('貯金が足りません');
  if (!confirm(`${g.name}（${man(g.cost)}）を買いますか？`)) return;
  p.savings = Math.round((p.savings - g.cost) * 100) / 100;
  book(p, '目標の買い物', -g.cost);
  p.goalsDone = [...(p.goalsDone || []), key];
  if (p.goal === key) p.goal = null;
  changeHappy(p, g.joy);
  savePlayer();
  toast(`${g.icon} ${g.name}、達成！（幸福度 +${g.joy}）`, 3500);
  render();
}
function renderGoals() {
  const p = S.player;
  return `
    <div class="topbar">
      <button class="btn ghost" data-go="home">← 戻る</button>
      <div class="title">貯金の目標</div>
      <span style="width:48px"></span>
    </div>
    <div class="card small">貯金 <b>${man(p.savings)}</b>。目標を1つ決めるとホームに進み具合が出ます。貯まったらここで買えます。</div>
    ${GOALS.map(g => {
      const own = goalOwned(p, g.key);
      const can = !own && p.savings >= g.cost;
      return `<div class="card shop-item">
        <div class="shop-icon">${g.icon}</div>
        <div class="shop-body">
          <b>${esc(g.name)}</b> <span class="small muted">${man(g.cost)}・幸福度 +${g.joy}</span>
          <p class="small muted">${esc(g.desc)}</p>
          ${own ? '<b class="ok">✅ 達成済み</b>' : `
            ${p.goal === g.key ? '<span class="small ok">← いまの目標</span>' : `<button class="btn ghost" data-goal-set="${g.key}">目標にする</button>`}
            <button class="btn ${can ? '' : 'secondary'}" data-goal-buy="${g.key}" ${can ? '' : 'disabled'}>${can ? '買う！' : `あと${man(Math.max(0, g.cost - Math.max(0, p.savings)))}`}</button>`}
        </div></div>`;
    }).join('')}`;
}

// ジム：月額を払うと毎週健康度が上がる（入会した日に1か月分、以後毎月1日）
const GYM = { fee: 1, health: 3, joy: 1 };
function toggleGym() {
  const p = S.player;
  if (p.gym) {
    if (!confirm('ジムを退会しますか？')) return;
    p.gym = false;
    toast('ジムを退会しました');
  } else {
    if (p.savings < 0) return toast('借金を返すまで入会できません');
    if (p.savings < GYM.fee) return toast('貯金が足りません');
    if (!confirm(`ジムに入会しますか？\n月額 ${man(GYM.fee)}（今日1か月分、以後毎月1日）。毎週 健康度 +${GYM.health}・幸福度 +${GYM.joy}。`)) return;
    p.savings = Math.round((p.savings - GYM.fee) * 100) / 100;
    book(p, 'ジム', -GYM.fee);
    p.gym = true;
    toast('🏋️ ジムに入会しました！');
  }
  savePlayer();
  render();
}

function fmtDate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return `${m}月${d}日`;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function toast(msg, ms = 2600) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.hidden = true; }, ms);
}

function go(screen) {
  stopTimer();
  if (screen !== 'listen') listenStop();
  S.screen = screen;
  render();
  window.scrollTo(0, 0);
}

const LONG_SEC = IS_AP ? 'A-1' : 'A-2';  // 大規模インシデントの出題元（支援士＝午前Ⅱ1回分、応用情報＝午前1回分から25問）
function examsA2() {
  const map = new Map();
  for (const q of S.questions) {
    if (q.section !== LONG_SEC) continue;
    if (!map.has(q.exam)) map.set(q.exam, 0);
    map.set(q.exam, map.get(q.exam) + 1);
  }
  return [...map.entries()].map(([exam, n]) => ({ exam, n }));
}

// その問題をこれまでに解いた記録（回数・正解数・前回の正誤）
function qStats(id) {
  const hs = S.player.history.filter(h => h.id === id);
  if (!hs.length) return null;
  const ok = hs.filter(h => h.correct).length;
  const last = hs[hs.length - 1];
  return { id, n: hs.length, ok, rate: Math.round((ok / hs.length) * 100), lastCorrect: !!last.correct, lastAt: last.at };
}

// 直近の正解数：各問題の「最後に解いたとき」が正解なら1問と数える（前に正解でも、最後が不正解なら数えない）
function lastResultMap() {
  const m = new Map();
  for (const h of S.player.history) m.set(h.id, !!h.correct);
  return m;
}
function recentStats(ids, lm = lastResultMap()) {
  const n = ids.length;
  const ok = ids.filter(id => lm.get(id) === true).length;
  const tried = ids.filter(id => lm.has(id)).length;
  return { n, ok, tried, pct: n ? Math.round(ok / n * 100) : 0 };
}
function recentHtml(st) {
  return `<span class="small muted">直近の正解 <b>${st.ok}</b>/${st.n}問（${st.pct}%）・挑戦済み ${st.tried}問</span>`;
}

function qStatsHtml(st) {
  if (!st) return '<div class="qstat new">はじめての問題</div>';
  const mv = masteryMap().get(st.id);
  return `<div class="qstat">${mv ? masteryHtml(mv) + '　' : ''}前回 ${st.lastCorrect ? '<b class="ok">○ 正解</b>' : '<b class="ng">× 不正解</b>'}（${esc((st.lastAt || '').slice(5, 10).replace('-', '/'))}）　これまで ${st.ok}/${st.n}回正解（${st.rate}%）</div>`;
}

function renderList() {
  const sec = IS_AP ? 'AP' : (S.listSec || 'A-1');
  const state = S.listState || 'all';
  const items = [];
  if (sec === 'B') {
    for (const c of playableCases()) for (const q of caseQuestions(c)) {
      items.push({ id: q.id, title: `${c.seminar ? 'セミナー' : `${c.exam} ${c.part || '午後'}問${c.number}`} ${q.label}`, sub: q.prompt, caseId: c.id, st: qStats(q.id) });
    }
  } else if (sec === 'AP') {
    // 応用情報の午前：その回の80問を、応用情報の問番号で並べる（支援士の午前Ⅰと同じ問題も含める）
    const rows = [];
    for (const q of S.questions) {
      if (q.exam.startsWith('応用情報')) rows.push({ q, exam: q.exam, n: q.number, dup: '' });
      for (const a of IS_AP ? [] : q.ap || []) rows.push({ q, exam: a.exam, n: a.number, dup: `支援士 ${q.exam} 午前Ⅰ 問${q.number}と同じ` });
    }
    rows.sort((a, b) => b.exam.localeCompare(a.exam) || a.n - b.n);
    for (const r of rows) items.push({ id: r.q.id, title: `${r.exam} 問${r.n}`, sub: `${r.q.field || ''}　${r.dup ? `［${r.dup}］` : ''}${r.q.question.slice(0, 40)}…`, st: qStats(r.q.id) });
  } else {
    for (const q of S.questions.filter(x => x.section === sec && !x.exam.startsWith('応用情報')).sort((a, b) => a.exam.localeCompare(b.exam) || a.number - b.number)) {
      items.push({ id: q.id, title: `${q.exam} 問${q.number}`, sub: `${q.field || ''}　${q.question.slice(0, 40)}…`, st: qStats(q.id) });
    }
  }
  const shown = items.filter(it => state === 'all' || (state === 'new' && !it.st) || (state === 'wrong' && it.st && !it.st.lastCorrect));
  const tab = (key, label, cur, attr) => `<button class="${cur === key ? 'on' : ''}" ${attr}="${key}">${label}</button>`;
  return `
    <div class="topbar">
      <button class="btn ghost" data-go="home">← 戻る</button>
      <div class="title">問題一覧</div>
      <span style="width:48px"></span>
    </div>
    ${IS_AP ? '' : `<div class="meal-tabs">${tab('A-1', '午前Ⅰ', sec, 'data-list-sec')}${tab('A-2', '午前Ⅱ', sec, 'data-list-sec')}${tab('B', '午後', sec, 'data-list-sec')}${tab('AP', '応用情報', sec, 'data-list-sec')}</div>`}
    <div class="meal-tabs" style="margin-bottom:10px">${tab('all', `すべて`, state, 'data-list-state')}${tab('new', '未挑戦', state, 'data-list-state')}${tab('wrong', '前回×', state, 'data-list-state')}</div>
    <p class="small muted">${shown.length}問 ／ ${sec === 'B' ? '事件ファイルの設問。タップで内容を見る' : 'タップで問題と解説を見る・1問だけ解ける'}</p>
    <div class="card">
      ${shown.map(it => `
        <button class="list-row" ${sec === 'B' ? `data-qview="case:${esc(it.caseId)}:${esc(it.id)}"` : `data-qview="${esc(it.id)}"`}>
          <span class="mark">${!it.st ? '<span class="muted">－</span>' : it.st.lastCorrect ? '<b style="color:var(--good)">○</b>' : '<b style="color:var(--bad)">×</b>'}</span>
          <span class="body"><b>${esc(it.title)}</b>${it.st ? ` <span class="small muted">${it.st.ok}/${it.st.n}回（${it.st.rate}%）</span>` : ''}<br><span class="small muted">${esc(it.sub)}</span></span>
        </button>`).join('') || '<p class="small muted">該当する問題はありません</p>'}
    </div>`;
}

function renderQView() {
  const key = S.qview || '';
  const back = `<div class="topbar"><button class="btn ghost" data-go="list">← 一覧へ</button><div class="title">問題</div><span style="width:48px"></span></div>`;
  if (key.startsWith('case:')) {
    const [, cid, qid] = key.split(':');
    const c = S.cases.find(x => x.id === cid);
    const q = c && caseQuestions(c).find(x => x.id === qid);
    if (!q) return back;
    const correct = q.choices.find(x => x.correct);
    return `${back}
      <div class="card">
        <div class="qmeta">${esc(c.seminar ? 'セミナー' : `${c.exam} ${c.part || '午後'}問${c.number}`)} ${esc(q.label)}「${esc(c.title)}」</div>
        ${qStatsHtml(qStats(q.id))}
        <div class="question">${esc(q.prompt)}</div>
        ${S.qviewShow ? `
          <p class="small muted">正しい対応</p><div class="explain" style="border:1px solid var(--good)">${esc(correct.text)}</div>
          <p class="small muted">${c.seminar ? '模範解答' : 'IPAの解答例'}</p><div class="explain"><b>${esc(q.answer)}</b></div>
          <div class="explain"><span class="ai-badge">AI生成の解説・誤りの可能性あり</span><p class="small" style="white-space:pre-wrap">${esc(q.explanation || '')}</p></div>
        ` : '<button class="btn secondary" data-qshow>答えと解説を見る</button>'}
        <p class="small muted">事件ファイルは場面の流れの中で解く形式です。任務選択から「${esc(c.title)}」を選んでください。</p>
      </div>`;
  }
  const q = S.questions.find(x => x.id === key);
  if (!q) return back;
  return `${back}
    ${(S.situations || {})[q.id] ? `<div class="scene"><b>📍 現場</b>　<span style="white-space:pre-wrap">${esc(S.situations[q.id])}</span></div>` : ''}
    <div class="card">
      <div class="qmeta">${esc(q.exam)} 科目${esc(q.section)} 問${esc(q.number)}${q.field ? `・${esc(q.field)}` : ''}</div>
      ${qStatsHtml(qStats(q.id))}
      <div class="question">${esc(q.question)}</div>
      ${q.figure ? `<a href="figures/${encodeURIComponent(q.figure)}" target="_blank" rel="noopener"><img class="figure" src="figures/${encodeURIComponent(q.figure)}" alt="問題の図表"></a>` : ''}
      ${q.choices.map((c, i) => `<div class="choice ${S.qviewShow && KANA[i] === q.answer ? 'correct' : ''}"><span class="kana">${KANA[i]}</span><span>${esc(c)}</span></div>`).join('')}
      <button class="btn" data-practice="${esc(q.id)}">この1問を解く（制限時間なし・ptは動かない）</button>
      ${S.qviewShow ? `
        <p class="small">正解は <b>${esc(q.answer)}</b></p>
        <div class="explain"><span class="ai-badge">AI生成の解説・誤りの可能性あり</span><p class="small" style="white-space:pre-wrap">${esc(q.explanation || '解説はまだありません。')}</p></div>
      ` : '<button class="btn secondary" data-qshow>答えと解説を見る</button>'}
    </div>`;
}

function renderStats() {
  const p = S.player;
  const caseQ = new Map();
  for (const c of S.cases) for (const q of caseQuestions(c)) caseQ.set(q.id, { label: `${c.seminar ? 'セミナー' : `${c.part || '午後'}問${c.number}`} ${q.label}`, field: c.seminar ? 'セミナー' : `事件ファイル（${c.exam}）` });
  const qById = new Map(S.questions.map(q => [q.id, q]));
  const ids = [...new Set(p.history.map(h => h.id))];
  const rows = ids.map(id => {
    const st = qStats(id);
    const q = qById.get(id);
    const cq = caseQ.get(id);
    return { id, st, name: q ? `${q.exam} ${q.section} 問${q.number}` : cq ? cq.label : id, field: q ? (q.field || '不明') : cq ? cq.field : '不明' };
  });
  const fields = {};
  for (const r of rows) {
    const f = fields[r.field] = fields[r.field] || { n: 0, ok: 0 };
    f.n += r.st.n; f.ok += r.st.ok;
  }
  const only = S.statsFilter || 'all';
  const mm = masteryMap();
  const shown = rows.filter(r => only === 'all' || (only === 'wrong' && !r.st.lastCorrect) || (only === 'learn' && !isMastered(mm.get(r.id))))
    .sort((a, b) => a.st.rate - b.st.rate);
  return `
    <div class="topbar">
      <button class="btn ghost" data-go="home">← 戻る</button>
      <div class="title">成績</div>
      <span style="width:48px"></span>
    </div>
    ${masteryCardHtml()}
    <div class="card">
      <h3>任務ごとの正答率（これまで全部）</h3>
      ${modeRatesHtml(modeRates(p.history)) || '<p class="small muted">まだ記録がありません</p>'}
    </div>
    <div class="card">
      <h3>賞与の記録</h3>
      ${(p.bonusLog || []).length ? p.bonusLog.slice().reverse().map(b => `
        <details class="mock-ans">
          <summary><b>${esc(b.label)}</b>　手取り ${man(b.net)}（月給の${b.months}か月分）　正答率 ${Math.round(b.rate * 100)}%</summary>
          <p class="small muted">評価期間 ${esc(b.period)}・${b.answered}問・${esc(b.role)}・額面 ${man(b.gross)}</p>
          ${modeRatesHtml(b.byMode)}
        </details>`).join('') : '<p class="small muted">まだ賞与をもらっていません（6月末・12月末に出ます）</p>'}
    </div>
    <div class="card">
      <h3>分野ごとの正答率</h3>
      ${Object.keys(fields).length ? `<table class="kv">${Object.entries(fields).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n).map(([f, v]) => `<tr><td>${esc(f)}</td><td>${Math.round(v.ok / v.n * 100)}%（${v.ok}/${v.n}）</td></tr>`).join('')}</table>` : '<p class="small muted">まだ記録がありません</p>'}
    </div>
    <div class="card">
      <h3>問題ごと（正答率の低い順）</h3>
      <div class="bet-row" style="margin-bottom:8px">
        <button class="btn ${only === 'all' ? '' : 'secondary'} small" data-stats="all">すべて（${rows.length}）</button>
        <button class="btn ${only === 'wrong' ? '' : 'secondary'} small" data-stats="wrong">前回まちがえた（${rows.filter(r => !r.st.lastCorrect).length}）</button>
        <button class="btn ${only === 'learn' ? '' : 'secondary'} small" data-stats="learn">まだ覚えていない（${rows.filter(r => !isMastered(mm.get(r.id))).length}）</button>
      </div>
      ${shown.map(r => `<div class="log-item">${r.st.lastCorrect ? '<b style="color:var(--good)">○</b>' : '<b style="color:var(--bad)">×</b>'} ${esc(r.name)} <span class="muted small">${esc(r.field)}</span><br><span class="small">${masteryHtml(mm.get(r.id))}</span>　<span class="small muted">これまで ${r.st.ok}/${r.st.n}回正解（${r.st.rate}%）</span></div>`).join('') || '<p class="small muted">該当なし</p>'}
    </div>
  `;
}

/* ---------------- 画面: ホーム ---------------- */

/* ---------------- 勉強計画（本物の日付で動く） ---------------- */
// 令和8年度後期（CBT）：科目A 2027/2/20〜3/2、科目B 2027/3/16〜3/28（12/6 相談スレッドで決めた計画）
const PLAN = {
  examA: '2027-02-20', examB: '2027-03-16',
  weekdayMin: 60, weekendMin: 120,
  phases: [
    { until: '2027-01-11', name: '午前Ⅱを1周＋土曜に午後1問',
      weekday: '午前Ⅱ（セキュリティ・ネットワーク）を中心に。「大規模インシデント」で1回分ずつ、または分野別の「🛡攻撃者との攻防」「🌐ネットワーク障害」', saturday: '事件ファイルを1問' },
    { until: '2027-02-19', name: '午前Ⅰ＋午前Ⅱの間違い直し',
      weekday: '「朝のアラート」と分野別の任務で午前Ⅰの範囲を。間違えた問題は「検証ラボ」で', saturday: '2月13日ごろに模試（科目A-1・A-2）', mockFrom: '2027-02-13' },
    { until: '2027-03-15', name: '午後に集中（週2問）＋模試',
      weekday: '事件ファイルを週2問。合間に検証ラボで午前の復習', saturday: '模試（科目B）' },
    { until: '2027-03-28', name: '科目B本番期間', weekday: '新しいことはせず、間違えた問題の見直しだけ', saturday: '体調を整える' },
  ],
};
// 応用情報 令和8年度後期（CBT・応用情報としては最後の回）：科目A 2027/2/6〜2/19、科目B 3/3〜3/15（申込 1/27〜2/16）
if (IS_AP) Object.assign(PLAN, {
  examA: '2027-02-06', examB: '2027-03-03',
  phases: [
    { until: '2027-01-17', name: '午前を1周（苦手分野から）',
      weekday: '「朝のアラート」と分野別の任務で。計算の多い「🖥サーバ室トラブル」と、量の多い「🏢経営企画からの相談」を厚めに', saturday: '「大規模インシデント」で1回分から25問' },
    { until: '2027-02-05', name: '間違い直し＋模試',
      weekday: '間違えた問題は「検証ラボ」で。分野別の任務で苦手を埋める', saturday: '模試（応用情報 午前 2024・2025年度の1回分80問）' },
    { until: '2027-02-19', name: '科目A 受験期間', weekday: '新しいことはせず、間違えた問題の見直しだけ', saturday: '体調を整える' },
    { until: '2027-03-15', name: '科目B（午後）', weekday: '午後の記述問題（取り込み後）。合間に午前の復習', saturday: '午後の問題を1問' },
  ],
});
function daysUntil(dateStr) {
  return Math.ceil((new Date(dateStr + 'T00:00:00') - new Date(todayStr() + 'T00:00:00')) / 86400000);
}
function todayStudyMin(p) {
  const t = todayStr();
  let sec = 0;
  for (const h of p.history) {
    if (!h.at || todayStr(new Date(h.at)) !== t) continue;
    sec += h.mode === 'case' ? 180 : Math.min(Number(h.sec) || 0, 300);  // 事件ファイルの設問は1問3分とみなす
  }
  for (const m of p.mockLog || []) if (m.at && todayStr(new Date(m.at)) === t) sec += m.sec || 0;
  return Math.round(sec / 60);
}
function planHtml(p) {
  const today = todayStr();
  const phase = PLAN.phases.find(x => today <= x.until);
  if (!phase) return '';
  const dow = new Date().getDay();
  const weekend = dow === 0 || dow === 6;
  const goal = weekend ? PLAN.weekendMin : PLAN.weekdayMin;
  const done = todayStudyMin(p);
  const a = daysUntil(PLAN.examA), b = daysUntil(PLAN.examB);
  return `
    <div class="card plan-card">
      <div class="plan-count">${a > 0 ? `科目Aまで <b>${a}</b>日` : '科目A 受験期間'}　／　${b > 0 ? `科目Bまで <b>${b}</b>日` : '科目B 受験期間'}</div>
      <div class="small">今日のノルマ（${weekend ? '休日' : '平日'}）：<b>${done}</b> / ${goal}分 ${done >= goal ? '✅ 達成！' : ''}</div>
      <div class="bar"><span style="width:${Math.min(100, done / goal * 100)}%"></span></div>
      <div class="small" style="margin-top:6px">📅 今の時期：<b>${esc(phase.name)}</b>（〜${esc(phase.until.slice(5).replace('-', '/'))}）</div>
      <div class="small muted">今日やること：${esc(dow === 6 ? phase.saturday : phase.weekday)}</div>
    </div>`;
}

/* ---------------- 用語カード（すきま時間用。評価・時間・お金は動かない） ---------------- */
function cardDeck(deck) {
  if (deck === 'wrong') {
    const byId = new Map(S.questions.map(q => [q.id, q]));
    return learningIds().filter(id => byId.has(id)).map(id => {
      const q = byId.get(id);
      return { key: 'q:' + id, front: q.question, choices: q.choices, back: `正解：${q.answer}　${q.choices[KANA.indexOf(q.answer)] || ''}`, note: q.explanation || '', meta: `${q.exam} ${q.section} 問${q.number}・${q.field || ''}` };
    });
  }
  return (S.terms || []).filter(t => deck === 'all' || t.g === deck).map(t => ({ key: 't:' + t.t, front: t.t, back: t.d, meta: t.g }));
}
function cardsStart(deck) {
  const known = S.player.cardKnown || {};
  const cards = cardDeck(deck);
  // まだ覚えていないカードを先に、その中はランダム
  const order = shuffle(cards).sort((a, b) => (known[a.key] || 0) - (known[b.key] || 0));
  S.cards = { deck, list: order, i: 0, show: false, ok: 0, ng: 0 };
  render();
}
function cardMark(ok) {
  const c = S.cards;
  const card = c.list[c.i];
  const known = S.player.cardKnown = S.player.cardKnown || {};
  known[card.key] = ok ? (known[card.key] || 0) + 1 : 0;
  if (ok) c.ok++; else { c.ng++; c.list.push(card); }  // 「まだ」はもう一度うしろに回す
  savePlayer();
  c.i++; c.show = false;
  render();
}
function renderCards() {
  const c = S.cards;
  const decks = [['all', 'ぜんぶ'], ['攻撃', '攻撃'], ['Web', 'Web'], ['暗号・認証', '暗号・認証'], ['管理', '管理'], ['ネットワーク', 'ネットワーク'], ['システム', 'システム'], ['開発・DB', '開発・DB'], ['マネジメント', 'マネジメント'], ['ストラテジ', 'ストラテジ'], ['法規', '法規'], ['wrong', '❌ まだ覚えていない問題']];
  const known = S.player.cardKnown || {};
  const top = `<div class="topbar"><button class="btn ghost" data-go="home">← 戻る</button><div class="title">用語カード</div><span style="width:48px"></span></div>`;
  if (!c || c.i >= c.list.length) {
    return `${top}
      ${c && c.list.length ? `<div class="card"><b>おつかれさま！</b><p class="small">覚えた ${c.ok}枚・まだ ${c.ng}回</p></div>` : ''}
      <div class="card"><p class="small muted">表を見て意味を思い出し、裏をめくって確認します。「まだ」にしたカードは、もう一度出てきます。評価pt・日付・お金は動きません。</p></div>
      ${decks.map(([k, name]) => { const list = cardDeck(k); const kn = list.filter(x => (known[x.key] || 0) > 0).length; return `<button class="btn secondary theme-btn" data-cards="${esc(k)}" ${list.length ? '' : 'disabled'}>${esc(name)}<br><span class="small muted">${list.length}枚・覚えた ${kn}枚</span></button>`; }).join('')}`;
  }
  const card = c.list[c.i];
  return `${top}
    <div class="small muted">${c.i + 1} / ${c.list.length}枚　${esc(card.meta || '')}</div>
    <div class="card flash ${c.show ? 'back' : ''}">
      <div class="flash-front">${esc(card.front)}</div>
      ${card.choices ? card.choices.map((x, i) => `<div class="small">${KANA[i]} ${esc(x)}</div>`).join('') : ''}
      ${c.show ? `<hr><div class="flash-back">${esc(card.back)}</div>${card.note ? `<p class="small muted" style="white-space:pre-wrap">${esc(card.note)}</p>` : ''}` : ''}
    </div>
    ${c.show ? `<div class="mock-nav"><button class="btn secondary" data-card-ng>🤔 まだ</button><button class="btn" data-card-ok>👍 覚えた</button></div>`
      : `<button class="btn" data-card-flip>裏をめくる</button>`}
    <button class="btn ghost" data-card-quit>やめる</button>`;
}

/* ---------------- 耳で聞く（ランニング用の音声モード） ----------------
   iPhoneに入っている読み上げ機能(speechSynthesis)で、問題→考える間→正解と解説 を自動で流す。
   画面に触らなくても進む。評価pt・日付・お金は動かない。図のある問題は耳だけでは解けないので出さない。 */
const LISTEN = {
  waits: [3, 5, 8, 12],      // 考える時間（秒）
  rates: [0.9, 1.0, 1.2, 1.4], // 話す速さ
  gapAfter: 2,               // 解説のあと次の問題までの間（秒）
};
const LISTEN_KEY = 'sekisupe-rpg-listen';
function listenPrefs() {
  let p = {};
  try { p = JSON.parse(localStorage.getItem(LISTEN_KEY) || '{}'); } catch (e) { /* 壊れていたら初期値 */ }
  return { wait: 5, rate: 1.0, expl: true, ...p };
}
function listenSetPref(k, v) {
  const p = { ...listenPrefs(), [k]: v };
  localStorage.setItem(LISTEN_KEY, JSON.stringify(p));
  render();
}
function listenable(q) { return !q.figure && !q.mock && q.choices && q.choices.length === 4; }
function listenDeck(deck) {
  const byId = new Map(S.questions.map(q => [q.id, q]));
  const last = lastResultMap();
  let qs;
  if (deck === 'wrong') qs = learningIds().filter(id => byId.has(id)).map(id => byId.get(id));
  else if (deck === 'terms') return shuffle((S.terms || []).map(t => ({ term: t })));
  else qs = S.questions.filter(q => q.section === deck);
  qs = qs.filter(listenable);
  // 前回まちがえた→まだ解いていない→前回正解 の順、その中はランダム
  const rank = q => (last.get(q.id) === false ? 0 : last.has(q.id) ? 2 : 1);
  return shuffle(qs).sort((a, b) => rank(a) - rank(b));
}
// 読み上げ用に記号を整える
function speakable(s) {
  return String(s || '')
    .normalize('NFKC')
    .replace(/[〔［\[]/g, '「').replace(/[〕］\]]/g, '」')
    .replace(/\s+/g, ' ')
    .trim();
}
// 1問を「話す/待つ」の並びにする
function listenSteps(item, pr) {
  if (item.term) {
    const t = item.term;
    return [{ say: `用語。${speakable(t.t)}。` }, { wait: pr.wait }, { say: speakable(t.d), main: true }, { wait: LISTEN.gapAfter, gap: true }];
  }
  const q = item;
  const ai = KANA.indexOf(q.answer);
  const steps = [
    { say: `${q.exam}、${q.section === 'A-2' ? '午前2' : '午前1'}、問${q.number}。${q.field ? q.field + '。' : ''}` },
    { say: speakable(q.question) },
    ...q.choices.map((c, i) => ({ say: `${KANA[i]}、${speakable(c).replace(/。$/, '')}。` })),
    { say: '考えてください。' },
    { wait: pr.wait },
    { say: `正解は、${q.answer}。${speakable(q.choices[ai]).replace(/。$/, '')}。`, main: true },
  ];
  if (pr.expl && q.explanation) steps.push({ say: speakable(q.explanation) });
  steps.push({ wait: LISTEN.gapAfter, gap: true });
  return steps;
}
// 長い文はiPhoneで途中で止まることがあるので「。」で区切って話す
function chunks(text) {
  return text.split(/(?<=[。！？])/).map(s => s.trim()).filter(s => s && s !== '。');
}
function jaVoice() {
  const vs = (window.speechSynthesis && speechSynthesis.getVoices()) || [];
  return vs.find(v => /ja[-_]JP/i.test(v.lang) && /Kyoko|O-ren|Otoya|Hattori/i.test(v.name)) || vs.find(v => /^ja/i.test(v.lang)) || null;
}
async function wakeOn() {
  try { if ('wakeLock' in navigator && !S.listen.lock) S.listen.lock = await navigator.wakeLock.request('screen'); } catch (e) { /* 使えない端末では何もしない */ }
}
function wakeOff() {
  try { if (S.listen && S.listen.lock) { S.listen.lock.release(); S.listen.lock = null; } } catch (e) { /* 無視 */ }
}
function listenStart(deck) {
  if (!('speechSynthesis' in window)) return toast('この端末では読み上げが使えません');
  const list = listenDeck(deck);
  if (!list.length) return toast('流せる問題がありません');
  listenStop();
  S.listen = { deck, list, i: 0, step: 0, playing: false, token: 0, phase: '', done: 0, lock: null };
  S.screen = 'listen';
  listenPlay();
}
function listenPlay() {
  const L = S.listen;
  if (!L) return;
  L.playing = true;
  L.step = 0; // 一時停止から再開するときは、その問題の最初から
  L.phase = '';
  wakeOn();
  listenRun(++L.token);
  render();
}
function listenPause() {
  const L = S.listen;
  if (!L) return;
  L.playing = false;
  L.token++;
  clearTimeout(L.timer);
  speechSynthesis.cancel();
  wakeOff();
  render();
}
function listenStop() {
  const L = S.listen;
  if (!L) return;
  L.token++;
  L.playing = false;
  clearTimeout(L.timer);
  try { speechSynthesis.cancel(); } catch (e) { /* 無視 */ }
  wakeOff();
}
function listenSkip(delta) {
  const L = S.listen;
  if (!L) return;
  L.i = Math.max(0, Math.min(L.list.length, L.i + delta));
  if (L.i >= L.list.length) { listenStop(); return render(); }
  if (L.playing) { L.token++; clearTimeout(L.timer); speechSynthesis.cancel(); listenPlay(); } else render();
}
function listenRun(token) {
  const L = S.listen;
  if (!L || token !== L.token || !L.playing) return;
  if (L.i >= L.list.length) { listenStop(); speakOnce('おつかれさまでした。'); return render(); }
  const steps = listenSteps(L.list[L.i], listenPrefs());
  if (L.step >= steps.length) { L.i++; L.done++; L.step = 0; L.phase = ''; render(); return listenRun(token); }
  const st = steps[L.step];
  const next = () => { if (token !== L.token) return; L.step++; listenRun(token); };
  if (st.wait) {
    if (!st.gap) { L.phase = 'think'; updateListenPhase(); }
    L.timer = setTimeout(next, st.wait * 1000);
    return;
  }
  if (st.main && L.phase !== 'answer') { L.phase = 'answer'; render(); }
  else if (!st.main && L.phase !== 'answer') { L.phase = 'question'; updateListenPhase(); }
  const parts = chunks(st.say);
  const say = (k) => {
    if (token !== L.token) return;
    if (k >= parts.length) return next();
    const u = new SpeechSynthesisUtterance(parts[k]);
    u.lang = 'ja-JP';
    const v = jaVoice();
    if (v) u.voice = v;
    u.rate = listenPrefs().rate;
    let ended = false;
    const end = () => { if (ended) return; ended = true; say(k + 1); };
    u.onend = end;
    u.onerror = end;
    speechSynthesis.speak(u);
  };
  say(0);
}
function speakOnce(text) {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ja-JP';
  const v = jaVoice();
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}
function updateListenPhase() {
  const el = document.getElementById('listenPhase');
  if (el) el.textContent = listenPhaseLabel();
}
function listenPhaseLabel() {
  const L = S.listen;
  if (!L.playing) return '⏸ 一時停止中';
  return { question: '🔊 問題を読んでいます', think: '🤔 考える時間', answer: '✅ 正解と解説' }[L.phase] || '🔊';
}

/* 画面を消しても聞ける「用語の音声」(audio/*.mp3, tools/make_audio.py で作る)。
   <audio> はふつうの音楽と同じ扱いなので、画面をロックしても鳴り続け、ロック画面やイヤホンのボタンで操作できる。
   画面を描き直しても止まらないよう、#app の外に1つだけ置く。 */
function termAudioEl() {
  let bar = document.getElementById('audioBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'audioBar';
    bar.className = 'audio-bar';
    bar.innerHTML = '<div class="small" id="audioTitle"></div><audio id="termAudio" controls preload="none"></audio><button class="btn ghost" id="audioClose">✕ 閉じる</button>';
    document.body.appendChild(bar);
    const a = bar.querySelector('audio');
    a.addEventListener('ended', () => {
      const cur = (S.audioIndex || []).find(x => x.file === S.audioNow);
      const list = (S.audioIndex || []).filter(x => cur && (x.kind || 'terms') === (cur.kind || 'terms')); // 同じ種類の中で次へ
      const i = list.findIndex(x => x.file === S.audioNow);
      const mode = listenPrefs().loop || 'all';
      if (i < 0 || mode === 'off' && i + 1 >= list.length) return;
      termAudioPlay(list[(i + 1) % list.length].file); // 続けて次の分野へ（全部ループなら最後のあと最初に戻る）
    });
    bar.querySelector('#audioClose').addEventListener('click', () => { a.pause(); bar.style.display = 'none'; S.audioNow = null; render(); });
  }
  return bar;
}
function termAudioPlay(file) {
  const item = (S.audioIndex || []).find(x => x.file === file);
  if (!item) return;
  const bar = termAudioEl();
  const a = bar.querySelector('audio');
  bar.style.display = '';
  stopSpeechForAudio();
  S.audioNow = file;
  bar.querySelector('#audioTitle').textContent = `🎧 ${AUDIO_KINDS[item.kind || 'terms'].label} ${item.g}（${item.n}${item.kind === 'list' ? '問' : '語'}）`;
  a.loop = (listenPrefs().loop || 'all') === 'one';
  a.src = file;
  a.play().catch(() => toast('▶を押して再生してください'));
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: `${AUDIO_KINDS[item.kind || 'terms'].label} ${item.g}`, artist: IS_AP ? '応用情報RPG' : 'セキスペ・インシデントRPG', artwork: [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] });
  }
  render();
}
function stopSpeechForAudio() { if (S.listen) { listenStop(); } }
function audioMin(sec) { return Math.max(1, Math.round(sec / 60)); }
const AUDIO_KINDS = {
  memo: { tab: '🔁 丸暗記', label: '丸暗記', title: '🔁 丸暗記（1語を3回くり返す）', note: '用語→ひとことの答え、を3回。2回目からは答えの前に間があるので、先に声に出して言ってみてください。' },
  list: { tab: '🔢 一問一答', label: '丸暗記', title: '🔢 まとめて覚える（ポート番号など）', note: '「〜は？」→間→答え。全体を2周します。' },
  terms: { tab: '📖 解説つき', label: '用語', title: '📖 聞いて理解する（解説つき）', note: '用語→間→くわしい解説。初めての用語を理解するのに向いています。' },
};
function termAudioHtml() {
  const all = S.audioIndex || [];
  if (!all.length) return '';
  const loop = listenPrefs().loop || 'all';
  const kind = S.audioKind || 'memo';
  const list = all.filter(x => (x.kind || 'terms') === kind);
  return `<div class="card"><h3>🎧 画面を消して聞く（音声）</h3>
    <p class="small muted">ふつうの音楽と同じなので、画面をロックしても止まらず、イヤホンやロック画面で一時停止・早送りできます。</p>
    <div class="mock-nav">${Object.entries(AUDIO_KINDS).map(([k, v]) => `<button class="btn ${kind === k ? '' : 'secondary'}" data-akind="${k}">${v.tab}</button>`).join('')}</div>
    <p class="small"><b>${AUDIO_KINDS[kind].title}</b></p><p class="small muted">${AUDIO_KINDS[kind].note}</p>
    <h3>くり返し</h3><div class="mock-nav">${[['one', 'この1本だけ'], ['all', '全部を順に'], ['off', 'しない']].map(([k, n]) => `<button class="btn ${loop === k ? '' : 'secondary'}" data-lpref="loop" data-lval="${k}">${n}</button>`).join('')}</div>
    ${list.map(x => `<button class="btn ${S.audioNow === x.file ? '' : 'secondary'} theme-btn" data-taudio="${esc(x.file)}">${S.audioNow === x.file ? '🔊' : '▶'} ${esc(x.g)}<br><span class="small muted">${x.n}${x.kind === 'list' ? '問' : '語'}・約${audioMin(x.sec)}分</span></button>`).join('')}
  </div>
  <div class="card"><h3>📱 画面をつけたまま聞く（読み上げ）</h3><p class="small muted">こちらは過去問そのものや、まだ覚えていない問題を読み上げます。画面をロックすると止まります。</p></div>`;
}
function renderListen() {
  const L = S.listen;
  const pr = listenPrefs();
  const top = `<div class="topbar"><button class="btn ghost" data-go="home">← 戻る</button><div class="title">耳で聞く</div><span style="width:48px"></span></div>`;
  if (!L || L.i >= L.list.length) {
    const decks = [['wrong', '❌ まだ覚えていない問題'], ['A-2', '午前Ⅱ（科目A-2）'], ['A-1', IS_AP ? '応用情報 午前' : '午前Ⅰ（科目A-1）'], ['terms', '🃏 用語カード']];
    const opt = (k, vals, fmt) => vals.map(v => `<button class="btn ${pr[k] === v ? '' : 'secondary'}" data-lpref="${k}" data-lval="${v}">${fmt(v)}</button>`).join('');
    return `${top}
      ${L && L.done ? `<div class="card"><b>おつかれさま！</b><p class="small">${L.done}問 聞きました</p></div>` : ''}
      ${termAudioHtml()}
      <div class="card"><p class="small muted">ランニング中など、画面を見られないときの勉強用です。問題と選択肢を読み上げ、考える時間のあとに正解と解説を読み上げて、自動で次へ進みます。図のある問題は出ません。評価pt・日付・お金は動きません。</p>
      <p class="small muted">再生中は画面が消えないようにします。画面をロックすると読み上げが止まることがあるので、画面はつけたままポケットやアームバンドに入れてください。マナーモードでも音は出ます。</p></div>
      <div class="card"><h3>考える時間</h3><div class="mock-nav">${opt('wait', LISTEN.waits, v => v + '秒')}</div>
      <h3>話す速さ</h3><div class="mock-nav">${opt('rate', LISTEN.rates, v => v + '倍')}</div>
      <h3>解説</h3><div class="mock-nav"><button class="btn ${pr.expl ? '' : 'secondary'}" data-lpref="expl" data-lval="1">読む</button><button class="btn ${pr.expl ? 'secondary' : ''}" data-lpref="expl" data-lval="0">正解だけ</button></div></div>
      ${decks.map(([k, name]) => { const n = listenDeck(k).length; return `<button class="btn secondary theme-btn" data-listen="${k}" ${n ? '' : 'disabled'}>▶ ${esc(name)}<br><span class="small muted">${n}${k === 'terms' ? '語' : '問'}${k === 'wrong' || k === 'terms' ? '' : '・前回×とまだ解いていない問題から先に'}</span></button>`; }).join('')}`;
  }
  const item = L.list[L.i];
  const show = L.phase === 'answer' || !L.playing;
  let body;
  if (item.term) {
    body = `<div class="flash-front">${esc(item.term.t)}</div>${show ? `<hr><div class="flash-back">${esc(item.term.d)}</div>` : ''}`;
  } else {
    const q = item;
    body = `<div class="small muted">${esc(q.exam)} ${esc(q.section)} 問${q.number}・${esc(q.field || '')}</div>
      <div style="white-space:pre-wrap;margin:6px 0">${esc(q.question)}</div>
      ${q.choices.map((x, i) => `<div class="small">${KANA[i]} ${esc(x)}</div>`).join('')}
      ${show ? `<hr><div class="flash-back">正解：${esc(q.answer)}　${esc(q.choices[KANA.indexOf(q.answer)] || '')}</div>${q.explanation ? `<p class="small muted" style="white-space:pre-wrap">${esc(q.explanation)}</p>` : ''}` : ''}`;
  }
  return `${top}
    <div class="small muted">${L.i + 1} / ${L.list.length}</div>
    <div class="card listen-phase" id="listenPhase">${listenPhaseLabel()}</div>
    <div class="card">${body}</div>
    <div class="mock-nav">
      <button class="btn secondary" data-lskip="-1">⏮ 前へ</button>
      ${L.playing ? '<button class="btn" data-lpause>⏸ 一時停止</button>' : '<button class="btn" data-lplay>▶ 再生</button>'}
      <button class="btn secondary" data-lskip="1">次へ ⏭</button>
    </div>
    <button class="btn ghost" data-lquit>やめる</button>`;
}
// 画面がまた表示されたとき（ロック解除など）、止まっていたら再開できるようにする
document.addEventListener('visibilitychange', () => {
  const L = S.listen;
  if (!L) return;
  if (document.visibilityState === 'visible' && L.playing) { wakeOn(); if (!speechSynthesis.speaking) listenPlay(); }
  if (document.visibilityState === 'hidden' && L.lock) L.lock = null; // ロックは自動で外れる
});

function renderHome() {
  const p = S.player;
  const r = roleOf(p.role);
  const next = p.role < 7 ? roleOf(p.role + 1) : null;
  const progress = next ? Math.min(100, ((p.points - r.min) / (next.min - r.min)) * 100) : 100;
  const answered = p.history.length;
  const correct = p.history.filter(h => h.correct).length;
  const rate = answered ? Math.round((correct / answered) * 100) : 0;
  const needBackup = p.history.length > 0 && (!p.lastExport || addDays(p.lastExport.slice(0, 10), 7) <= todayStr());
  const sinceBackup = p.lastExport ? Math.round((new Date(todayStr()) - new Date(p.lastExport.slice(0, 10))) / 86400000) : null;
  // ホーム画面から開いていない（Safariのまま）だと、しばらく開かないと記録が消えることがある
  const standalone = window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);

  return `
    <div class="topbar">
      <div class="title">${APP_TITLE}</div>
      <button class="btn ghost" data-go="backup">バックアップ</button>
    </div>
    ${!standalone ? `<div class="card warn-card"><b>📲 ホーム画面に追加して使ってください</b><p class="small">Safariで開いたままだと、しばらく開かない日が続いたときにiPhoneが記録を消すことがあります。共有ボタン →「ホーム画面に追加」から開くと安全です。</p></div>` : ''}
    ${needBackup ? `<div class="card warn-card"><b>💾 ${sinceBackup === null ? 'まだ一度もバックアップしていません' : `最後のバックアップから${sinceBackup}日たっています`}</b><p class="small">記録が消えたときのために、週1回は書き出しておきましょう。</p><button class="btn secondary" data-go="backup">バックアップへ</button></div>` : ''}

    <div class="card">
      <div class="role-step">段階 ${r.step} / 7</div>
      <div class="role-name">${esc(r.name)}</div>
      <div style="margin:10px 0 4px" class="muted small">
        評価pt ${p.points.toLocaleString()}${next ? ` ／ 次の「${esc(next.name)}」まで ${Math.max(0, next.min - p.points).toLocaleString()}pt` : '（最高位）'}
      </div>
      <div class="bar"><span style="width:${progress}%"></span></div>
      ${(() => {
        const nr = nextReviewDays(p);
        const exp = roleForPoints(p.points);
        const hr = halfRates(halfHistory(p, p.gameDays));
        const bl = p.role < 7 ? promoteBlockers(p.role + 1, hr) : [];
        const look = exp > p.role
          ? (bl.length ? `ptは足りている。残りの条件：${esc(bl.join('、'))}` : `<b style="color:var(--good)">昇進圏内（${esc(roleOf(p.role + 1).name)}）</b>`)
          : exp < p.role ? `<b style="color:var(--bad)">このままだと降格（${esc(roleOf(p.role - 1).name)}）</b>` : '現状維持';
        return `<div class="muted small" style="margin-top:6px">次の面談 ${nr ? `${nr.label}（あと${nr.days}日）` : ''}・見込み：${look}</div>`;
      })()}
    </div>

    <div class="card">
      <div class="stat-grid">
        <div class="stat"><div class="label">年収</div><div class="value">${man(r.annual)}<span class="small muted">＋賞与</span></div><div class="small muted">月給 ${man(r.monthly)}×12</div></div>
        <div class="stat"><div class="label">住まい</div><div class="value">${homeOf(p).icon} ${esc(homeOf(p).name)}</div></div>
        <div class="stat"><div class="label">幸福度</div><div class="value">${p.happy >= RULES.happyHigh ? '😄' : p.happy < RULES.happyLow ? '😞' : '🙂'} ${p.happy}<span class="small muted">/100</span></div><div class="small muted">${happyLabel(p.happy)}</div></div>
        <div class="stat"><div class="label">満腹度</div><div class="value">${p.hunger}<span class="small muted">/100</span></div><div class="small muted">${hungerLabel(p.hunger)}</div></div>
        <div class="stat"><div class="label">健康度</div><div class="value">${p.health < HEALTH.low ? '🤒' : '💪'} ${p.health}<span class="small muted">/100</span></div><div class="small muted">${healthLabel(p.health)}${p.sick ? '・体調不良（次の任務pt×0.9）' : ''}</div></div>
        <div class="stat"><div class="label">${p.savings < 0 ? '借金' : '貯金'}</div><div class="value" ${p.savings < 0 ? 'style="color:var(--bad)"' : ''}>${man(p.savings)}</div>${p.savings < 0 ? '<div class="small" style="color:var(--bad)">利息 月2%・ぜいたく禁止</div>' : ''}</div>
        <div class="stat"><div class="label">ゲーム内の日付</div><div class="value">${gameDateLabel(p.gameDays)}</div></div>
        <div class="stat"><div class="label">次の給料日（25日）</div><div class="value">あと${daysToPayday(p)}日</div></div>
        <div class="stat"><div class="label">解いた問題</div><div class="value">${answered}問</div></div>
        <div class="stat"><div class="label">正答率</div><div class="value">${answered ? rate + '%' : '－'}</div></div>
      </div>
    </div>

    ${streakHtml(p)}
    ${planHtml(p)}
    ${masteryCardHtml(true)}
    ${conditionHtml(p)}
    <button class="btn" data-go="select">任務を受ける</button>
    <button class="btn secondary" data-go="shop">🛒 ショップ（貯金 ${man(p.savings)}）</button>
    ${goalHtml(p)}
    <button class="btn secondary" data-go="budget">📒 家計簿（今月の収支）</button>
    <button class="btn secondary" data-go="house">🏠 住まいを選ぶ（家賃 ${man(homeOf(p).rent)}/月）</button>
    ${p.spouse
      ? `<button class="btn secondary" data-go="life">💑 家族（${esc(p.spouse.name)}さん）</button>`
      : `<button class="btn secondary" data-go="life">💍 結婚${marriageCheck(p).every(c => c.ok) ? '（プロポーズできます！）' : 'の条件を見る'}</button>`}
    <button class="btn secondary" data-go="mockmenu">📝 模試（${IS_AP ? '応用情報 午前・80問' : '支援士A-1・A-2・B／応用情報 午前'}）${localStorage.getItem(MOCK_RUN_KEY) ? '　<b>中断中</b>' : ''}</button>
    <button class="btn secondary" data-go="list">📚 問題一覧</button>
    <button class="btn secondary" data-go="cards">🃏 用語カード（すきま時間に）</button>
    <button class="btn secondary" data-go="listen">🎧 耳で聞く（ランニング中に・画面を消してもOK）</button>
    <button class="btn secondary" data-go="stats">📊 成績（問題ごとの正答率）</button>
    <button class="btn secondary" data-go="slot">🎰 インシデント・スロット</button>
    <button class="btn ghost" data-switch-exam>🔁 ${IS_AP ? 'セキスペ（支援士）版' : '応用情報版'}に切り替える<br><span class="small muted">記録は別々に保存されます。いつでも戻れます</span></button>



    ${p.missionLog.length ? `
      <div class="card">
        <h3>最近の任務</h3>
        ${p.missionLog.slice(-5).reverse().map(m => `
          <div class="log-item">
            ${esc(m.at.slice(5, 10).replace('-', '/'))} ${esc(MODES[m.mode]?.name ?? m.mode)}
            ${m.success ? '<span style="color:var(--good)">成功</span>' : '<span style="color:var(--bad)">失敗</span>'}
            ${m.correct}/${m.total}問 ${m.delta >= 0 ? '+' : ''}${m.delta}pt
            ${m.after > m.before ? '⬆昇進' : m.after < m.before ? '⬇降格' : ''}
          </div>`).join('')}
      </div>` : ''}
  `;
}

/* ---------------- 画面: 任務選択 ---------------- */

function renderSelect() {
  const exams = examsA2();
  const lm = lastResultMap();
  const total = S.questions.length;
  return `
    <div class="topbar">
      <button class="btn ghost" data-go="home">← 戻る</button>
      <div class="title">任務選択</div>
      <span style="width:48px"></span>
    </div>

    ${conditionHtml(S.player)}
    <div class="card small">今の役職（${esc(roleOf(S.player.role).name)}）の成功ライン：<b>正答率${Math.round(passRateOf(S.player.role) * 100)}%以上</b><br><span class="muted">役職が上がるたびに厳しくなります（${esc(ROLES[0].name)}40%〜${esc(ROLES[6].name)}70%）</span></div>
    <div class="card mode-card">
      <h2>🌅 ${MODES.short.name}</h2>
      <p class="muted">${MODES.short.sub}。1問${MODES.short.seconds}秒。<br>成功 +${MODES.short.successPt}pt ／ 失敗 ${MODES.short.failPt}pt</p>
      <p>${recentHtml(recentStats(S.questions.map(q => q.id), lm))}</p>
      <button class="btn" data-start="short" ${total ? '' : 'disabled'}>出動する</button>
    </div>

    <div class="card mode-card">
      <h2>🎯 分野別の任務</h2>
      <p class="muted">1つの分野にしぼった10問。まだ解いていない問題が優先で、全部解いたら正答率の低い問題から出ます。場面もその分野に合わせます。1問60秒、7日進みます。<br>成功 +30pt ／ 失敗 −50pt</p>
      ${THEMES.map(t => { const ids = S.questions.filter(q => t.fields.includes(q.field)).map(q => q.id); const st = recentStats(ids, lm); return `
        <button class="btn secondary theme-btn" data-start="${t.key}" ${ids.length >= 10 ? '' : 'disabled'}>${t.icon} ${esc(t.name)}<br><span class="small muted">${esc(t.area)}</span><br>${recentHtml(st)}</button>`; }).join('')}
    </div>

    <div class="card mode-card">
      <h2>🚨 ${MODES.long.name}</h2>
      <p class="muted">${MODES.long.sub}。1問${MODES.long.seconds}秒。<br>成功 +${MODES.long.successPt}pt ／ 失敗 ${MODES.long.failPt}pt、<b style="color:var(--bad)">さらに即1段階降格</b></p>
      ${exams.length ? `
        <label class="small muted" for="exam">出題する回</label>
        <select id="exam">
          ${exams.map(e => { const st = recentStats(S.questions.filter(q => q.section === LONG_SEC && q.exam === e.exam).map(q => q.id), lm); return `<option value="${esc(e.exam)}">${esc(e.exam)}　直近の正解 ${st.ok}/${st.n}問（${st.pct}%）</option>`; }).join('')}
        </select>
        <button class="btn danger" data-start="long">覚悟して出動する</button>
      ` : `<p class="small">${IS_AP ? '応用情報の午前' : '科目A-2'}の問題がまだ取り込まれていません。</p>`}
    </div>

    <div class="card mode-card">
      <h2>🗂 ${MODES.case.name}</h2>
      <p class="muted">${MODES.case.sub}。場面ごとに「どう対応する？」を選ぶと、その判断で被害とストーリーが変わる。時間制限なし。<br>成功 +${MODES.case.successPt}pt ／ 失敗 ${MODES.case.failPt}pt（降格なし）</p>
      ${S.cases.length ? `
        <label class="small muted" for="caseSel">事件</label>
        <select id="caseSel">
          ${playableCases().map(c => { const st = recentStats(caseQuestions(c).map(q => q.id), lm); return `<option value="${esc(c.id)}">${c.seminar ? '🎟 セミナー' : `${esc(c.exam)} ${c.part || '午後'}問${c.number}`}「${esc(c.title)}」${st.tried ? `　${st.ok}/${st.n}` : '　未挑戦'}</option>`; }).join('')}
        </select>
        <button class="btn" data-case-start>捜査を始める</button>
      ` : `<p class="small">${IS_AP ? '応用情報の午後（記述式）はまだ取り込んでいません。午後の問題冊子・解答例・採点講評のPDFがそろったら、支援士版と同じ事件ファイルにします。' : '事件ファイルがまだありません。'}</p>`}
    </div>

    ${S.player.owned.lab ? `
    <div class="card mode-card">
      <h2>🖥 ${MODES.lab.name}</h2>
      <p class="muted">${MODES.lab.sub}。1問${MODES.lab.seconds}秒。<br>成功 +${MODES.lab.successPt}pt ／ 失敗しても減点なし</p>
      <button class="btn" data-start="lab" ${total ? '' : 'disabled'}>検証を始める</button>
    </div>` : ''}

    <p class="muted small">問題データ：${total}問 ／ 事件ファイル：${S.cases.length}件</p>
  `;
}

/* ---------------- バトル ---------------- */

// 一度出した問題は、そのあと最低30問は出さない（12/6 悠斗さん）。足りないときだけ古いものから戻す
// 間違えた問題は早めに復習できるよう10問あければ出す（12/6 悠斗さん）
const REPEAT_GAP = 30;
const REPEAT_GAP_WRONG = 10;
function blockedIds() {
  const h = S.player.history;
  const last = new Map();  // id → { idx, correct }（最後に解いたとき）
  for (let i = Math.max(0, h.length - REPEAT_GAP); i < h.length; i++) last.set(h[i].id, { idx: i, correct: !!h[i].correct });
  const out = new Map();
  for (const [id, v] of last) {
    const gap = h.length - 1 - v.idx;
    if (gap < (v.correct ? REPEAT_GAP : REPEAT_GAP_WRONG)) out.set(id, v.idx);
  }
  return out;
}
function spaced(pool, count) {
  const bl = blockedIds();
  const ok = pool.filter(q => !bl.has(q.id));
  if (ok.length >= count) return ok;
  const older = pool.filter(q => bl.has(q.id)).sort((a, b) => bl.get(a.id) - bl.get(b.id));
  return ok.concat(older.slice(0, count - ok.length));
}


/* 定着（12/8 悠斗さん「勘や消去法で当たって頭に入っていない」）
   1回の正解では「覚えた」にしない。別の日に2回続けて正解したら「覚えた」。間違えたら数え直し。
   覚えるまでは分野別の任務で優先して何度も出る（同じ日にもう一度正解しても1日分としか数えない）。 */
const MASTER_DAYS = 2;
function masteryMap() {
  const m = new Map();  // id → { days: 別の日に続けて正解した日数, lastOkDay, lastCorrect }
  for (const h of S.player.history) {
    const v = m.get(h.id) || { days: 0, lastOkDay: '', lastCorrect: false };
    const day = h.at ? todayStr(new Date(h.at)) : '';
    if (h.correct) {
      if (day !== v.lastOkDay) { v.days++; v.lastOkDay = day; }
    } else { v.days = 0; v.lastOkDay = ''; }
    v.lastCorrect = !!h.correct;
    m.set(h.id, v);
  }
  return m;
}
function masteryCardHtml(short) {
  const mm = masteryMap();
  const ids = new Set(S.questions.map(q => q.id));
  let m = 0, l = 0;
  for (const [id, v] of mm) { if (!ids.has(id)) continue; if (isMastered(v)) m++; else l++; }
  const total = ids.size;
  return `<div class="card"><h3>🧠 覚えた問題 ${m} / ${total}問</h3>
    <p class="small muted">まだ覚えていない ${l}問・まだ解いていない ${total - m - l}問。${short ? '' : '1回当たっただけでは「覚えた」にならず、別の日に2回続けて正解すると「覚えた」になります。覚えるまでは分野別の任務で何度も出ます。'}</p></div>`;
}
function isMastered(v) { return !!v && v.days >= MASTER_DAYS; }
function masteryHtml(v) {
  if (!v) return '';
  if (isMastered(v)) return '<b class="ok">✓ 覚えた</b>';
  if (!v.lastCorrect) return '<span class="ng">まだ（前回×）</span>';
  return `<span class="muted">あと${MASTER_DAYS - v.days}日正解で「覚えた」</span>`;
}
// 覚えていない問題（解いたことはあるが「覚えた」になっていない）
function learningIds(mm = masteryMap()) {
  return [...mm].filter(([, v]) => !isMastered(v)).map(([id]) => id);
}
// 分野別の任務：まだ解いたことのない問題を優先し、足りなければ正答率の低い問題から（同じ正答率ならランダム）
function pickPriority(pool, count) {
  pool = spaced(pool, count);
  const mm = masteryMap();
  const today = todayStr();
  // 覚えていない問題：前回×が先、次に「当たったけどまだ覚えていない」。今日すでに正解した問題は別の日に回す
  const due = pool.filter(q => mm.has(q.id) && !isMastered(mm.get(q.id)) && !(mm.get(q.id).lastCorrect && mm.get(q.id).lastOkDay === today));
  const learn = shuffle(due).sort((a, b) => mm.get(a.id).lastCorrect - mm.get(b.id).lastCorrect || mm.get(a.id).days - mm.get(b.id).days);
  const fresh = shuffle(pool.filter(q => !mm.has(q.id)));
  // 覚えていない問題を最大で半分、残りは初めての問題。足りない分は、覚えた問題の古い順
  const nLearn = Math.min(learn.length, Math.max(Math.ceil(count / 2), count - fresh.length));
  const out = learn.slice(0, nLearn).concat(fresh.slice(0, count - nLearn));
  if (out.length < count) {
    const used = new Set(out.map(q => q.id));
    const rest = pool.filter(q => !used.has(q.id));
    const lastAt = new Map(); S.player.history.forEach((h, i) => lastAt.set(h.id, i));
    rest.sort((a, b) => (isMastered(mm.get(a.id)) - isMastered(mm.get(b.id))) || ((lastAt.get(a.id) ?? -1) - (lastAt.get(b.id) ?? -1)));
    out.push(...rest.slice(0, count - out.length));
  }
  return out;
}

function startBattle(modeKey, onlyId) {
  const mode = MODES[modeKey];
  let qs;
  if (modeKey === 'practice') {
    qs = S.questions.filter(q => q.id === onlyId);
  } else if (modeKey === 'short') {
    qs = shuffle(spaced(S.questions, mode.count)).slice(0, mode.count);
  } else if (modeKey === 'lab') {
    qs = labQuestions(mode.count);
  } else if (mode.theme) {
    qs = shuffle(pickPriority(S.questions.filter(q => mode.theme.fields.includes(q.field)), mode.count));
  } else {
    const exam = document.getElementById('exam')?.value;
    const inExam = S.questions.filter(q => q.section === LONG_SEC && q.exam === exam);
    // 応用情報は1回80問あるので、まだ解いていない・覚えていない問題を優先して25問選び、問番号順に出す
    qs = (IS_AP ? pickPriority(inExam, mode.count).slice(0, mode.count) : inExam)
      .sort((a, b) => a.number - b.number)
      .slice(0, mode.count);
  }
  if (!qs.length) { toast('出題できる問題がありません'); return; }

  S.battle = {
    mode,
    questions: qs,
    index: 0,
    damage: 0,
    streak: 0,
    correct: 0,
    answerPt: 0,
    answered: false,
    lastPick: null,
    lastTimeout: false,
    removed: null,
    deadline: 0,
    startedAt: 0,
    scene: (mode.theme ? mode.theme.scenes : SCENES)[Math.floor(Math.random() * (mode.theme ? mode.theme.scenes : SCENES).length)],
    failedEarly: false,
  };
  go('battle');
  beginQuestion();
}

function beginQuestion() {
  const b = S.battle;
  b.answered = false;
  b.lastPick = null;
  b.lastTimeout = false;
  b.removed = null;
  b.qstat = qStats(b.questions[b.index].id);
  b.startedAt = Date.now();
  b.deadline = b.startedAt + b.mode.seconds * 1000;
  const sc = b.mode.theme ? b.mode.theme.scenes : SCENES;
  b.scene = sc[(sc.indexOf(b.scene) + 1 + Math.floor(Math.random() * (sc.length - 1))) % sc.length];
  render();
  startTimer();
}

function startTimer() {
  stopTimer();
  if (S.battle && S.battle.mode.key === 'practice') return;
  S.timerId = setInterval(() => {
    const b = S.battle;
    if (!b || b.answered) return stopTimer();
    const left = Math.max(0, Math.ceil((b.deadline - Date.now()) / 1000));
    const el = document.getElementById('timer');
    if (el) {
      el.textContent = `残り ${left}秒`;
      el.classList.toggle('low', left <= 10);
    }
    if (left <= 0) answer(null);
  }, 250);
}

function stopTimer() {
  if (S.timerId) clearInterval(S.timerId);
  S.timerId = null;
}

function answer(pickIndex) {
  const b = S.battle;
  if (!b || b.answered) return;
  stopTimer();
  const q = b.questions[b.index];
  const timeout = pickIndex === null;
  const isCorrect = !timeout && KANA[pickIndex] === q.answer;

  b.answered = true;
  b.lastPick = pickIndex;
  b.lastTimeout = timeout;

  if (isCorrect) {
    b.correct++;
    b.streak++;
    const pt = RULES.correctPt + (b.streak >= RULES.streakFrom ? RULES.streakBonusPt : 0);
    b.answerPt += b.removed !== null ? Math.floor(pt * AID_RATE) : pt;
    b.damage = Math.max(0, b.damage + RULES.damageCorrect);
  } else {
    b.streak = 0;
    b.damage = Math.min(RULES.damageMax, b.damage + (timeout ? RULES.damageTimeout : RULES.damageWrong));
  }

  S.player.history.push({
    id: q.id,
    correct: isCorrect,
    timeout,
    at: new Date().toISOString(),
    sec: Math.round((Date.now() - b.startedAt) / 1000),
    mode: b.mode.key,
    g: S.player.gameDays,
  });
  savePlayer();

  if (b.damage >= RULES.damageMax) b.failedEarly = true;
  render();
}

function nextQuestion() {
  const b = S.battle;
  if (b.failedEarly || b.index + 1 >= b.questions.length) return finishBattle(false);
  b.index++;
  window.scrollTo(0, 0);
  beginQuestion();
}

function finishBattle(retreated) {
  stopTimer();
  const b = S.battle;
  if (b.mode.key === 'practice') {
    // 1問練習：評価・時間・お金は動かさず、問題の画面に戻る
    S.battle = null;
    S.qviewShow = true;
    return go('qview');
  }
  const p = S.player;
  const answeredCount = retreated ? b.index + (b.answered ? 1 : 0) : (b.failedEarly ? b.index + 1 : b.questions.length);
  const rate = b.correct / b.questions.length;
  const needRate = passRateOf(p.role);
  const success = !retreated && !b.failedEarly && b.damage < RULES.damageMax && rate >= needRate - 1e-9;

  const hRate = conditionOf(p).rate;
  const wasSick = p.sick;
  p.sick = false;
  const res = applyMission(p, b.mode, success, Math.round(b.answerPt * hRate));
  res.hungerRate = hRate;
  res.needRate = needRate;
  res.sick = wasSick;
  const time = advanceGameTime(p, b.mode.key);
  if (!retreated && b.correct === b.questions.length) time.perfect = givePerfect(p, b.mode.key);
  moodAfterMission(p, res, success, time);
  { const sk = studyStreak(p); if (sk) time.moods.push(sk); }
  const entry = {
    at: new Date().toISOString(),
    mode: b.mode.key,
    success,
    correct: b.correct,
    total: b.questions.length,
    answered: answeredCount,
    damage: b.damage,
    delta: res.delta,
    before: time.review ? time.review.before : res.before,
    after: time.review ? time.review.after : res.after,
    retreated: !!retreated,
  };
  p.missionLog.push(entry);
  savePlayer();

  S.lastResult = { ...entry, res, rate, failedEarly: b.failedEarly, time };
  S.battle = null;
  go('result');
}

function toggleFlag(id) {
  const f = S.player.flagged;
  const i = f.indexOf(id);
  if (i >= 0) f.splice(i, 1); else f.push(id);
  savePlayer();
  render();
}

function renderBattle() {
  const b = S.battle;
  const q = b.questions[b.index];
  const left = Math.max(0, Math.ceil((b.deadline - Date.now()) / 1000));
  const flagged = S.player.flagged.includes(q.id);
  const isLast = b.index + 1 >= b.questions.length;

  const choices = q.choices.map((c, i) => {
    let cls = '';
    if (b.answered) {
      if (KANA[i] === q.answer) cls = 'correct';
      else if (i === b.lastPick) cls = 'wrong';
    }
    if (i === b.removed && !b.answered) return `<button class="choice removed" disabled><span class="kana">${KANA[i]}</span><span>（フォレンジックで除外）</span></button>`;
    return `<button class="choice ${cls}" data-pick="${i}" ${b.answered ? 'disabled' : ''}>
      <span class="kana">${KANA[i]}</span><span>${esc(c)}</span></button>`;
  }).join('');

  let after = '';
  if (b.answered) {
    const ok = !b.lastTimeout && KANA[b.lastPick] === q.answer;
    const verdict = ok ? '封じ込め成功！' : b.lastTimeout ? '時間切れ…被害拡大' : '判断ミス…被害拡大';
    after = `
      <div class="card">
        <div class="verdict ${ok ? 'good' : 'bad'}">${verdict}</div>
        <p class="small">正解は <b>${esc(q.answer)}</b>${ok && b.streak >= RULES.streakFrom ? `（${b.streak}連続正解ボーナス）` : ''}</p>
        ${q.answerVerified === false ? '<p class="small muted">※この回の正解はまだIPAの解答例と突き合わせていません</p>' : ''}
        <div class="explain">
          <span class="ai-badge">AI生成の解説・誤りの可能性あり</span>
          <p class="small" style="white-space:pre-wrap">${q.explanation ? esc(q.explanation) : '解説はまだありません。'}</p>
          <button class="flag-btn ${flagged ? 'on' : ''}" data-flag="${esc(q.id)}">${flagged ? '⚑ 怪しい印をつけました' : '⚐ この解説は怪しい'}</button>
        </div>
        ${b.failedEarly
          ? `<p style="color:var(--bad);font-weight:700">被害ゲージが100に達した。任務失敗。</p><button class="btn danger" data-next>結果を見る</button>`
          : `<button class="btn" data-next>${isLast ? '結果を見る' : '次の対応へ'}</button>`}
      </div>`;
  }

  return `
    <div class="battle-head">
      <span>${esc(b.mode.name)}　${b.index + 1} / ${b.questions.length}問</span>
      <span id="timer" class="timer ${left <= 10 ? 'low' : ''}">${b.answered || b.mode.key === "practice" ? "" : `残り ${left}秒`}</span>
    </div>
    <div class="battle-head"><span>被害ゲージ</span><span>${b.damage} / 100</span></div>
    <div class="bar damage" style="margin-bottom:12px"><span style="width:${b.damage}%"></span></div>

    ${(S.situations || {})[q.id]
      ? `<div class="scene"><b>📍 現場</b>　<span style="white-space:pre-wrap">${esc(S.situations[q.id])}</span></div>`
      : `<div class="scene"><b>事件発生</b>　${esc(b.scene.split('｜')[0])}<br>どう対応する？${b.scene.includes('｜') ? `<div class="scene-tag">📎 こういう事件：${esc(b.scene.split('｜')[1])}</div>` : ''}</div>`}

    <div class="card">
      <div class="qmeta">${esc(q.exam)} 科目${esc(q.section)} 問${esc(q.number)}${q.field ? `・${esc(q.field)}` : ''}</div>
      ${qStatsHtml(b.qstat)}
      <div class="question">${esc(q.question)}</div>
      ${q.figure ? `<a href="figures/${encodeURIComponent(q.figure)}" target="_blank" rel="noopener"><img class="figure" src="figures/${encodeURIComponent(q.figure)}" alt="問題の図表"></a><p class="muted small" style="margin-top:-6px">図をタップすると拡大できます</p>` : ''}
      ${choices}
    </div>

    ${!b.answered && b.removed === null && S.player.items.forensic > 0 ? `<button class="btn secondary" data-forensic>🔍 フォレンジックで誤答を1つ消す（残り${S.player.items.forensic}回・この問題の獲得ptは半分）</button>` : ''}

    ${after}

    ${b.answered ? '' : `<button class="btn ghost" data-retreat>撤退する（任務失敗扱い）</button>`}
  `;
}

/* ---------------- 事件ファイル（科目B） ---------------- */

function caseQuestions(c) {
  return c.scenes.flatMap(sc => sc.questions);
}

function startCase() {
  const id = document.getElementById('caseSel')?.value;
  const c = S.cases.find(x => x.id === id);
  if (!c) return;
  S.caseRun = {
    c, scene: 0, q: 0, line: 0, phase: 'read', memo: '', pick: null, order: [],
    results: [], damage: 0, startedAt: Date.now(), lastResult: null,
  };
  go('case');
}

function curCaseQ() {
  const r = S.caseRun;
  return r.c.scenes[r.scene].questions[r.q];
}

function enterQuestion() {
  const r = S.caseRun;
  r.phase = 'answer';
  r.step = 'write';
  r.memo = '';
  r.pick = null;
  r.hint = false;
  r.removed = null;
  r.qstat = qStats(curCaseQ().id);
  r.order = shuffle(curCaseQ().choices.map((_, i) => i));
}

function caseAdvance() {
  const r = S.caseRun;
  const sc = r.c.scenes[r.scene];
  if (r.phase === 'read' && sc.dialogue && r.line < sc.dialogue.length) {
    r.line++;
    if (r.line < sc.dialogue.length || sc.pages.length) { render(); return; }
  }
  if (r.phase === 'read' && sc.questions.length) {
    r.q = 0; enterQuestion();
  } else if (r.phase === 'review' && r.q + 1 < sc.questions.length) {
    r.q++; enterQuestion();
  } else if (r.scene + 1 < r.c.scenes.length) {
    r.scene++; r.q = 0; r.line = 0; r.phase = 'read';
  } else {
    return finishCase(false);
  }
  render();
  window.scrollTo(0, 0);
}

function caseSubmit() {
  const r = S.caseRun;
  if (r.pick === null) return toast('対応を1つ選んでください');
  const q = curCaseQ();
  const ch = q.choices[r.pick];
  const before = r.damage;
  r.damage = ch.correct
    ? Math.max(0, r.damage + RULES.damageCorrect)
    : Math.min(RULES.damageMax, r.damage + RULES.damageWrong);
  const kws = answerKeywords(q.answer);
  const kwHit = r.memo && kws.length ? kws.filter(k => normKw(r.memo).includes(normKw(k))).length : null;
  r.results.push({ id: q.id, correct: !!ch.correct, pick: r.pick, memo: r.memo, damageBefore: before, aided: r.hint || r.removed !== null, kw: kwHit === null ? null : [kwHit, kws.length] });
  S.player.history.push({ id: q.id, correct: !!ch.correct, at: new Date().toISOString(), sec: 0, mode: 'case', memo: r.memo || undefined, g: S.player.gameDays });
  savePlayer();
  r.phase = 'review';
  render();
  window.scrollTo(0, 0);
}

function caseEnding(damage) {
  return damage < 40 ? 'good' : damage < RULES.damageMax ? 'mid' : 'bad';
}

function finishCase(retreated) {
  const r = S.caseRun;
  const total = caseQuestions(r.c).length;
  const correct = r.results.filter(x => x.correct).length;
  const rate = total ? correct / total : 0;
  const needRate = passRateOf(S.player.role);
  const success = !retreated && r.damage < RULES.damageMax && rate >= needRate - 1e-9;
  const answerPt = r.results.reduce((sum, x) => sum + (x.correct ? (x.aided ? Math.floor(MODES.case.correctPt * AID_RATE) : MODES.case.correctPt) : 0), 0);
  const hRate = conditionOf(S.player).rate;
  const wasSick = S.player.sick;
  S.player.sick = false;
  const res = applyMission(S.player, MODES.case, success, Math.round(answerPt * hRate));
  res.hungerRate = hRate;
  res.needRate = needRate;
  res.sick = wasSick;
  const time = advanceGameTime(S.player, r.c.seminar ? 'seminar' : 'case');
  if (!retreated && total && correct === total) time.perfect = givePerfect(S.player, r.c.seminar ? 'seminar' : 'case');
  moodAfterMission(S.player, res, success, time);
  { const sk = studyStreak(S.player); if (sk) time.moods.push(sk); }
  const ending = retreated ? 'bad' : caseEnding(r.damage);
  const entry = {
    at: new Date().toISOString(), mode: 'case', caseId: r.c.id, success,
    correct, total, answered: r.results.length, damage: r.damage,
    delta: res.delta, before: time.review ? time.review.before : res.before, after: time.review ? time.review.after : res.after, retreated: !!retreated,
    ending, minutes: Math.round((Date.now() - r.startedAt) / 60000),
  };
  S.player.missionLog.push(entry);
  savePlayer();
  S.lastResult = { ...entry, res, rate, failedEarly: false, endingText: r.c.endings?.[ending] || '', endingFace: r.c.endingFaces?.[ending], caseRef: r.c, time };
  S.caseRun = null;
  go('result');
}

// 記述の自動チェック：IPA解答例から用語（カタカナ・英数字・漢字2字以上）を取り出し、自分の答えに入っているかを見る
const KW_STOP = new Set(['又は', 'ほかに', '正解', '内容', '理由', '問題', '機器', '行番号', '場合', '解答例', '以下', '以上', '該当', 'もの', 'こと']);
function normKw(t) { return (t || '').normalize('NFKC').toLowerCase().replace(/[\s　、。，．・「」『』()（）]/g, ''); }
function answerKeywords(answer) {
  const t = (answer || '').normalize('NFKC').replace(/[^\s／/]{1,8}[:：]/g, ' ');  // 「理由：」などの見出しを除く
  const found = t.match(/[ァ-ヶー]{2,}|[A-Za-z0-9][A-Za-z0-9.+\-_]*[A-Za-z0-9+]|[一-龥々]{2,}/g) || [];
  const out = [];
  for (const w of found) {
    if (KW_STOP.has(w) || /^[0-9]$/.test(w) || /^[a-z]$/i.test(w)) continue;
    if (!out.some(x => normKw(x) === normKw(w))) out.push(w);
  }
  return out.slice(0, 12);
}
function keywordCheckHtml(memo, answer) {
  if (!memo) return '';
  const kws = answerKeywords(answer);
  if (!kws.length) return '';
  const m = normKw(memo);
  const hit = kws.filter(k => m.includes(normKw(k)));
  const pct = Math.round(hit.length / kws.length * 100);
  return `<div class="kw-check"><b>✍ 記述チェック：キーワード ${hit.length}/${kws.length}（${pct}%）</b>
    <div class="small">${kws.map(k => `<span class="kw ${hit.includes(k) ? 'hit' : ''}">${hit.includes(k) ? '✓' : '✗'} ${esc(k)}</span>`).join(' ')}</div>
    <p class="small muted">解答例の言葉が入っているかの目安です（言い換えは数えられません）</p></div>`;
}

function pagesHtml(pages) {
  return pages.map(pg => `<a href="figures/pm/${encodeURIComponent(pg)}" target="_blank" rel="noopener"><img class="figure" loading="lazy" src="figures/pm/${encodeURIComponent(pg)}" alt="問題冊子のページ"></a>`).join('');
}

function charImg(who, face) {
  return `art/chars/${encodeURIComponent(who)}-${encodeURIComponent(face || 'normal')}`;
}

// ノベルゲーム風の舞台：背景＋立ち絵＋名前つき吹き出し
function stageHtml(c, { bg, who, face, text, tap, fx }) {
  const name = who && who !== 'narr' ? (c.cast?.[who] || who) : '';
  return `
    <div class="stage ${fx || ''}" ${tap ? 'data-case-tap' : ''}>
      <div class="stage-view">
        <div class="stage-bg" style="background-image:url('art/bg/${encodeURIComponent(bg || 'office')}.png'),url('art/bg/${encodeURIComponent(bg || 'office')}.svg')"></div>
        ${name ? `<img class="stage-char" src="${charImg(who, face)}.png" data-fb="${charImg(who, 'normal')}.png|${charImg(who, face)}.svg" onerror="const f=(this.dataset.fb||'').split('|').filter(Boolean);if(f.length){this.dataset.fb=f.slice(1).join('|');this.src=f[0]}" alt="${esc(name)}">` : ''}
      </div>
      <div class="stage-box ${name ? '' : 'narr'}">
        ${name ? `<div class="stage-name">${esc(name)}</div>` : ''}
        <div class="stage-text">${esc(text)}</div>
        ${tap ? '<div class="stage-next">▼ タップ</div>' : ''}
      </div>
    </div>`;
}

function renderCase() {
  const r = S.caseRun;
  const c = r.c;
  const sc = c.scenes[r.scene];
  const all = caseQuestions(c);
  const head = `
    <div class="battle-head">
      <span>${c.seminar ? '🎟 セミナー' : `🗂 ${esc(c.exam)} ${c.part || '午後'}問${c.number}`}</span>
      <span>対応 ${r.results.length} / ${all.length}</span>
    </div>
    <div class="battle-head"><span>被害ゲージ</span><span>${r.damage} / 100</span></div>
    <div class="bar damage" style="margin-bottom:12px"><span style="width:${r.damage}%"></span></div>`;

  if (r.phase === 'read' && sc.dialogue && r.line < sc.dialogue.length) {
    const ln = sc.dialogue[r.line];
    if (ln.who && ln.who !== 'narr') r.lastSpeaker = ln;
    return `${head}
      ${r.scene === 0 && r.line === 0 ? `<div class="card"><h2>${esc(c.title)}</h2><p class="small muted">${esc(c.theme)}</p></div>` : ''}
      <div class="scene-title">場面${r.scene + 1}　${esc(sc.title)}</div>
      ${stageHtml(c, { bg: sc.bg, who: ln.who, face: ln.face, text: ln.text, tap: true })}
      <button class="btn ghost" data-case-skiptalk>会話をとばす</button>`;
  }

  if (r.phase === 'read') {
    return `${head}
      ${r.scene === 0 && !sc.dialogue ? `<div class="card"><h2>${esc(c.title)}</h2><p class="small muted">${esc(c.theme)}</p></div>` : ''}
      ${sc.dialogue ? `<div class="scene-title">場面${r.scene + 1}　${esc(sc.title)}</div>` : `<div class="scene"><b>場面${r.scene + 1}　${esc(sc.title)}</b><br><span style="white-space:pre-wrap">${esc(sc.story || '')}</span></div>`}
      ${sc.pages.length ? `<div class="card"><p class="small muted">問題冊子の該当ページ（タップで拡大）</p>${pagesHtml(sc.pages)}</div>` : ''}
      <button class="btn" data-case-next>${sc.questions.length ? 'どう対応する？' : '次の場面へ'}</button>
      <button class="btn ghost" data-case-retreat>捜査を打ち切る（任務失敗扱い）</button>`;
  }

  const q = curCaseQ();
  const ref = sc.pages.length ? `<details class="card"><summary class="small">資料を見返す</summary>${pagesHtml(sc.pages)}</details>` : '';

  if (r.phase === 'answer') {
    const choices = r.order.map((i, pos) => i === r.removed ? `<button class="choice removed" disabled><span class="kana">${pos + 1}</span><span>（フォレンジックで除外）</span></button>` : `<button class="choice ${r.pick === i ? 'picked' : ''}" data-case-pick="${i}"><span class="kana">${pos + 1}</span><span>${esc(q.choices[i].text)}</span></button>`).join('');
    const ask = q.asker || {};
    return `${head}
      <div class="scene-title">場面${r.scene + 1}　${esc(sc.title)}</div>
      ${stageHtml(c, { bg: sc.bg, who: ask.who || 'narr', face: ask.face, text: q.prompt })}
      ${ref}
      <div class="card">
        <div class="qmeta">${esc(q.label)}</div>
        ${qStatsHtml(r.qstat)}
        ${r.hint ? `<div class="explain hint">📘 ヒント：${esc(q.hint)}</div>` : (q.hint && S.player.items.book > 0 ? `<button class="btn ghost small" data-hint>📘 専門書でヒントを見る（残り${S.player.items.book}回・獲得ptは半分）</button>` : '')}
        ${r.step === 'write' ? `
          <p class="small muted">まず自分の言葉で書いてみよう（本番と同じ記述の練習）</p>
          <textarea id="caseInput" class="answer-input" placeholder="ここに答えを書く">${esc(r.memo)}</textarea>
          <p class="small muted" id="charCount">${[...r.memo.replace(/\s/g, '')].length}字</p>
          <button class="btn" data-case-written>書けた → 対応を選ぶ</button>
          <button class="btn secondary" data-case-skip>わからない → 対応を選ぶ</button>
        ` : `
          ${r.memo ? `<p class="small muted">あなたが書いた答え</p><div class="explain" style="white-space:pre-wrap">${esc(r.memo)}</div>` : ''}
          <p class="small muted" style="margin-top:10px">あなたの対応は？（書いた答えに一番近いものを）</p>
          ${choices}
          ${r.removed === null && S.player.items.forensic > 0 ? `<button class="btn ghost small" data-forensic>🔍 フォレンジックで誤答を1つ消す（残り${S.player.items.forensic}回）</button>` : ''}
          <button class="btn" data-case-submit ${r.pick === null ? 'disabled' : ''}>この対応で行く</button>
        `}
      </div>`;
  }

  // review
  const last = r.results[r.results.length - 1];
  const ch = q.choices[last.pick];
  const diff = r.damage - last.damageBefore;
  const flagged = S.player.flagged.includes(q.id);
  const isLast = r.scene + 1 >= c.scenes.length && r.q + 1 >= sc.questions.length;
  const ask = q.asker || {};
  const rWho = ch.who || ask.who || 'narr';
  const rFace = ch.face || (ch.correct ? 'happy' : (rWho === 'exec' || rWho === 'boss' ? 'angry' : 'worried'));
  return `${head}
    <div class="scene-title">場面${r.scene + 1}　${esc(sc.title)}</div>
    <div class="verdict ${ch.correct ? 'good' : 'bad'}" style="text-align:center">${ch.correct ? '的確な判断！' : '判断ミス…被害拡大'}　<span class="small">被害 ${diff >= 0 ? '+' : ''}${diff}</span></div>
    ${stageHtml(c, { bg: sc.bg, who: rWho, face: rFace, text: ch.result, fx: ch.correct ? 'fx-good' : 'fx-bad' })}
    <div class="card">
      <div class="qmeta">${esc(q.label)}　${esc(q.prompt)}</div>
      ${last.memo ? `<p class="small muted">あなたが書いた答え</p><div class="explain" style="white-space:pre-wrap">${esc(last.memo)}</div>` : ''}
      <p class="small muted">IPAの解答例</p>
      <div class="explain" style="border:1px solid var(--good)"><b>${esc(q.answer)}</b></div>
      ${keywordCheckHtml(last.memo, q.answer)}
      <div class="explain">
        <span class="ai-badge">AI生成の解説・誤りの可能性あり</span>
        <p class="small" style="white-space:pre-wrap">${esc(q.explanation || '解説はまだありません。')}</p>
        <button class="flag-btn ${flagged ? 'on' : ''}" data-flag="${esc(q.id)}">${flagged ? '⚑ 怪しい印をつけました' : '⚐ この解説は怪しい'}</button>
      </div>
      <button class="btn" data-case-next>${isLast ? '事件の結末へ' : '捜査を続ける'}</button>
    </div>`;
}

/* ---------------- 画面: 結果 ---------------- */

function renderResult() {
  const r = S.lastResult;
  if (!r) return renderHome();
  const rv = r.time?.review;
  const before = roleOf(rv ? rv.before : r.res.before);
  const after = roleOf(rv ? rv.after : r.res.after);
  const pct = Math.round(r.rate * 100);

  let change = '';
  if (after.step > before.step) {
    change = `<div class="change up">⬆ 昇進！ ${esc(before.name)} → ${esc(after.name)}<br><span class="small">年収 ${man(after.annual)}＋賞与に。${HOMES.filter(h => h.role === after.step).map(h => esc(h.name)).join('・') || '新しい家'}の審査に通るようになった</span></div>`;
  } else if (after.step < before.step) {
    change = `<div class="change down">⬇ 降格… ${esc(before.name)} → ${esc(after.name)}<br><span class="small">面談の結果。年収 ${man(after.annual)}＋賞与に下がった</span></div>`;
  }

  let failReason = '';
  if (!r.success) {
    if (r.retreated) failReason = '途中で撤退した';
    else if (r.failedEarly) failReason = '被害ゲージが100に達した';
    else if (r.mode === 'case' && r.damage >= RULES.damageMax) failReason = '被害ゲージが100に達した';
    else failReason = `正答率が${Math.round((r.res?.needRate ?? RULES.passRate) * 100)}%（今の役職の成功ライン）に届かなかった`;
  }

  return `
    <div class="result-title ${r.success ? 'good' : 'bad'}">${r.success ? '任務成功' : '任務失敗'}</div>
    ${failReason ? `<p class="muted" style="text-align:center">${failReason}</p>` : ''}
    ${r.endingText ? (r.endingFace
      ? `<div class="scene-title">事件の結末</div>${stageHtml(r.caseRef, { bg: 'office', who: r.endingFace[0], face: r.endingFace[1], text: r.endingText, fx: r.success ? '' : 'fx-bad' })}`
      : `<div class="scene"><b>事件の結末</b><br><span style="white-space:pre-wrap">${esc(r.endingText)}</span></div>`) : ''}
    ${r.time?.review ? reviewHtml(r.time.review) : ''}
    ${change}
    ${r.time ? `
    <div class="card time-card">
      <div class="small muted">⏳ ${r.time.days >= 30 ? '1か月' : '1週間'}が過ぎた … ${esc(r.time.date)}</div>
      ${r.time.birthday ? `<div class="payday">🎂 ${RULES.birthday[0]}月${RULES.birthday[1]}日、誕生日！ ${r.time.birthday}歳になった</div>` : ''}
      ${(r.time.drinks || []).map(x => `<div class="payday">🍻 ${esc(x.label)}、${esc(x.what)}！ <b>−${yen(x.yen)}</b>${x.mood ? `<br><span class="small ${x.joy < 0 ? 'ng' : ''}">${esc(x.mood)}（幸福度 ${x.joy > 0 ? '+' : ''}${x.joy}）</span>` : ''}</div>`).join('')}
      ${(r.time.life || []).map(x => `<div class="payday ${x.joy < 0 ? 'debt' : ''}">${x.icon} ${esc(x.label)}、${esc(x.what)} <b>${x.yen < 0 ? '+' : '−'}${yen(Math.abs(x.yen))}</b> <span class="small">（幸福度 ${x.joy > 0 ? '+' : ''}${x.joy}）</span></div>`).join('')}
      ${(r.time.moods || []).map(x => `<div class="payday small">😊 ${esc(x)}</div>`).join('')}
      ${(r.time.debtNotes || []).map(x => `<div class="payday debt">${esc(x)}</div>`).join('')}
      ${r.time.pays.map(x => `<div class="payday">💴 ${esc(x.label)}、給料日！ 手取り <b>+${man(x.amount)}</b>${x.tax ? `<br><span class="small muted">額面 ${man(x.gross)} − 社会保険 ${man(x.tax.social)} − 所得税 ${man(x.tax.income)}${x.tax.resident ? ` − 住民税 ${man(x.tax.resident)}` : ''}</span>` : ''}<br><span class="small muted">${x.food ? `食費 −${man(x.food)}` : ''}${x.living ? `・生活費 −${man(x.living)}` : ''}${x.invest ? `・📈投資の利益 +${man(x.invest)}` : ''}</span></div>`).join('')}
      ${(r.time.rents || []).map(x => `<div class="payday">🏠 ${esc(x.label)}、${esc(x.home)}の家賃 <b>−${man(x.rent)}</b>${(x.extra || []).length ? `<br><span class="small muted">${esc(x.extra.join('・'))}</span>` : ''}<br><span class="small muted">新しい月、なんとなく気分が下がった（幸福度 −${x.decay ?? RULES.happyMonthlyDecay}）</span></div>`).join('')}
      ${r.time.perfect ? `<div class="payday bonus">🏅 全問正解！ 社長から金一封 <b>+${man(r.time.perfect)}</b></div>` : ''}
      ${r.time.bonus ? `<div class="payday bonus">🎉 ${esc(r.time.bonus.label)}！ <b>+${man(r.time.bonus.amount)}</b><br><span class="small">評価期間（${esc(r.time.bonus.period)}）の正答率 ${Math.round(r.time.bonus.rate * 100)}%（${r.time.bonus.answered}問）→ 月給の${r.time.bonus.months}か月分${r.time.bonus.byMode ? `<br>任務ごとの正答率：${modeRatesHtml(r.time.bonus.byMode)}` : ''}${r.time.bonus.tax ? `<br>額面 ${man(r.time.bonus.gross)} − 社会保険 ${man(r.time.bonus.tax.social)} − 所得税 ${man(r.time.bonus.tax.income)}` : ''}</span></div>` : ''}
    </div>` : ''}

    ${mealHtml(r)}

    <div class="card">
      <table class="kv">
        <tr><td>${r.mode === 'case' ? '的確な判断' : '正解'}</td><td>${r.correct} / ${r.total}${r.mode === 'case' ? '' : '問'}（${pct}%）</td></tr>
        ${r.mode === 'case'
          ? `<tr><td>最終の被害ゲージ</td><td>${r.damage}</td></tr>
             <tr><td>かかった時間</td><td>${r.minutes}分</td></tr>
             <tr><td>的確な判断で獲得</td><td>+${r.res.answerPt}pt</td></tr>`
          : `<tr><td>最終の被害ゲージ</td><td>${r.damage}</td></tr>
             <tr><td>正解・連続正解で獲得</td><td>+${r.res.answerPt}pt</td></tr>`}
        ${r.res.hungerRate && r.res.hungerRate !== 1 ? `<tr><td>${r.res.hungerRate < 1 ? (r.res.sick ? '体調不良・空腹・気分で集中できず' : '空腹・気分で集中できず') : '満腹で絶好調'}</td><td>獲得pt×${r.res.hungerRate}</td></tr>` : ''}
        <tr><td>任務${r.success ? '成功' : '失敗'}${r.res.rookie ? '<br><span class="small muted">新人なので減点は半分</span>' : ''}</td><td>${r.res.missionPt >= 0 ? '+' : ''}${r.res.missionPt}pt</td></tr>
        <tr><td>評価ptの増減</td><td>${r.delta >= 0 ? '+' : ''}${r.delta}pt</td></tr>
        <tr><td>現在の評価pt</td><td>${S.player.points.toLocaleString()}pt</td></tr>
        <tr><td>現在の役職</td><td>${esc(after.name)}</td></tr>
      </table>
    </div>

    ${S.player.hunger < 0 ? `<p class="small" style="color:var(--bad);text-align:center">満腹度を0以上にするまで次へ進めません（あと🍚${-S.player.hunger}）</p>` : ''}
    <button class="btn" data-go="select" ${S.player.hunger < 0 ? 'disabled' : ''}>続けて任務を受ける</button>
    <button class="btn secondary" data-go="home" ${S.player.hunger < 0 ? 'disabled' : ''}>ホームへ</button>
  `;
}

/* ---------------- 画面: バックアップ ---------------- */

function exportData() {
  const now = new Date();
  const payload = {
    app: APP_ID,
    version: SAVE_VERSION,
    exportedAt: now.toISOString(),
    player: S.player,
  };
  return JSON.stringify(payload, null, 2);
}

async function doExport() {
  const json = exportData();
  const name = `${IS_AP ? 'ouyou' : 'sekisupe'}-backup-${todayStr().replace(/-/g, '')}.json`;
  const file = new File([json], name, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: name });
    } else {
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
    S.player.lastExport = new Date().toISOString();
    savePlayer();
    toast('書き出しました。「ファイル」アプリなどに保存してください');
    render();
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    console.error(e);
    toast('書き出せませんでした。下のテキストをコピーしてください');
    document.getElementById('raw').hidden = false;
  }
}

function importText(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    toast('JSONとして読めませんでした');
    return;
  }
  if (!data || data.app !== APP_ID || !data.player) {
    toast('このアプリのバックアップではないようです');
    return;
  }
  let player;
  try {
    player = normalizePlayer(data.player);
  } catch (e) {
    toast(e.message);
    return;
  }
  const r = roleOf(player.role);
  const ok = confirm(`このバックアップで今の記録を上書きします。\n\n役職：${r.name}\n評価pt：${player.points}\n解いた問題：${player.history.length}問\n書き出し日時：${(data.exportedAt || '').slice(0, 10)}\n\nよろしいですか？`);
  if (!ok) return;
  S.player = player;
  savePlayer();
  toast('読み込みました');
  go('home');
}

function renderBackup() {
  const p = S.player;
  return `
    <div class="topbar">
      <button class="btn ghost" data-go="home">← 戻る</button>
      <div class="title">バックアップ</div>
      <span style="width:48px"></span>
    </div>

    <div class="card">
      <h3>書き出し</h3>
      <p class="small muted">プレイ記録はこのiPhoneのブラウザ内にだけあります。消えたときのために、週1回はJSONファイルに書き出して「ファイル」アプリやiCloud Driveに保存してください。</p>
      <p class="small">前回の書き出し：${p.lastExport ? esc(p.lastExport.slice(0, 10)) : 'まだありません'}</p>
      <button class="btn" data-export>JSONで書き出す</button>
      <div id="raw" hidden>
        <p class="small muted">うまく保存できない場合は、全部コピーしてメモなどに貼り付けてください。</p>
        <textarea readonly>${esc(exportData())}</textarea>
      </div>
    </div>

    <div class="card">
      <h3>読み込み</h3>
      <p class="small muted">書き出したJSONファイルを選ぶと、今の記録を上書きします。</p>
      <input type="file" id="importFile" accept="application/json,.json" hidden>
      <button class="btn secondary" data-import>ファイルを選んで読み込む</button>
    </div>

    <div class="card">
      <h3>記録の中身</h3>
      <table class="kv">
        <tr><td>入社日</td><td>${esc(p.startDate)}</td></tr>
        <tr><td>解答記録</td><td>${p.history.length}件</td></tr>
        <tr><td>任務記録</td><td>${p.missionLog.length}件</td></tr>
        <tr><td>「怪しい」印</td><td>${p.flagged.length}問</td></tr>
      </table>
      ${p.flagged.length ? `<p class="small muted" style="margin-top:8px">印をつけた問題：${p.flagged.map(esc).join('、')}</p>` : ''}
    </div>

    <div class="card">
      <h3>最初からやり直す</h3>
      <p class="small muted">すべての記録を消して新人アナリストに戻ります。先に書き出しておくのがおすすめです。</p>
      <button class="btn danger" data-reset>記録をすべて消す</button>
    </div>
  `;
}

/* ---------------- ショップ ---------------- */

function playableCases() {
  return S.cases.filter(c => !c.mock && (!c.seminar || S.player.seminars.includes(c.id)));
}

function lockedSeminars() {
  return S.cases.filter(c => c.seminar && !S.player.seminars.includes(c.id));
}

// 検証ラボ：最後に間違えた問題を優先し、足りなければ正答率の低い分野から
function labQuestions(count) {
  const last = new Map();
  for (const h of S.player.history) last.set(h.id, h.correct);
  const byId = new Map(S.questions.map(q => [q.id, q]));
  const rs = blockedIds();
  const wrong = shuffle([...last].filter(([id, ok]) => !ok && byId.has(id) && !rs.has(id)).map(([id]) => byId.get(id)));
  const picked = wrong.slice(0, count);
  if (picked.length < count) {
    const stat = {};
    for (const h of S.player.history) {
      const q = byId.get(h.id);
      if (!q) continue;
      const f = q.field || '不明';
      stat[f] = stat[f] || { n: 0, ok: 0 };
      stat[f].n++; if (h.correct) stat[f].ok++;
    }
    const rate = f => stat[f] ? stat[f].ok / stat[f].n : 0.5;
    const rest = shuffle(spaced(S.questions.filter(q => !picked.includes(q)), count - picked.length))
      .sort((a, b) => rate(a.field || '不明') - rate(b.field || '不明'));
    picked.push(...rest.slice(0, count - picked.length));
  }
  return picked;
}

function buy(key) {
  const item = SHOP.find(x => x.key === key);
  const p = S.player;
  if (!item || item.soon) return;
  if (item.permanent && p.owned[key]) return toast('もう持っています');
  if (key === 'ticket' && !lockedSeminars().length) return toast('今はすべてのセミナーを受講済みです');
  if (p.savings < 0) return toast('借金を返すまで買い物はできません');
  if (p.savings < item.price) return toast('貯金が足りません');
  if (!confirm(`${item.name}を${man(item.price)}で買いますか？`)) return;
  p.savings -= item.price;
  book(p, 'ショップ', -item.price);
  let msg = `${item.name}を買いました`;
  if (item.permanent) {
    p.owned[key] = true;
    if (key === 'lab') msg += '。任務選択に「検証ラボ」が増えました';
  } else if (key === 'ticket') {
    const c = lockedSeminars()[0];
    p.seminars.push(c.id);
    msg = `セミナー「${c.title}」に参加できるようになりました（事件ファイルから選べます）`;
  } else {
    p.items[key] = (p.items[key] || 0) + item.uses;
  }
  p.purchases.push({ at: new Date().toISOString(), key, price: item.price });
  savePlayer();
  toast(msg, 3500);
  render();
}

function wrongChoiceToRemove(correctIdx, n, avoid) {
  const cand = [];
  for (let i = 0; i < n; i++) if (i !== correctIdx && i !== avoid) cand.push(i);
  return cand[Math.floor(Math.random() * cand.length)];
}

function useForensic() {
  const p = S.player;
  if (p.items.forensic <= 0) return;
  if (S.screen === 'battle' && S.battle && !S.battle.answered && S.battle.removed === null) {
    const q = S.battle.questions[S.battle.index];
    S.battle.removed = wrongChoiceToRemove(KANA.indexOf(q.answer), q.choices.length);
  } else if (S.screen === 'case' && S.caseRun && S.caseRun.removed === null) {
    const r = S.caseRun;
    const q = curCaseQ();
    if (q.choices.length <= 2) return toast('この問題では使えません');
    r.removed = wrongChoiceToRemove(q.choices.findIndex(c => c.correct), q.choices.length);
    if (r.pick === r.removed) r.pick = null;
  } else return;
  p.items.forensic--;
  savePlayer();
  render();
}

function useHint() {
  const r = S.caseRun;
  if (!r || r.hint || S.player.items.book <= 0) return;
  r.hint = true;
  S.player.items.book--;
  savePlayer();
  render();
}

function renderShop() {
  const p = S.player;
  const seminarsLeft = lockedSeminars().length;
  const items = SHOP.map(it => {
    let have = '';
    let disabled = p.savings < it.price;
    let label = `${man(it.price)}で買う`;
    if (it.soon) { disabled = true; label = '準備中（入荷待ち）'; }
    else if (it.permanent && p.owned[it.key]) { disabled = true; label = '購入済み'; }
    else if (it.key === 'ticket' && !seminarsLeft) { disabled = true; label = '受講できるセミナーなし'; }
    if (it.key === 'book' || it.key === 'forensic') have = `<span class="small muted">（残り${p.items[it.key]}回）</span>`;
    if (it.key === 'ticket') have = `<span class="small muted">（未受講のセミナー ${seminarsLeft}件）</span>`;
    return `
      <div class="card shop-item">
        <div class="shop-icon">${it.icon}</div>
        <div class="shop-body">
          <b>${esc(it.name)}</b> ${have}
          <p class="small muted">${esc(it.desc)}</p>
          <button class="btn ${disabled ? 'secondary' : ''}" data-buy="${it.key}" ${disabled ? 'disabled' : ''}>${label}</button>
        </div>
      </div>`;
  }).join('');
  return `
    <div class="topbar">
      <button class="btn ghost" data-go="home">← 戻る</button>
      <div class="title">ショップ</div>
      <span style="width:48px"></span>
    </div>
    <div class="card"><div class="stat-grid">
      <div class="stat"><div class="label">貯金</div><div class="value">${man(p.savings)}</div></div>
      <div class="stat"><div class="label">次の給料日まで</div><div class="value">あと${daysToPayday(p)}日</div></div>
    </div>
    <p class="small muted" style="margin-top:8px">ヒントやフォレンジックを使った問題は、獲得ptが半分になります。</p></div>
    ${items}
    <div class="card shop-item">
      <div class="shop-icon">🏋️</div>
      <div class="shop-body">
        <b>ジム（月額）</b> ${p.gym ? '<span class="small ok">（入会中）</span>' : ''}
        <p class="small muted">月額 ${man(GYM.fee)}（入会日に1か月分、以後毎月1日）。毎週 健康度 +${GYM.health}・幸福度 +${GYM.joy}。いつでも退会できます。</p>
        <button class="btn ${p.gym ? 'secondary' : ''}" data-gym>${p.gym ? '退会する' : '入会する'}</button>
      </div>
    </div>
  `;
}

/* ---------------- ご飯タイム・住まい ---------------- */

function mealBlocked(m) {
  return S.player.savings < 0 && mealYen(m) >= RULES.debtLuxuryYen;
}

function mealYen(m) {
  return m.yen * (S.player.spouse && !m.married && !m.single ? MARRIAGE.mealMultiplier : 1);
}

// 1か月の任務のあとは「その月の食生活」として4週間分の食費がかかる（満腹度・幸福度はそのまま）
function mealWeeks(r) {
  return 1;  // 12/6 変更：1か月分の×4はやめ、日数分減った満腹度をご飯の回数で補う
}

function mealCost(m, r) {
  return mealYen(m) * mealWeeks(r);
}

function mealLineup(r) {
  const tier = r.mealTab || 'cheap';
  return MEALS.filter(m => m.key !== 'skip' && (!m.married || S.player.spouse) && (!m.single || !S.player.spouse) && mealTier(m) === tier);
}

function mealHtml(r) {
  const p = S.player;
  const eaten = r.eaten || [];
  const counts = {};
  for (const k of eaten) counts[k] = (counts[k] || 0) + 1;
  const t = r.time;
  return `
    <div class="card meal">
      <b>🍽 ご飯タイム</b> <span class="small muted">満腹度 <b class="${p.hunger < 0 ? 'ng' : ''}">${p.hunger}</b>・幸福度 ${p.happy}・健康度 ${p.health}・貯金 ${man(p.savings)}</span>
      ${t && t.hungerUsed ? `<p class="small muted">${t.days}日たって満腹度 −${t.hungerUsed}${t.drinks && t.drinks.length ? `（飲み会で+${t.drinks.length * RULES.drinkFill}）` : ''}：${t.hungerBefore} → ${t.hungerAfter}</p>` : ''}
      ${p.hunger < 0 ? `<p class="small" style="color:var(--bad)">満腹度がマイナスです。0以上になるまでご飯を選んでください（あと🍚${-p.hunger}）。同じご飯を何回でも選べます。</p>` : ''}
      ${eaten.length ? `<p class="small">食べたもの：${Object.entries(counts).map(([k, n]) => { const m = MEALS.find(x => x.key === k); return `${m.icon}${esc(m.name)}${n > 1 ? `×${n}` : ''}`; }).join('、')}</p>` : ''}
      <div class="meal-tabs">
        ${MEAL_TIERS.map(x => `<button class="${(r.mealTab || 'cheap') === x.key ? 'on' : ''}" data-meal-tab="${x.key}">${x.name}</button>`).join('')}
      </div>
      <div class="meal-grid">
        ${mealLineup(r).map(m => `<button class="meal-btn" data-meal="${m.key}" ${mealBlocked(m) || p.hunger >= 100 ? 'disabled' : ''}>
          <span class="meal-icon">${m.icon}</span><span>${esc(m.name)}</span>
          <span class="small muted">${yen(mealYen(m))}${m.fill ? `・🍚+${m.fill}` : ''}${m.joy ? ` 😊${m.joy > 0 ? '+' : ''}${m.joy}` : ''}${mealHealth(m) ? ` 🩺${mealHealth(m) > 0 ? '+' : ''}${mealHealth(m)}` : ''}</span></button>`).join('')}
      </div>
      <p class="small muted" style="margin-top:6px">ふだんの食費（月${man(RULES.baseFood * (p.spouse ? MARRIAGE.mealMultiplier : 1))}）は給料日に引かれます。ここで選んだご飯は1品ずつ貯金から引かれます。😊は幸福度、🩺は健康度の増減です。ガッツリ系は幸福度が上がるけど健康度が下がり、ヘルシー系はその逆です。健康度が低いと病気になりやすくなります。</p>
      ${p.spouse ? `<p class="small muted" style="margin-top:6px">${esc(p.spouse.name)}さんと2人分の値段です</p>` : ''}
      ${p.savings < 0 ? '<p class="small" style="color:var(--bad)">借金中：5,000円以上のご飯は食べられません</p>' : ''}
    </div>`;
}

function mealCtx() { return S.screen === 'result' ? S.lastResult : (S.eatCtx = S.eatCtx || {}); }

function eat(key) {
  const r = mealCtx();
  const m = MEALS.find(x => x.key === key);
  if (!r || !m || !m.fill) return;
  const p = S.player;
  if (mealBlocked(m)) return toast('借金中はぜいたくできません');
  if (p.hunger >= 100) return toast('もうお腹いっぱいです');
  p.savings = Math.round((p.savings - mealYen(m) / 10000) * 100) / 100;
  book(p, m.key === 'jisui' || m.key === 'home' ? '自炊' : 'ご飯タイム', -mealYen(m) / 10000);
  p.hunger = Math.min(100, p.hunger + m.fill);
  changeHappy(p, m.joy || 0);
  const dh = mealHealth(m);
  p.health = Math.min(100, Math.max(0, p.health + dh));
  p.mealLog = [...p.mealLog, key].slice(-10);
  r.eaten = [...(r.eaten || []), key];
  savePlayer();
  toast(`${m.icon} ${m.name}（満腹度 ${p.hunger}${m.joy ? `・幸福度 ${m.joy > 0 ? '+' : ''}${m.joy}` : ''}${dh ? `・健康度 ${dh > 0 ? '+' : ''}${dh}` : ''}）`);
  render();
}

// 満腹度がマイナスのまま（アプリを閉じた等）なら、ほかの画面へ行く前にご飯を食べる
function renderEat() {
  const p = S.player;
  return `
    <div class="topbar"><span style="width:48px"></span><div class="title">ご飯を食べよう</div><span style="width:48px"></span></div>
    ${mealHtml(mealCtx())}
    ${p.hunger >= 0 ? conditionHtml(p).replace(/<button[^]*?<\/button>/, '') : ''}
    ${p.hunger >= 0 ? '<button class="btn" data-go="select">任務を受ける</button>' : ''}
    <button class="btn ${p.hunger >= 0 ? 'secondary' : ''}" data-go="home" ${p.hunger < 0 ? 'disabled' : ''}>${p.hunger < 0 ? `あと🍚${-p.hunger}必要` : 'ホームへ'}</button>`;
}

function moveHome(key) {
  const p = S.player;
  const h = HOMES.find(x => x.key === key);
  if (!h || h.key === p.home) return;
  if (h.role > p.role) return toast(`${roleOf(h.role).name}になると審査に通ります`);
  if (p.spouse && !MARRIAGE.coupleHomes.includes(h.key)) return toast('2人で住むには狭すぎます');
  const cost = h.rent * MOVE_COST_MONTHS;
  if (p.savings < 0) return toast('借金を返すまで引っ越しはできません');
  if (cost > p.savings) return toast('引っ越し費用が足りません');
  if (!confirm(`${h.name}に引っ越しますか？\n引っ越し費用 ${man(cost)}、家賃は毎月 ${man(h.rent)} になります。`)) return;
  p.savings = Math.round((p.savings - cost) * 100) / 100;
  book(p, '引っ越し', -cost);
  p.home = h.key;
  savePlayer();
  toast(`${h.icon} ${h.name}に引っ越しました！`);
  render();
}

function renderHouse() {
  const p = S.player;
  const cur = homeOf(p);
  const monthly = roleOf(p.role).monthly;
  return `
    <div class="topbar">
      <button class="btn ghost" data-go="home">← 戻る</button>
      <div class="title">住まい</div>
      <span style="width:48px"></span>
    </div>
    <div class="card"><div class="stat-grid">
      <div class="stat"><div class="label">今の家</div><div class="value">${cur.icon} ${esc(cur.name)}</div></div>
      <div class="stat"><div class="label">貯金</div><div class="value">${man(p.savings)}</div></div>
      <div class="stat"><div class="label">月給（手取り）</div><div class="value">${man(payDeductions(monthly, p, p.gameDays, false).net)}</div><div class="small muted">額面 ${man(monthly)}</div></div>
      <div class="stat"><div class="label">家賃</div><div class="value">${man(cur.rent)}</div></div>
    </div>
    <p class="small muted" style="margin-top:8px">家賃は毎月1日に引かれます。引っ越し費用は新しい家の家賃1か月分。</p></div>
    ${HOMES.map(h => {
      const here = h.key === p.home;
      const tooSmall = p.spouse && !MARRIAGE.coupleHomes.includes(h.key);
      const locked = h.role > p.role || tooSmall;
      const cost = h.rent * MOVE_COST_MONTHS;
      return `<div class="card shop-item">
        <div class="shop-icon">${h.icon}</div>
        <div class="shop-body">
          <b>${esc(h.name)}</b> <span class="small muted">家賃 ${man(h.rent)}/月</span>
          ${tooSmall ? '<p class="small muted">2人で住むには狭い</p>' : locked ? `<p class="small muted">${esc(roleOf(h.role).name)}になると審査に通る</p>` : ''}
          <button class="btn ${here || locked || cost > p.savings ? 'secondary' : ''}" data-move="${h.key}" ${here || locked || cost > p.savings ? 'disabled' : ''}>${here ? '住んでいる' : tooSmall ? '2人では住めない' : locked ? '審査に通らない' : `引っ越す（${man(cost)}）`}</button>
        </div>
      </div>`;
    }).join('')}
  `;
}

/* ---------------- 結婚 ---------------- */

function marriageCheck(p) {
  const age = gameAge(p.gameDays);
  return [
    { ok: age >= MARRIAGE.minAge, text: `${MARRIAGE.minAge}歳以上（今 ${age}歳）` },
    { ok: p.role >= MARRIAGE.minRole, text: `${roleOf(MARRIAGE.minRole).name}以上` },
    { ok: p.savings >= MARRIAGE.minSavings, text: `貯金 ${man(MARRIAGE.minSavings)}以上（今 ${man(p.savings)}）` },
    { ok: MARRIAGE.coupleHomes.includes(p.home), text: '2人で住める家（1DK以上）に住んでいる' },
  ];
}

function marry(key) {
  const p = S.player;
  const w = MARRIAGE.weddings.find(x => x.key === key);
  if (!w || p.spouse) return;
  if (!marriageCheck(p).every(c => c.ok)) return toast('まだ条件を満たしていません');
  if (w.cost > p.savings) return toast('貯金が足りません');
  const name = (prompt('パートナーの名前は？（例：さくら）') || '').trim().slice(0, 12);
  if (!name) return;
  if (!confirm(`${name}さんと「${w.name}」で結婚しますか？\n費用 ${man(w.cost)}。結婚後は毎月の生活費 ${man(MARRIAGE.livingCost)}、ご飯代は2人分になります。`)) return;
  p.savings = Math.round((p.savings - w.cost) * 100) / 100;
  book(p, '結婚式', -w.cost);
  p.spouse = { name, since: p.gameDays, wedding: w.key };
  changeHappy(p, w.key === 'big' ? 30 : w.key === 'small' ? 25 : 20);
  savePlayer();
  toast(`💍 ${name}さんと結婚しました！おめでとう！`, 4000);
  render();
}

function renderLife() {
  const p = S.player;
  if (p.spouse) {
    const years = Math.floor((p.gameDays - p.spouse.since) / 360);
    return `
      <div class="topbar"><button class="btn ghost" data-go="home">← 戻る</button><div class="title">家族</div><span style="width:48px"></span></div>
      <div class="card" style="text-align:center">
        <div style="font-size:48px">💑</div>
        <h2>${esc(p.spouse.name)}さんと結婚${years ? `${years}年目` : '1年目'}</h2>
        <p class="small muted">${gameDateLabel(p.spouse.since).replace(/（.*?）/, '')}に結婚</p>
        <p class="small">毎月の生活費 ${man(MARRIAGE.livingCost)}・ご飯代は2人分。<br>「家で手料理」が選べます。</p>
      </div>`;
  }
  const checks = marriageCheck(p);
  const ready = checks.every(c => c.ok);
  return `
    <div class="topbar"><button class="btn ghost" data-go="home">← 戻る</button><div class="title">結婚</div><span style="width:48px"></span></div>
    <div class="card">
      <h3>💍 プロポーズの条件</h3>
      ${checks.map(c => `<div class="log-item">${c.ok ? '✅' : '⬜'} ${esc(c.text)}</div>`).join('')}
      <p class="small muted" style="margin-top:8px">結婚すると毎月25日に生活費 ${man(MARRIAGE.livingCost)} が引かれ、ご飯代は2人分。社員寮と1Kには住めなくなります。</p>
    </div>
    ${MARRIAGE.weddings.map(w => `
      <div class="card shop-item">
        <div class="shop-icon">${w.icon}</div>
        <div class="shop-body">
          <b>${esc(w.name)}</b> <span class="small muted">${man(w.cost)}</span>
          <button class="btn ${ready && p.savings >= w.cost ? '' : 'secondary'}" data-marry="${w.key}" ${ready && p.savings >= w.cost ? '' : 'disabled'}>${ready ? 'この形で結婚する' : '条件を満たすと選べる'}</button>
        </div>
      </div>`).join('')}
  `;
}

/* ---------------- コインゲーム ---------------- */

// 昇進に必要な半年の正答率：今の役職の成功ラインと同じ（12/7 悠斗さん：少しゆるめに。新人→SOCは60%）
function promoteRateOf(role) { return passRateOf(role); }
// 昇進の条件（12/7 悠斗さん）：その役職に上がるのに必要な、面談までの半年の正答率。科目A（午前の任務）と科目B（事件ファイル）は別々
// index＝上がる先の役職（2=SOC … 7=CISO）。科目Bはチームリーダー60%・部長75%・CISO90%
const PROMOTE_A = { 2: 0.5, 3: 0.6, 4: 0.7, 5: 0.8, 6: 0.9, 7: 0.95 };
// 応用情報版は午後（事件ファイル）がまだないので、科目Bの条件はなし
const PROMOTE_B = IS_AP ? {} : { 5: 0.6, 6: 0.75, 7: 0.9 };
function halfRates(hist) {
  const a = hist.filter(h => h.mode !== 'case'), b = hist.filter(h => h.mode === 'case');
  const r = x => x.length ? x.filter(h => h.correct).length / x.length : null;
  return { a: r(a), b: r(b), na: a.length, nb: b.length };
}
// 上がれない理由（なければ空）
function promoteBlockers(to, hr) {
  const out = [];
  const needA = PROMOTE_A[to], needB = PROMOTE_B[to];
  if (needA && (hr.a === null || hr.a < needA - 1e-9)) out.push(`科目Aの正答率 ${hr.a === null ? '記録なし' : Math.round(hr.a * 100) + '%'}（${Math.round(needA * 100)}%以上が必要）`);
  if (needB && (hr.b === null || hr.b < needB - 1e-9)) out.push(`科目B（事件ファイル）の正答率 ${hr.b === null ? '記録なし' : Math.round(hr.b * 100) + '%'}（${Math.round(needB * 100)}%以上が必要）`);
  return out;
}
function halfHistory(p, days) {
  const cal = gameCalendar(days);
  const half = cal.month <= 6 ? [1, 6] : [7, 12];
  return p.history.filter(h => { const c = gameCalendar(Number(h.g) || 0); return c.calYear === cal.calYear && c.month >= half[0] && c.month <= half[1]; });
}
// 任務の成功ライン（12/7）：新人40%から役職ごとに+5%（CISO 70%）。昇進条件より低めにして、任務は成功しやすく
const PASS_LINE = [0, 0.4, 0.5, 0.55, 0.6, 0.65, 0.7, 0.7];
function passRateOf(role) { return PASS_LINE[role || 1] ?? RULES.passRate; }
function spinsLeft() {
  const p = S.player;
  if (p.slotDay !== todayStr()) return COIN.spinsPerDay;
  return Math.max(0, COIN.spinsPerDay - p.slotSpins);
}

function pickReel() {
  const total = REEL.reduce((a, r) => a + r.w, 0);
  let x = Math.random() * total;
  for (const r of REEL) { x -= r.w; if (x < 0) return r; }
  return REEL[0];
}

function slotOutcome(reels, bet) {
  const [a, b, c] = reels;
  if (a.s === b.s && b.s === c.s) return { coins: a.pay * bet, prize: a.prize || null, kind: 'three', sym: a };
  if (a.s === b.s || b.s === c.s || a.s === c.s) return { coins: bet, prize: null, kind: 'two' };
  return { coins: 0, prize: null, kind: 'none' };
}

function spin(bet) {
  const p = S.player;
  if (p.savings < 0) return toast('借金中はスロット禁止！まずは返済を');
  if (S.slot?.spinning) return;
  if (p.savings < bet / 10000) return toast('貯金が足りません');
  if (p.slotDay !== todayStr()) { p.slotDay = todayStr(); p.slotSpins = 0; }
  p.slotSpins++;
  const reels = [pickReel(), pickReel(), pickReel()];
  const out = slotOutcome(reels, bet);
  p.savings = Math.round((p.savings + (out.coins - bet) / 10000) * 100) / 100;
  book(p, 'スロット', (out.coins - bet) / 10000);
  const got = [];
  if (out.kind === 'three') changeHappy(p, 3);
  if (out.prize === 'forensic' || out.prize === 'both') { p.items.forensic++; got.push('🔍 フォレンジック1回分'); }
  if (out.prize === 'book' || out.prize === 'both') { p.items.book++; got.push('📘 専門書1回分'); }
  savePlayer();
  S.slot = { spinning: true, reels, out, bet, got };
  render();
  // リールを順番に止める演出
  const els = [...document.querySelectorAll('.reel')];
  const timers = els.map(el => setInterval(() => { el.textContent = REEL[Math.floor(Math.random() * REEL.length)].s; }, 70));
  els.forEach((el, i) => setTimeout(() => {
    clearInterval(timers[i]);
    el.textContent = reels[i].s;
    el.classList.add('stop');
    if (i === els.length - 1) { S.slot.spinning = false; render(); }
  }, 700 + i * 450));
}

function renderSlot() {
  const p = S.player;
  const st = S.slot;
  let msg = 'かける金額を選んでスタート';
  if (st && !st.spinning) {
    const o = st.out;
    if (o.kind === 'three') msg = `🎉 ${esc(o.sym.name)}が3つそろった！ +${yen(o.coins)}${st.got.length ? `<br>${st.got.join('・')}を手に入れた！` : ''}`;
    else if (o.kind === 'two') msg = `2つそろった。${yen(o.coins)}が戻った`;
    else msg = `はずれ…（−${yen(st.bet)}）`;
  } else if (st && st.spinning) msg = '…';
  const shown = st ? st.reels.map(r => (st.spinning ? '❔' : r.s)) : ['🛡', '🔑', '🐛'];
  return `
    <div class="topbar">
      <button class="btn ghost" data-go="home">← 戻る</button>
      <div class="title">インシデント・スロット</div>
      <span style="width:48px"></span>
    </div>
    <div class="card slot-card">
      <div class="stat-grid">
        <div class="stat"><div class="label">貯金</div><div class="value">${man(p.savings)}</div></div>
      </div>
      <div class="reels ${st && !st.spinning && st.out.kind === 'three' ? 'win' : ''}">
        ${shown.map(x => `<div class="reel">${x}</div>`).join('')}
      </div>
      <p class="slot-msg">${msg}</p>
      <div class="bet-row">
        ${COIN.bets.map(b => `<button class="btn" data-spin="${b}" ${(st && st.spinning) || p.savings < b / 10000 ? 'disabled' : ''}>💴${yen(b)}</button>`).join('')}
      </div>
    </div>
    <div class="card small">
      <b>配当（3つそろい・かけた金額×）</b>
      <table class="kv">${REEL.slice().reverse().map(r => `<tr><td>${r.s}${r.s}${r.s}</td><td>×${r.pay}${r.prize === 'forensic' ? '＋🔍フォレンジック' : r.prize === 'book' ? '＋📘専門書' : r.prize === 'both' ? '＋🔍📘両方' : ''}</td></tr>`).join('')}
      <tr><td>2つそろい</td><td>かけた金額が戻る</td></tr></table>
      <p class="muted">貯金から払います。回数の制限はありません。借金中は回せません。長く続けると、だいたい負けるようにできています。</p>
    </div>
  `;
}

/* ---------------- 描画とイベント ---------------- */

/* ---------------- 模試（支援士A-1・応用情報 午前） ---------------- */
// 本番と同じ問題数・時間。途中で正誤は出さず、提出後にまとめて採点する。
// 評価pt・ゲーム内の日付・お金は動かさない（成績は mockLog にだけ残す）。
const MOCK_TECH = ['基礎理論', 'コンピュータシステム', '開発技術', 'ネットワーク', 'データベース', 'セキュリティ'];
const MOCKS = {
  // 支援士の午前Ⅰ（科目A-1）：テクノロジ17・マネジメント5・ストラテジ8
  sc: {
    type: 'sc', name: '支援士 科目A-1', count: 30, minutes: 50, passRate: 0.6, times: [50, 40, 30, 0],
    groups: [
      { name: 'テクノロジ', n: 17, fields: MOCK_TECH },
      { name: 'マネジメント', n: 5, fields: ['マネジメント'] },
      { name: 'ストラテジ', n: 8, fields: ['ストラテジ', '法規'] },
    ],
  },
  // 支援士の午前Ⅱ（科目A-2）：25問・40分。2018〜2023年度の過去問から（ふだんの任務でも出る問題）
  a2: {
    type: 'a2', name: '支援士 科目A-2', count: 25, minutes: 40, passRate: 0.6, times: [40, 30, 20, 0],
    src: 'A-2', from: '支援士 2024・2025年度の午前Ⅱ（初見の模試用）か、2018〜2023年度の過去問', allLabel: '2024・2025年度（初見の模試用）',
    fields: ['暗号', '認証・PKI', '攻撃手法', 'Webの脆弱性', 'セキュリティ管理', '法規', 'ネットワーク', 'データベース', '開発・運用', 'システム監査'],
    groups: [
      { name: 'セキュリティ', n: 15, fields: ['暗号', '認証・PKI', '攻撃手法', 'Webの脆弱性', 'セキュリティ管理', '法規'] },
      { name: 'ネットワーク', n: 6, fields: ['ネットワーク'] },
      { name: '開発・DB', n: 3, fields: ['開発・運用', 'データベース'] },
      { name: 'システム監査', n: 1, fields: ['システム監査'] },
    ],
  },
  // 支援士の午後（科目B）：4問から2問選択・150分。事件ファイルの設問を4択で
  b: { type: 'b', name: '支援士 科目B', b: true, count: 0, offer: 4, choose: 2, minutes: 150, passRate: 0.6, times: [150, 120, 90, 0], groups: [] },
  // 応用情報の午前（科目A）：80問・150分、テクノロジ50・マネジメント10・ストラテジ20
  ap: {
    type: 'ap', name: '応用情報 午前', count: 80, minutes: 150, passRate: 0.6, times: [150, 120, 90, 0],
    groups: [
      { name: 'テクノロジ', n: 50, fields: MOCK_TECH },
      { name: 'マネジメント', n: 10, fields: ['マネジメント'] },
      { name: 'ストラテジ', n: 20, fields: ['ストラテジ', '法規'] },
    ],
  },
};
// 応用情報版の模試は応用情報の午前だけ（2022・23年度は重複分も含めて1回80問そろう）
if (IS_AP) { for (const k of ['sc', 'a2', 'b']) delete MOCKS[k]; MOCKS.ap.pastLabel = '2022〜2023年度の過去問'; }
// 出題元：A-2は通常の午前Ⅱ。A-1・応用情報は模試用(2024・25)＋過去の午前Ⅰ(2018〜2023・応用情報2022・23)
function mockSource(D) {
  return D.src ? [...(S.mockQuestions || []), ...(S.questions || [])].filter(q => q.section === D.src)
    : [...(S.mockQuestions || []), ...(S.questions || [])].filter(q => q.section === 'A-1');
}
function mockInPool(q, pool, D) {
  // 支援士2024・2025の午前Ⅰは同じ回の応用情報と同じ問題（dupOf）なので、まとめて出すときは重ならないよう除く
  if (pool === 'all') return !!q.mock && !q.dupOf;
  if (pool === 'past') return !q.mock;
  return q.exam === pool;
}
function mockById() { return new Map([...(S.questions || []), ...(S.mockQuestions || [])].map(q => [q.id, q])); }
function mockFieldList(D) { return D.fields || MOCK_FIELDS; }
function mockDef(x) { return MOCKS[(x && x.type) || x || 'sc'] || Object.values(MOCKS)[0]; }
const MOCK_RUN_KEY = IS_AP ? 'sekisupe-rpg-ap-mock-run' : 'sekisupe-rpg-mock-run';
const MOCK_FIELDS = ['基礎理論', 'コンピュータシステム', '開発技術', 'ネットワーク', 'データベース', 'セキュリティ', 'マネジメント', 'ストラテジ', '法規'];
const MOCK_TIPS = {
  '暗号': '共通鍵（AES）と公開鍵（RSA・楕円曲線）の違い、鍵交換、ハッシュの性質、利用モード。',
  '認証・PKI': 'デジタル署名・証明書の検証の流れ、OCSP/CRL、SAML・OAuth・OpenID Connect、多要素認証。',
  '攻撃手法': '攻撃名と手口の対応（XSS以外の各種攻撃、DNSキャッシュポイズニング、サイドチャネル等）を一問一答で。',
  'Webの脆弱性': 'XSS・CSRF・SQLインジェクション・ディレクトリトラバーサルの仕組みと対策、Cookie属性。',
  'セキュリティ管理': 'ISMS（JIS Q 27001/27002）、リスク対応の4分類、CSIRT・各種ガイドラインの用語。',
  'システム監査': '監査の独立性、監査証拠と監査調書、内部統制の用語。',
  '開発・運用': 'セキュアプログラミング、テスト技法、構成管理・変更管理。',
  '基礎理論': '2進数・論理演算・確率・データ構造（スタック、キュー、木、ハッシュ）を、計算問題で手を動かして復習。',
  'コンピュータシステム': 'CPU性能（MIPS・CPI）、キャッシュ、稼働率、RAID、仮想化。稼働率と性能の計算は毎回出るので公式を固める。',
  '開発技術': 'UML図の読み方、テスト技法（境界値・同値分割）、アジャイル用語、レビュー手法。',
  'ネットワーク': 'OSI参照モデルと各層の機器、IPアドレスとサブネット計算、TCP/UDPとポート番号、DNS・DHCP。',
  'データベース': '正規化、SQL（JOIN・GROUP BY）、トランザクション（ACID・排他制御・障害回復）。',
  'セキュリティ': '暗号（共通鍵・公開鍵・ハッシュ）、デジタル署名とPKI、攻撃手法の名前と対策。支援士の本業なので最優先。',
  'マネジメント': 'プロジェクト管理（アローダイアグラム・EVM）、サービスマネジメント（ITIL）、システム監査の用語。',
  'ストラテジ': '経営戦略（SWOT・PPM）、財務（損益分岐点）、品質管理の図、システム企画。用語の意味を一問一答で。',
  '法規': '著作権・個人情報保護法・不正アクセス禁止法・労働者派遣と請負の違い。似た法律の区別を整理。',
};

function mockPools(D) {
  const m = new Map();
  for (const q of mockSource(D)) m.set(q.exam, { n: ((m.get(q.exam) || {}).n || 0) + 1, mock: !!q.mock });
  // 1回分で本番の問題数に届かない回は選べない（応用情報80問に支援士30問の回などは不可）
  const ys = e => (e.match(/(\d{4})年度/) || [0, 0])[1];
  return [...m.entries()].map(([exam, v]) => ({ exam, ...v })).filter(p => p.n >= Math.min(D.count, 30) && (D.type !== 'ap' || p.n >= D.count))
    .sort((a, b) => b.mock - a.mock || ys(b.exam) - ys(a.exam) || b.exam.localeCompare(a.exam));
}
function mockGroupOf(q, D) { return D.groups.find(g => g.fields.includes(q.field)) || D.groups[0]; }

function mockPick(pool, order, D) {
  const src = mockSource(D).filter(q => mockInPool(q, pool, D));
  // 1回分まるごと（応用情報80問）なら本番そのままの問題・順番で出す
  if (pool !== 'all' && pool !== 'past' && src.length <= D.count) {
    const all = [...src].sort((a, b) => a.number - b.number);
    return order === 'random' ? shuffle(all) : all;
  }
  let picked = [];
  // 大分類（テクノロジ等）の中も、本番の比率どおり分野ごとに割り振る（セキュリティが偏らないように）
  for (const g of D.groups) {
    const inG = src.filter(q => mockGroupOf(q, D) === g);
    const quota = g.fields.map(f => { const n = inG.filter(q => q.field === f).length; const x = inG.length ? g.n * n / inG.length : 0; return { f, n: Math.floor(x), r: x - Math.floor(x) }; });
    let rest = Math.min(g.n, inG.length) - quota.reduce((t, x) => t + x.n, 0);
    for (const x of shuffle([...quota]).sort((a, b) => b.r - a.r)) { if (rest <= 0) break; x.n++; rest--; }
    for (const x of quota) picked = picked.concat(shuffle(inG.filter(q => q.field === x.f)).slice(0, x.n));
  }
  if (picked.length < D.count) picked = picked.concat(shuffle(src.filter(q => !picked.includes(q))).slice(0, D.count - picked.length));
  picked = picked.slice(0, D.count);
  if (order === 'random') return shuffle(picked);
  // 本番と同じく分野順（テクノロジ→マネジメント→ストラテジ）に並べる
  return picked.sort((a, b) => D.groups.indexOf(mockGroupOf(a, D)) - D.groups.indexOf(mockGroupOf(b, D)) || a.exam.localeCompare(b.exam) || a.number - b.number);
}

function mockSave() {
  if (S.mock) localStorage.setItem(MOCK_RUN_KEY, JSON.stringify(S.mock.type === 'b' ? S.mock : { ...S.mock, qs: S.mock.qs.map(q => q.id) }));
  else localStorage.removeItem(MOCK_RUN_KEY);
}
function mockLoad() {
  try {
    const raw = localStorage.getItem(MOCK_RUN_KEY);
    if (!raw) return null;
    const r = JSON.parse(raw);
    if (r.type === 'b') return r.offer.every(id => (S.cases || []).some(c => c.id === id)) ? r : null;
    const byId = mockById();
    const qs = r.qs.map(id => byId.get(id)).filter(Boolean);
    if (qs.length !== r.qs.length) return null;
    return { ...r, qs };
  } catch (e) { return null; }
}

function mockStart() {
  if ((S.mock || localStorage.getItem(MOCK_RUN_KEY)) && !confirm('中断中の模試は破棄されます。新しい模試を始めますか？')) return;
  const pool = document.getElementById('mockPool')?.value || 'all';
  const order = document.getElementById('mockOrder')?.value || 'field';
  const D = mockDef(S.mockType);
  const minutes = Number(document.getElementById('mockTime')?.value ?? D.minutes);
  if (D.b) return mockBStart(D, pool, minutes);
  const qs = mockPick(pool, order, D);
  if (qs.length < D.count) return toast('模試に使える問題が足りません');
  const now = Date.now();
  S.mock = { type: D.type, pool, order, minutes, qs, picks: qs.map(() => null), marks: qs.map(() => false), index: 0, startedAt: now, deadline: minutes ? now + minutes * 60000 : null };
  mockSave();
  go('mock');
  mockTimer();
}

function mockTimer() {
  stopTimer();
  S.timerId = setInterval(() => {
    if (!S.mock || S.screen !== 'mock') return stopTimer();
    const el = document.getElementById('mockTimer');
    if (!S.mock.deadline) { if (el) el.textContent = mockClock(null); return; }
    const left = Math.max(0, S.mock.deadline - Date.now());
    if (el) { el.textContent = mockClock(left); el.classList.toggle('low', left <= 5 * 60000); }
    if (left <= 0) { toast('時間になりました。自動で提出します'); mockSubmit(true); }
  }, 500);
}
function mockLeft(m) { return m.deadline ? Math.max(0, m.deadline - Date.now()) : null; }
function mockClock(ms) {
  if (ms === null) {  // 時間制限なし：経過時間を出す
    const e = Math.floor((Date.now() - (S.mock ? S.mock.startedAt : Date.now())) / 1000);
    return `経過 ${Math.floor(e / 60)}:${String(e % 60).padStart(2, '0')}`;
  }
  const s = Math.ceil(ms / 1000);
  return `残り ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function mockSubmit(timeUp) {
  const m = S.mock;
  if (!m) return;
  if (!timeUp) {
    const blank = m.picks.filter(x => x === null).length;
    if (!confirm(blank ? `まだ${blank}問が未回答です。提出しますか？` : '解答を提出して採点しますか？')) return;
  }
  stopTimer();
  const D = mockDef(m);
  if (D.b) return mockFinish(mockBSubmitEntry(m, D, timeUp));
  const items = m.qs.map((q, i) => ({ id: q.id, pick: m.picks[i], ok: m.picks[i] !== null && KANA[m.picks[i]] === q.answer }));
  const correct = items.filter(x => x.ok).length;
  const groups = D.groups.map(g => {
    const its = items.filter((x, i) => mockGroupOf(m.qs[i], D) === g);
    return { name: g.name, ok: its.filter(x => x.ok).length, n: its.length };
  });
  const fields = mockFieldList(D).map(name => {
    const its = items.filter((x, i) => m.qs[i].field === name);
    return { name, ok: its.filter(x => x.ok).length, n: its.length };
  }).filter(f => f.n);
  const entry = {
    type: D.type, at: new Date().toISOString(), pool: m.pool, correct, total: items.length,
    order: m.order || 'field', minutes: m.minutes ?? D.minutes, fields,
    pass: correct / items.length >= D.passRate,
    sec: Math.round((Math.min(Date.now(), m.deadline || Infinity) - m.startedAt) / 1000),
    groups, items, timeUp: !!timeUp,
  };
  mockFinish(entry);
}
function mockFinish(entry) {
  S.player.mockLog.push(entry);
  const sk = studyStreak(S.player);
  if (sk) setTimeout(() => toast(sk, 3500), 300);
  savePlayer();
  S.mock = null;
  mockSave();
  S.mockResult = S.player.mockLog.length - 1;
  S.mockFilter = 'all';
  go('mockresult');
}

/* ---------- 科目B（午後）の模試：事件ファイルの設問を、4問から2問選んで4択で解く ---------- */
function mockBCases() { return (S.cases || []).filter(c => !c.seminar); }
function mockBExams() {
  const m = new Map();
  for (const c of mockBCases()) m.set(c.exam, (m.get(c.exam) || 0) + 1);
  const ys = e => (e.match(/(\d{4})年度/) || [0, 0])[1];
  return [...m.keys()].sort((a, b) => ys(b) - ys(a) || b.localeCompare(a));
}
function mockBFind(cid, qid) {
  const c = (S.cases || []).find(x => x.id === cid);
  if (!c) return null;
  for (const sc of c.scenes) for (const q of sc.questions) if (q.id === qid) return { c, sc, q };
  return null;
}
function mockBTitle(c) { return `${c.exam} ${c.part || '午後'}問${c.number}「${c.title}」`; }
function mockBMenuCard(D) {
  const exams = mockBExams();
  return `
    <div class="card mode-card">
      <h2>📝 ${esc(D.name)}</h2>
      <p class="muted">本番と同じく、4問の中から2問を選んで解きます（${D.minutes}分、時間は変えられます）。問題文は過去問の冊子のページ画像で、設問は事件ファイルと同じ4択です。<br>
      解いている間は正解を表示しません。前の設問に戻って答えを変えられます。最後に提出すると、まとめて採点します。<br>
      合格ラインは設問の${Math.round(D.passRate * 100)}%。結果では問題ごとの点数と、次に対策すべきテーマを出します。評価pt・日付・お金は動きません。<br>
      ※本番は記述式です。2018〜2023年春の回は午後Ⅰ・Ⅱの問題を混ぜて4問にします。</p>
      ${exams.length ? `
        <label class="small muted" for="mockPool">出題範囲</label>
        <select id="mockPool">
          <option value="all">全部の年度からランダムに4問</option>
          ${exams.map(e => `<option value="${esc(e)}">${esc(e)}${(e.startsWith('2023年度秋') || /^202[45]/.test(e)) ? '（本番と同じ形式の4問）' : 'の午後Ⅰ・Ⅱから4問'}</option>`).join('')}
        </select>
        <label class="small muted" for="mockTime">時間制限</label>
        <select id="mockTime">
          ${D.times.map(t => `<option value="${t}">${t ? `${t}分${t === D.minutes ? '（本番と同じ）' : ''}` : '制限なし（経過時間だけ表示）'}</option>`).join('')}
        </select>
        <button class="btn danger" data-mock-start>模試を始める</button>
      ` : '<p class="small">事件ファイルがまだありません。</p>'}
    </div>`;
}
function mockBStart(D, pool, minutes) {
  let offer;
  if (pool === 'all') {
    // できるだけ別々の年度から4問
    const byExam = new Map();
    for (const c of shuffle(mockBCases())) if (!byExam.has(c.exam)) byExam.set(c.exam, c);
    offer = shuffle([...byExam.values()]).slice(0, D.offer);
  } else {
    const cs = mockBCases().filter(c => c.exam === pool);
    offer = cs.length <= D.offer ? cs : shuffle(cs).slice(0, D.offer);
  }
  offer.sort((a, b) => b.exam.localeCompare(a.exam) || (a.part || '').localeCompare(b.part || '') || a.number - b.number);
  if (offer.length < D.choose) return toast('模試に使える事件ファイルが足りません');
  const now = Date.now();
  S.mock = { type: 'b', pool, minutes, offer: offer.map(c => c.id), chosen: null, sel: [], qs: [], perms: [], picks: [], marks: [], index: 0, startedAt: now, deadline: minutes ? now + minutes * 60000 : null };
  mockSave();
  go('mock');
  mockTimer();
}
function mockBBegin() {
  const m = S.mock, D = mockDef(m);
  if (m.sel.length !== D.choose) return toast(`${D.choose}問を選んでください`);
  m.chosen = m.offer.filter(id => m.sel.includes(id));
  m.qs = [];
  for (const cid of m.chosen) {
    const c = (S.cases || []).find(x => x.id === cid);
    for (const q of caseQuestions(c)) m.qs.push({ cid, qid: q.id });
  }
  m.perms = m.qs.map(x => shuffle(mockBFind(x.cid, x.qid).q.choices.map((_, i) => i)));
  m.picks = m.qs.map(() => null);
  m.marks = m.qs.map(() => false);
  m.index = 0;
  mockSave();
  render();
  window.scrollTo(0, 0);
}
function renderMockB() {
  const m = S.mock, D = mockDef(m);
  const left = mockLeft(m);
  const head = (label) => `
    <div class="battle-head">
      <span>${esc(D.name)}　${label}</span>
      <span id="mockTimer" class="timer ${left !== null && left <= 5 * 60000 ? 'low' : ''}">${mockClock(left)}</span>
    </div>`;
  if (!m.chosen) {
    const cs = m.offer.map(id => (S.cases || []).find(x => x.id === id)).filter(Boolean);
    return `
      ${head('問題を選ぶ')}
      <div class="card">
        <h3>${cs.length}問の中から${D.choose}問を選んでください</h3>
        <p class="small muted">本番でも最初に問題を選びます。時間はもう進んでいます。</p>
      </div>
      ${cs.map((c, i) => `
        <button class="card mock-bpick ${m.sel.includes(c.id) ? 'on' : ''}" data-mock-choose="${c.id}">
          <b>問${i + 1}　${esc(c.title)}</b>${m.sel.includes(c.id) ? '　✅' : ''}
          <div class="small muted">${esc(c.exam)} ${esc(c.part || '午後')}問${c.number}・設問${caseQuestions(c).length}個</div>
          <div class="small">${esc(c.theme || '')}</div>
        </button>`).join('')}
      <button class="btn danger" data-mock-begin ${m.sel.length === D.choose ? '' : 'disabled'}>この${D.choose}問で解き始める</button>
      <button class="btn ghost" data-mock-pause>中断してホームへ${m.deadline ? '（時間は進みます）' : ''}</button>`;
  }
  const it = m.qs[m.index];
  const f = mockBFind(it.cid, it.qid);
  const firstOfScene = m.index === 0 || mockBFind(m.qs[m.index - 1].cid, m.qs[m.index - 1].qid).sc !== f.sc;
  const done = m.picks.filter(x => x !== null).length;
  const choices = m.perms[m.index].map((orig, i) => `
    <button class="choice ${m.picks[m.index] === i ? 'picked' : ''}" data-mock-pick="${i}">
      <span class="kana">${KANA[i]}</span><span>${esc(f.q.choices[orig].text)}</span></button>`).join('');
  const grid = m.qs.map((x, i) => `${i === 0 || x.cid !== m.qs[i - 1].cid ? `<div class="mock-gridlabel">${esc((S.cases.find(c => c.id === x.cid) || {}).title || '')}</div>` : ''}<button class="mock-cell ${m.picks[i] !== null ? 'done' : ''} ${m.marks[i] ? 'mark' : ''} ${i === m.index ? 'cur' : ''}" data-mock-go="${i}">${i + 1}</button>`).join('');
  return `
    ${head(`設問 ${m.index + 1} / ${m.qs.length}`)}
    <div class="card">
      <div class="qmeta">${esc(mockBTitle(f.c))}</div>
      <details class="mock-pages" ${firstOfScene ? 'open' : ''}>
        <summary>問題文（冊子 ${f.sc.pages.length}ページ・タップで拡大）</summary>
        ${pagesHtml(f.sc.pages)}
      </details>
    </div>
    <div class="card">
      <div class="qmeta">${esc(f.q.label)}</div>
      <div class="question">${esc(f.q.prompt)}</div>
      ${choices}
      <button class="flag-btn ${m.marks[m.index] ? 'on' : ''}" data-mock-mark>${m.marks[m.index] ? '★ 見直しの印あり' : '☆ あとで見直す'}</button>
    </div>
    <div class="mock-nav">
      <button class="btn secondary" data-mock-go="${m.index - 1}" ${m.index ? '' : 'disabled'}>← 前の設問</button>
      <button class="btn secondary" data-mock-go="${m.index + 1}" ${m.index + 1 < m.qs.length ? '' : 'disabled'}>次の設問 →</button>
    </div>
    <div class="card">
      <div class="small muted">回答 ${done}/${m.qs.length}　（色つき＝回答済み、★＝見直しの印）</div>
      <div class="mock-grid">${grid}</div>
    </div>
    <button class="btn" data-mock-submit>解答を提出して採点する</button>
    <button class="btn ghost" data-mock-pause>中断してホームへ${m.deadline ? '（時間は進みます）' : ''}</button>`;
}
function mockBSubmitEntry(m, D, timeUp) {
  const items = m.qs.map((x, i) => {
    const f = mockBFind(x.cid, x.qid);
    const pick = m.picks[i];
    return { cid: x.cid, qid: x.qid, perm: m.perms[i], pick, ok: pick !== null && !!(f && f.q.choices[m.perms[i][pick]].correct) };
  });
  const correct = items.filter(x => x.ok).length;
  const fields = (m.chosen || []).map(cid => {
    const its = items.filter(x => x.cid === cid);
    const c = (S.cases || []).find(x => x.id === cid) || {};
    return { name: c.title || cid, cid, ok: its.filter(x => x.ok).length, n: its.length };
  });
  return {
    type: 'b', at: new Date().toISOString(), pool: m.pool, correct, total: items.length,
    minutes: m.minutes ?? D.minutes, fields, groups: [], items, timeUp: !!timeUp,
    pass: items.length > 0 && correct / items.length >= D.passRate,
    sec: Math.round((Math.min(Date.now(), m.deadline || Infinity) - m.startedAt) / 1000),
  };
}
function renderMockBResult(e) {
  const D = mockDef(e);
  const f = S.mockFilter || 'all';
  const pct = e.total ? Math.round(e.correct / e.total * 100) : 0;
  const rate = x => x.n ? x.ok / x.n : 0;
  const weak = e.fields.filter(x => rate(x) < D.passRate);
  const rows = e.items.map((it, i) => ({ it, i, f: mockBFind(it.cid, it.qid) })).filter(r => r.f && (f === 'all' || !r.it.ok));
  return `
    <div class="topbar">
      <button class="btn ghost" data-go="mockmenu">← 模試へ</button>
      <div class="title">模試の結果</div>
      <span style="width:48px"></span>
    </div>
    <div class="result-title ${e.pass ? 'good' : 'bad'}">${e.pass ? '合格ライン到達' : '合格ラインに届かず'}</div>
    <div class="card">
      <table class="kv">
        <tr><td>模試</td><td>${esc(D.name)}</td></tr>
        <tr><td>正解</td><td>${e.correct} / ${e.total}設問（${pct}%）</td></tr>
        <tr><td>合格ライン</td><td>${Math.ceil(e.total * D.passRate)}設問（${Math.round(D.passRate * 100)}%）</td></tr>
        <tr><td>かかった時間</td><td>${Math.floor(e.sec / 60)}分${e.sec % 60}秒${e.timeUp ? '（時間切れ）' : ''}</td></tr>
        <tr><td>未回答</td><td>${e.items.filter(x => x.pick === null).length}設問</td></tr>
      </table>
    </div>
    <div class="card">
      <h3>問題ごとの採点</h3>
      ${e.fields.map(x => `
        <div class="mock-field">
          <span>${esc(x.name)}</span><span class="${rate(x) >= D.passRate ? 'ok' : 'ng'}">${x.ok}/${x.n}</span>
          <div class="bar"><span style="width:${Math.round(rate(x) * 100)}%"></span></div>
        </div>`).join('')}
    </div>
    <div class="card">
      <h3>次に対策すべきテーマ</h3>
      ${weak.length ? weak.map(x => {
        const c = (S.cases || []).find(k => k.id === x.cid) || {};
        const ng = e.items.map((it, i) => ({ it, i })).filter(r => r.it.cid === x.cid && !r.it.ok);
        return `<div class="mock-advice"><b class="ng">${esc(x.name)}</b>　${x.ok}/${x.n}
          <p class="small">${esc(c.theme || '')}</p>
          <p class="small muted">間違えた設問：${ng.map(r => `${r.i + 1}`).join('、')}　→ ふだんの任務でこの事件ファイルをもう一度解くと復習になります。</p></div>`;
      }).join('') : '<p class="small">6割を切った問題はありません。この調子！</p>'}
    </div>
    <div class="meal-tabs">
      <button class="${f === 'all' ? 'on' : ''}" data-mock-filter="all">全設問</button>
      <button class="${f === 'ng' ? 'on' : ''}" data-mock-filter="ng">間違えた設問だけ（${e.total - e.correct}）</button>
    </div>
    ${rows.map(({ it, i, f: x }) => `
      <details class="card mock-ans">
        <summary>${it.ok ? '<b class="ok">○</b>' : '<b class="ng">×</b>'} 設問${i + 1}　${esc(x.q.label)}<span class="small muted">　${esc(x.c.title)}</span></summary>
        <div class="qmeta">${esc(mockBTitle(x.c))}</div>
        <div class="question">${esc(x.q.prompt)}</div>
        ${it.perm.map((orig, k) => { const ch = x.q.choices[orig]; return `<div class="choice ${ch.correct ? 'correct' : k === it.pick ? 'wrong' : ''}"><span class="kana">${KANA[k]}</span><span>${esc(ch.text)}${k === it.pick ? '　（あなた）' : ''}</span></div>`; }).join('')}
        ${it.pick !== null ? `<p class="small">${esc(x.q.choices[it.perm[it.pick]].result || '')}</p>` : ''}
        <div class="explain">
          <p class="small"><b>IPAの解答例：</b>${esc(x.q.answer || '')}</p>
          <p class="small" style="white-space:pre-wrap">${esc(x.q.explanation || '')}</p>
        </div>
      </details>`).join('')}
    <button class="btn" data-go="mockmenu">模試のトップへ</button>
    <button class="btn secondary" data-go="home">ホームへ</button>
  `;
}

function renderMockMenu() {
  const D0 = mockDef(S.mockType);
  const pools = mockPools(D0);
  const run = S.mock || mockLoad();
  const log = S.player.mockLog;
  const D = mockDef(S.mockType);
  const g = D.groups.map(x => `${x.name}${x.n}`).join('・');
  return `
    <div class="topbar">
      <button class="btn ghost" data-go="home">← 戻る</button>
      <div class="title">模試</div>
      <span style="width:48px"></span>
    </div>
    ${run ? `
      <div class="card mode-card">
        <h2>📝 中断中の模試：${esc(mockDef(run).name)}</h2>
        <div class="payday">${run.type === 'b' && !run.chosen ? '問題を選ぶ前' : `${run.picks.filter(x => x !== null).length}/${run.qs.length}問回答`}${run.deadline ? '、' + mockClock(mockLeft(run)) : ''}</div>
        <button class="btn" data-mock-resume>続きから解く</button>
        <button class="btn ghost" data-mock-discard>中断中の模試を破棄する</button>
      </div>
    ` : ''}
    ${`
      <div class="meal-tabs">
        ${Object.values(MOCKS).map(x => `<button class="${x.type === D.type ? 'on' : ''}" data-mock-type="${x.type}">${esc(x.name)}</button>`).join('')}
      </div>
      ${D.b ? mockBMenuCard(D) : `<div class="card mode-card">
        <h2>📝 ${esc(D.name)}</h2>
        <p class="muted">本番と同じ${D.count}問・${D.minutes}分（時間は変えられます）。${esc(D.from || '応用情報 2024・2025年度の午前（初見の模試用）か、これまでの過去問')}から、本番の配分（${g}）で出題します。${D.type === 'ap' ? '1回分を選ぶと、その回の80問を本番そのままで解けます。' : ''}<br>
        解いている間は正解を表示しません。前の問題に戻って答えを変えられます。最後に提出すると、まとめて採点します。<br>
        合格ラインは${Math.round(D.passRate * 100)}%（${Math.ceil(D.count * D.passRate)}問）。結果では分野ごとの点数と、次に対策すべき分野を出します。評価pt・日付・お金は動きません。</p>
        ${pools.length ? `
          <label class="small muted" for="mockPool">出題範囲</label>
          <select id="mockPool">
            <option value="all">${D.allLabel || '2024・2025年度（初見の模試用）'}の全部から${D.count}問</option>
            <option value="past">${esc(D.pastLabel || '2018〜2023年度の過去問')}（ふだん解いている問題）から${D.count}問</option>
            ${pools.map(p => `<option value="${esc(p.exam)}">${esc(p.exam)}${p.n <= D.count ? '（その回をまるごと）' : `から${D.count}問`}</option>`).join('')}
          </select>
          <label class="small muted" for="mockOrder">問題の並び</label>
          <select id="mockOrder">
            <option value="field">本番どおり（${D.groups.map(x => x.name).join("→")}）</option>
            <option value="random">ランダム（分野がバラバラに出る）</option>
          </select>
          <label class="small muted" for="mockTime">時間制限</label>
          <select id="mockTime">
            ${D.times.map(t => `<option value="${t}">${t ? `${t}分${t === D.minutes ? '（本番と同じ）' : ''}` : '制限なし（経過時間だけ表示）'}</option>`).join('')}
          </select>
          <button class="btn danger" data-mock-start>模試を始める</button>
        ` : '<p class="small">模試用の問題がまだありません。</p>'}
      </div>`}
    `}
    ${log.length ? `
      <div class="card">
        <h3>これまでの模試</h3>
        ${log.map((e, i) => ({ e, i })).reverse().map(({ e, i }) => `
          <button class="log-item mock-log" data-mock-view="${i}">
            ${esc(e.at.slice(5, 10).replace('-', '/'))}　${esc(mockDef(e).name)}　${e.correct}/${e.total}問（${Math.round(e.correct / e.total * 100)}%）
            ${e.pass ? '<b class="ok">合格ライン到達</b>' : '<b class="ng">不合格</b>'} ›
          </button>`).join('')}
      </div>` : ''}
  `;
}

function renderMock() {
  const m = S.mock;
  if (m.type === 'b') return renderMockB();
  const q = m.qs[m.index];
  const done = m.picks.filter(x => x !== null).length;
  const left = mockLeft(m);
  const D = mockDef(m);
  const choices = q.choices.map((c, i) => `
    <button class="choice ${m.picks[m.index] === i ? 'picked' : ''}" data-mock-pick="${i}">
      <span class="kana">${KANA[i]}</span><span>${esc(c)}</span></button>`).join('');
  const grid = m.qs.map((_, i) => `<button class="mock-cell ${m.picks[i] !== null ? 'done' : ''} ${m.marks[i] ? 'mark' : ''} ${i === m.index ? 'cur' : ''}" data-mock-go="${i}">${i + 1}</button>`).join('');
  return `
    <div class="battle-head">
      <span>${esc(D.name)}　問${m.index + 1} / ${m.qs.length}</span>
      <span id="mockTimer" class="timer ${left !== null && left <= 5 * 60000 ? 'low' : ''}">${mockClock(left)}</span>
    </div>
    <div class="card">
      <div class="qmeta">問${m.index + 1}${q.field ? `・${esc(q.field)}` : ''}</div>
      <div class="question">${esc(q.question)}</div>
      ${q.figure ? `<a href="figures/${encodeURIComponent(q.figure)}" target="_blank" rel="noopener"><img class="figure" src="figures/${encodeURIComponent(q.figure)}" alt="問題の図表"></a><p class="muted small" style="margin-top:-6px">図をタップすると拡大できます</p>` : ''}
      ${choices}
      <button class="flag-btn ${m.marks[m.index] ? 'on' : ''}" data-mock-mark>${m.marks[m.index] ? '★ 見直しの印あり' : '☆ あとで見直す'}</button>
    </div>
    <div class="mock-nav">
      <button class="btn secondary" data-mock-go="${m.index - 1}" ${m.index ? '' : 'disabled'}>← 前の問題</button>
      <button class="btn secondary" data-mock-go="${m.index + 1}" ${m.index + 1 < m.qs.length ? '' : 'disabled'}>次の問題 →</button>
    </div>
    <div class="card">
      <div class="small muted">回答 ${done}/${m.qs.length}問　（色つき＝回答済み、★＝見直しの印）</div>
      <div class="mock-grid">${grid}</div>
    </div>
    <button class="btn" data-mock-submit>解答を提出して採点する</button>
    <button class="btn ghost" data-mock-pause>中断してホームへ${m.deadline ? '（時間は進みます）' : ''}</button>
  `;
}

function mockFieldsOf(e, byId) {
  if (e.fields) return e.fields;
  return mockFieldList(mockDef(e)).map(name => {
    const its = e.items.filter(x => byId.get(x.id)?.field === name);
    return { name, ok: its.filter(x => x.ok).length, n: its.length };
  }).filter(f => f.n);
}
function mockFieldCard(e, byId) {
  const D = mockDef(e);
  const fs = mockFieldsOf(e, byId);
  const rate = f => f.ok / f.n;
  const weak = fs.filter(f => f.ok < f.n && rate(f) < D.passRate).sort((a, b) => rate(a) - rate(b) || b.n - a.n);
  const near = fs.filter(f => f.ok < f.n && rate(f) >= D.passRate).sort((a, b) => rate(a) - rate(b));
  const wrongIn = name => e.items.map((it, i) => ({ it, i, q: byId.get(it.id) })).filter(r => r.q && r.q.field === name && !r.it.ok);
  const advice = (f, strong) => `
    <div class="mock-advice">
      <b class="${strong ? 'ng' : ''}">${esc(f.name)}</b>　${f.ok}/${f.n}問（${Math.round(rate(f) * 100)}%）
      <p class="small">${esc(MOCK_TIPS[f.name] || '')}</p>
      <p class="small muted">間違えた問題：${wrongIn(f.name).map(r => `問${r.i + 1}`).join('、')}</p>
    </div>`;
  return `
    <div class="card">
      <h3>分野ごとの採点</h3>
      ${fs.map(f => `
        <div class="mock-field">
          <span>${esc(f.name)}</span><span class="${rate(f) >= D.passRate ? 'ok' : 'ng'}">${f.ok}/${f.n}</span>
          <div class="bar"><span style="width:${Math.round(rate(f) * 100)}%"></span></div>
        </div>`).join('')}
    </div>
    <div class="card">
      <h3>次に対策すべき分野</h3>
      ${weak.length ? weak.slice(0, 4).map(f => advice(f, true)).join('') : '<p class="small">6割を切った分野はありません。この調子！</p>'}
      ${weak.length > 4 ? `<p class="small muted">ほかに6割未満：${weak.slice(4).map(f => esc(f.name)).join('、')}</p>` : ''}
      ${near.length ? `<p class="small muted" style="margin-top:8px">余裕があれば：</p>${near.slice(0, 3).map(f => advice(f, false)).join('')}` : ''}
      <p class="small muted">ふだんの「問題一覧」や1問練習で、同じ分野の過去問を解いておくと効きます。</p>
    </div>`;
}

function renderMockResult() {
  const e = S.player.mockLog[S.mockResult];
  if (!e) return renderMockMenu();
  if (e.type === 'b') return renderMockBResult(e);
  const D = mockDef(e);
  const byId = mockById();
  const f = S.mockFilter || 'all';
  const pct = Math.round(e.correct / e.total * 100);
  const rows = e.items.map((it, i) => ({ it, i, q: byId.get(it.id) })).filter(r => r.q && (f === 'all' || !r.it.ok));
  return `
    <div class="topbar">
      <button class="btn ghost" data-go="mockmenu">← 模試へ</button>
      <div class="title">模試の結果</div>
      <span style="width:48px"></span>
    </div>
    <div class="result-title ${e.pass ? 'good' : 'bad'}">${e.pass ? '合格ライン到達' : '合格ラインに届かず'}</div>
    <div class="card">
      <table class="kv">
        <tr><td>正解</td><td>${e.correct} / ${e.total}問（${pct}%）</td></tr>
        <tr><td>模試</td><td>${esc(D.name)}</td></tr>
        <tr><td>合格ライン</td><td>${Math.ceil(e.total * D.passRate)}問（${Math.round(D.passRate * 100)}%）</td></tr>
        <tr><td>かかった時間</td><td>${Math.floor(e.sec / 60)}分${e.sec % 60}秒${e.timeUp ? '（時間切れ）' : ''}</td></tr>
        <tr><td>未回答</td><td>${e.items.filter(x => x.pick === null).length}問</td></tr>
        <tr><td>条件</td><td>${e.order === 'random' ? 'ランダム順' : '本番どおりの順'}・${e.minutes === 0 ? '時間制限なし' : `${e.minutes || D.minutes}分`}</td></tr>
        ${e.groups.map(g => `<tr><td>${esc(g.name)}</td><td>${g.ok} / ${g.n}問</td></tr>`).join('')}
      </table>
    </div>
    ${mockFieldCard(e, byId)}
    <div class="meal-tabs">
      <button class="${f === 'all' ? 'on' : ''}" data-mock-filter="all">全問</button>
      <button class="${f === 'ng' ? 'on' : ''}" data-mock-filter="ng">間違えた問題だけ（${e.total - e.correct}）</button>
    </div>
    ${rows.map(({ it, i, q }) => `
      <details class="card mock-ans">
        <summary>${it.ok ? '<b class="ok">○</b>' : '<b class="ng">×</b>'} 問${i + 1}　あなた：${it.pick === null ? '未回答' : KANA[it.pick]}　正解：${esc(q.answer)}<span class="small muted">　${esc(q.field || '')}</span></summary>
        <div class="qmeta">${esc(q.exam)} 午前 問${esc(q.number)}</div>
        <div class="question">${esc(q.question)}</div>
        ${q.figure ? `<a href="figures/${encodeURIComponent(q.figure)}" target="_blank" rel="noopener"><img class="figure" src="figures/${encodeURIComponent(q.figure)}" alt="問題の図表"></a>` : ''}
        ${q.choices.map((c, k) => `<div class="choice ${KANA[k] === q.answer ? 'correct' : k === it.pick ? 'wrong' : ''}"><span class="kana">${KANA[k]}</span><span>${esc(c)}</span></div>`).join('')}
        <div class="explain">
          <span class="ai-badge">AI生成の解説・誤りの可能性あり</span>
          <p class="small" style="white-space:pre-wrap">${q.explanation ? esc(q.explanation) : '解説はまだありません。'}</p>
        </div>
      </details>`).join('')}
    <button class="btn" data-go="mockmenu">模試のトップへ</button>
    <button class="btn secondary" data-go="home">ホームへ</button>
  `;
}

function mockClick(d) {
  if ('mockStart' in d) return mockStart();
  if (d.mockType) { S.mockType = d.mockType; return render(); }
  if (d.mockChoose) { const m = S.mock, k = m.sel.indexOf(d.mockChoose); if (k >= 0) m.sel.splice(k, 1); else if (m.sel.length < mockDef(m).choose) m.sel.push(d.mockChoose); else return toast('選べるのは2問までです'); mockSave(); return render(); }
  if ('mockBegin' in d) return mockBBegin();
  if ('mockResume' in d) { S.mock = S.mock || mockLoad(); if (!S.mock) return toast('続きを読み込めませんでした'); go('mock'); return mockTimer(); }
  if ('mockDiscard' in d) { if (confirm('中断中の模試を破棄しますか？')) { S.mock = null; mockSave(); render(); } return; }
  if (d.mockPick !== undefined) { S.mock.picks[S.mock.index] = Number(d.mockPick); mockSave(); return render(); }
  if ('mockMark' in d) { S.mock.marks[S.mock.index] = !S.mock.marks[S.mock.index]; mockSave(); return render(); }
  if (d.mockGo !== undefined) { const n = Number(d.mockGo); if (n >= 0 && n < S.mock.qs.length) { S.mock.index = n; mockSave(); render(); window.scrollTo(0, 0); } return; }
  if ('mockSubmit' in d) return mockSubmit(false);
  if ('mockPause' in d) { mockSave(); return go('home'); }
  if (d.mockView !== undefined) { S.mockResult = Number(d.mockView); S.mockFilter = 'all'; return go('mockresult'); }
  if (d.mockFilter) { S.mockFilter = d.mockFilter; return render(); }
}

function render() {
  const screens = {
    home: renderHome,
    select: renderSelect,
    battle: renderBattle,
    result: renderResult,
    case: renderCase,
    backup: renderBackup,
    shop: renderShop,
    slot: renderSlot,
    stats: renderStats,
    list: renderList,
    qview: renderQView,
    house: renderHouse,
    life: renderLife,
    eat: renderEat,
    budget: renderBudget,
    goals: renderGoals,
    cards: renderCards,
    listen: renderListen,
    mockmenu: renderMockMenu,
    mock: renderMock,
    mockresult: renderMockResult,
  };
  if (S.screen === 'battle' && !S.battle) S.screen = 'home';
  if (S.screen === 'case' && !S.caseRun) S.screen = 'home';
  if (S.screen === 'mock' && !S.mock) S.screen = 'mockmenu';
  if (S.player && S.player.hunger < 0 && !['result', 'eat', 'backup'].includes(S.screen)) { S.eatCtx = S.eatCtx || {}; S.screen = 'eat'; }
  $app().innerHTML = (screens[S.screen] || renderHome)();
}

document.addEventListener('click', (e) => {
  if (e.target.closest('[data-case-tap]')) return caseAdvance();
  const t = e.target.closest('button');
  if (!t) return;
  const d = t.dataset;
  if (d.go) { if (d.go === 'budget') S.budgetMonth = null; return go(d.go); }
  if ('eatNow' in d) { S.eatCtx = { voluntary: true }; return go('eat'); }
  if (d.budgetM !== undefined) { S.budgetMonth = Number(d.budgetM); return render(); }
  if (d.goalSet) { S.player.goal = d.goalSet; savePlayer(); toast('目標にしました'); return render(); }
  if (d.goalBuy) return buyGoal(d.goalBuy);
  if ('gym' in d) return toggleGym();
  if (Object.keys(d).some(k => k.startsWith('mock'))) return mockClick(d);
  if (d.cards) return cardsStart(d.cards);
  if (d.taudio) return termAudioPlay(d.taudio);
  if (d.akind) { S.audioKind = d.akind; return render(); }
  if (d.listen) { const a = document.getElementById('termAudio'); if (a) a.pause(); return listenStart(d.listen); }
  if (d.lpref) {
    if (d.lpref === 'loop') { const a = document.getElementById('termAudio'); if (a) a.loop = d.lval === 'one'; return listenSetPref('loop', d.lval); }
    return listenSetPref(d.lpref, d.lpref === 'expl' ? d.lval === '1' : Number(d.lval));
  }
  if ('lplay' in d) return listenPlay();
  if ('lpause' in d) return listenPause();
  if (d.lskip) return listenSkip(Number(d.lskip));
  if ('lquit' in d) { listenStop(); S.listen = null; return render(); }
  if ('cardFlip' in d) { S.cards.show = true; return render(); }
  if ('cardOk' in d) return cardMark(true);
  if ('cardNg' in d) return cardMark(false);
  if ('cardQuit' in d) { S.cards = null; return render(); }
  if (d.start) return startBattle(d.start);
  if (d.practice) return startBattle('practice', d.practice);
  if (d.qview) { S.qview = d.qview; S.qviewShow = false; return go('qview'); }
  if ('qshow' in d) { S.qviewShow = true; return render(); }
  if ('switchExam' in d) return switchExam();
  if (d.listSec || d.listState) {
    if (d.listSec) S.listSec = d.listSec;
    if (d.listState) S.listState = d.listState;
    return render();
  }
  if (d.pick !== undefined) return answer(Number(d.pick));
  if ('next' in d) return nextQuestion();
  if (d.flag) return toggleFlag(d.flag);
  if ('caseStart' in d) return startCase();
  if ('caseNext' in d) return caseAdvance();
  if ('caseSkiptalk' in d) { const r = S.caseRun; r.line = r.c.scenes[r.scene].dialogue.length; return render(); }
  if ('caseSubmit' in d) return caseSubmit();
  if ('caseWritten' in d || 'caseSkip' in d) {
    const memo = document.getElementById('caseInput');
    S.caseRun.memo = 'caseSkip' in d ? '' : (memo ? memo.value.trim() : '');
    if ('caseWritten' in d && !S.caseRun.memo) return toast('何か書いてみよう。思いつかなければ「わからない」へ');
    S.caseRun.step = 'choose';
    return render();
  }
  if (d.casePick !== undefined) {
    S.caseRun.pick = Number(d.casePick);
    return render();
  }
  if ('caseRetreat' in d) {
    if (confirm('打ち切ると任務失敗として扱われます。よろしいですか？')) finishCase(true);
    return;
  }
  if ('retreat' in d) {
    if (confirm('撤退すると任務失敗として扱われます。本当に撤退しますか？')) finishBattle(true);
    return;
  }
  if (d.buy) return buy(d.buy);
  if (d.spin) return spin(Number(d.spin));
  if (d.mealTab) { mealCtx().mealTab = d.mealTab; return render(); }
  if (d.meal) return eat(d.meal);
  if (d.move) return moveHome(d.move);
  if (d.marry) return marry(d.marry);
  if (d.stats) { S.statsFilter = d.stats; return render(); }
  if ('forensic' in d) return useForensic();
  if ('hint' in d) return useHint();
  if ('export' in d) return doExport();
  if ('import' in d) return document.getElementById('importFile').click();
  if ('reset' in d) {
    if (confirm('本当にすべての記録を消しますか？元に戻せません。')) {
      S.player = newPlayer();
      savePlayer();
      toast('記録を消しました');
      go('home');
    }
  }
});

document.addEventListener('input', (e) => {
  if (e.target.id !== 'caseInput') return;
  const n = [...e.target.value.replace(/\s/g, '')].length;
  const el = document.getElementById('charCount');
  if (el) el.textContent = `${n}字`;
  if (S.caseRun) S.caseRun.memo = e.target.value;
});

document.addEventListener('change', async (e) => {
  if (e.target.id !== 'importFile') return;
  const f = e.target.files && e.target.files[0];
  if (!f) return;
  importText(await f.text());
  e.target.value = '';
});

async function loadQuestions() {
  const res = await fetch('data/questions.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error('問題データを読み込めませんでした');
  const data = await res.json();
  return Array.isArray(data) ? data : data.questions || [];
}

async function init() {
  // ブラウザに「この記録は消さないで」と頼む（対応していれば）
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* 何もしない */ }
  if (IS_AP) document.title = '応用情報RPG';
  S.player = loadPlayer() || newPlayer();
  savePlayer();

  try {
    const res = await fetch('data/terms.json', { cache: 'no-cache' });
    if (res.ok) S.terms = await res.json();
  } catch (e) { console.error(e); }
  try {
    const res = await fetch('data/situations.json', { cache: 'no-cache' });
    if (res.ok) S.situations = await res.json();
  } catch (e) { console.error(e); }
  try {
    const res = await fetch('audio/index.json', { cache: 'no-cache' });
    if (res.ok) S.audioIndex = await res.json();
  } catch (e) { console.error(e); }

  try {
    const res = await fetch('data/cases.json', { cache: 'no-cache' });
    if (res.ok) S.cases = IS_AP ? [] : await res.json();
  } catch (e) { console.error(e); }

  try {
    // 応用情報版は応用情報の午前だけ（支援士の問題は出さない）。支援士版は応用情報版用のコピー（apCopy）を除く
    const all = (await loadQuestions()).filter(q => IS_AP ? q.id.startsWith('ap') : !q.apCopy);
    // 模試用（応用情報2024・25）は通常の出題に出さない
    S.mockQuestions = all.filter(q => q.mock);
    S.questions = all.filter(q => !q.mock);
  } catch (e) {
    console.error(e);
    S.questions = [];
    toast(e.message, 5000);
  }

  render();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(console.error);
  }
}

// テスト用に計算部分を外から使えるようにする
if (typeof window !== 'undefined') {
  window.__rpg = { ROLES, RULES, MODES, applyMission, advanceGameTime, gameCalendar, gameAge, normalizePlayer, newPlayer, addDays, S };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
