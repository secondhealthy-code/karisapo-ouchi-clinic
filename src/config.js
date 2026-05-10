// ══════════════════════════════════════════════════════════
// カリサポ シミュレーター 企業固有設定ファイル (config.js)
// ══════════════════════════════════════════════════════════
// このファイルを導入先ごとにカスタマイズしてください。
// App.jsx（シミュレーター本体）は全導入先で共通です。
// ══════════════════════════════════════════════════════════

const CONFIG = {

  // ── 企業情報 ──
  company: {
    name: "おうちのクリニック",                          // 企業名・サービス名
    tagline: "住宅ローン借り換えサービス",      // タグライン
    logoUrl: "/logo-ouchi-clinic.png",          // public 配下のファイル or 外部URL
    siteUrl: "https://ouchi-ichihara.jp/",
    instagramUrl: "https://www.instagram.com/uchicli_ichihara",
    lineUrl: "https://page.line.me/308bvhpv",
    liffUrl: "",                                // LIFF URL（設定済みの場合）
    phone: "0120-097-441",                                  // 電話番号（空の場合は非表示）
  },

  // ── ブランドカラー ──
  colors: {
    primary: "#5AB450",       // メインカラー（グリーン）
    secondary: "#675D61",     // セカンダリ（グレー）
    accent: "#FFFF2D",        // アクセントカラー（イエロー）
    accentDark: "#231815",    // アクセント暗め（ブラック）
    lineGreen: "#06C755",     // LINEボタン色
  },

  // ── 対象エリア・金融機関 ──
  area: "千葉",               // 対象エリア名
  banks: [
    { name: "千葉銀行", variable: 1.225, fixed10: 2.710, fixed35: 3.250 },
    { name: "千葉興業銀行", variable: 1.175, fixed10: 2.830, fixed35: 3.150 },
    { name: "京葉銀行", variable: 1.225, fixed10: 2.965, fixed35: 3.640 },
    { name: "ろうきん", variable: 1.100, fixed10: 2.550, fixed35: 3.050 },
    { name: "千葉信用金庫", variable: 1.250, fixed10: 3.050, fixed35: 3.500 },
    { name: "JA（農協）", variable: 1.150, fixed10: 2.700, fixed35: 3.200 },
  ],
  bankDataDate: "2026年5月",  // 金利データの基準日

  // ── デフォルト値 ──
  defaults: {
    balance: 2000,            // 残債（万円）
    currentRate: 1.2,         // 現在金利（%）
    remainYears: 20,          // 残年数
    newRate: 0.7,             // 借り換え後金利（%）
    newYears: 25,             // 借り換え後年数
  },

  // ── リフォームメニュー ──
  reformPresets: [
    { name: "10年メンテパック", cost: 300, desc: "外壁屋根塗装＋防蟻＋バルコニー防水＋10年延長保証" },
    { name: "外壁塗装", cost: 150, desc: "外壁塗装単体" },
    { name: "太陽光・蓄電池", cost: 450, desc: "太陽光＋蓄電池設置" },
    { name: "中規模リフォーム", cost: 200, desc: "水回り・内装" },
    { name: "大規模リフォーム", cost: 500, desc: "水回り全体＋外装" },
    { name: "カスタム金額", cost: 0, desc: "金額を自由入力" },
  ],

  // ── 訴求テキスト ──
  messages: {
    headerTitle: "住宅ローン借り換え\nシミュレーター",
    headerSub: "金利タイプ・返済方法を選んで\n借り換えメリットを無料診断",
    reformBanner: "リフォーム代を住宅ローンに組み込んで借り換えることで、手元の現金を出さずにリフォームが可能です。",
    simpleBanner: "金利上昇局面の今こそ、金利の安い銀行への借り換えや返済年数の延長で月々の負担を軽減するチャンスです。",
    ctaTitle: "借り換えの無料相談はこちら",
    ctaSub: "住まいのプロが、金融機関の比較から最適なプランのご提案まで無料でサポートします。",
    ctaSiteButton: "おうちのクリニック公式サイトで相談する",
    ctaInstagramButton: "Instagramをフォローする",
    ctaLineButton: "LINEで無料診断する",
    poweredBy: "おうちのクリニック ー 住宅ローン借り換えサービス",
  },

  // ── 機能ON/OFF ──
  features: {
    showReformMode: true,     // リフォーム込みモードを表示
    showBankComparison: true, // 金融機関比較表を表示
    showInstagram: true,      // Instagramリンクを表示
    showLine: true,           // LINEボタンを表示
    showCharts: true,         // グラフを表示
  },

  // ── GA4トラッキング ──
  analytics: {
    ga4Id: "",                // GA4測定ID（例: "G-XXXXXXXXXX"）
  },
};

export default CONFIG;
