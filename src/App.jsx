import { useState, useMemo, useEffect } from "react";
import CONFIG from "./config.js";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";

// ── Calculation Logic ──
function calcMonthlyEqual(principal, annualRate, months) {
  if (months <= 0) return 0;
  if (annualRate === 0) return principal / months;
  const r = annualRate / 100 / 12;
  return (principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
}

function calcMonthlyPrincipal(principal, annualRate, months, currentMonth) {
  if (months <= 0) return 0;
  const principalPart = principal / months;
  if (annualRate === 0) return principalPart;
  const r = annualRate / 100 / 12;
  const remaining = principal - principalPart * (currentMonth - 1);
  return principalPart + remaining * r;
}

function calcTotalDualRate(principal, rate1, months1, rate2, months2, method, bonus, bonusRate1, bonusRate2) {
  const mainPrincipal = principal - bonus;
  const bonusPrincipal = bonus;
  let total = 0;
  let remaining = mainPrincipal;
  let bonusRemaining = bonusPrincipal;
  const totalMonths = months1 + months2;

  if (method === "equal") {
    // Phase 1
    if (months1 > 0 && rate1 > 0) {
      const m1 = calcMonthlyEqual(remaining, rate1, totalMonths);
      const r1 = rate1 / 100 / 12;
      for (let i = 0; i < months1; i++) {
        const interest = remaining * r1;
        const princ = m1 - interest;
        remaining -= princ;
        total += m1;
      }
    } else if (months1 > 0) {
      const m1 = remaining / totalMonths;
      for (let i = 0; i < months1; i++) {
        remaining -= m1;
        total += m1;
      }
    }
    // Phase 2
    if (months2 > 0 && remaining > 0) {
      const m2 = calcMonthlyEqual(remaining, rate2, months2);
      total += m2 * months2;
    }
    // Bonus
    if (bonusPrincipal > 0) {
      const bonusCount1 = Math.floor(months1 / 6);
      const bonusCount2 = Math.floor(months2 / 6);
      if (bonusCount1 + bonusCount2 > 0) {
        const bm1 = calcMonthlyEqual(bonusPrincipal, bonusRate1 || rate1, (bonusCount1 + bonusCount2));
        total += bm1 * (bonusCount1 + bonusCount2);
      }
    }
  } else {
    // 元金均等
    const monthlyPrinc = remaining / totalMonths;
    for (let i = 0; i < months1; i++) {
      const r = rate1 / 100 / 12;
      total += monthlyPrinc + remaining * r;
      remaining -= monthlyPrinc;
    }
    for (let i = 0; i < months2; i++) {
      const r = rate2 / 100 / 12;
      total += monthlyPrinc + remaining * r;
      remaining -= monthlyPrinc;
    }
    if (bonusPrincipal > 0) {
      const bonusMonthlyP = bonusPrincipal / ((months1 + months2) / 6);
      let bRem = bonusPrincipal;
      const bCount = Math.floor((months1 + months2) / 6);
      for (let i = 0; i < bCount; i++) {
        const br = (i < Math.floor(months1 / 6) ? (bonusRate1 || rate1) : (bonusRate2 || rate2)) / 100 / 2;
        total += bonusMonthlyP + bRem * br;
        bRem -= bonusMonthlyP;
      }
    }
  }
  return total;
}

function calcSimple(principal, rate, months, method) {
  if (method === "equal") {
    const m = calcMonthlyEqual(principal, rate, months);
    return { monthly: m, total: m * months };
  } else {
    const first = calcMonthlyPrincipal(principal, rate, months, 1);
    const last = calcMonthlyPrincipal(principal, rate, months, months);
    let total = 0;
    for (let i = 1; i <= months; i++) {
      total += calcMonthlyPrincipal(principal, rate, months, i);
    }
    return { monthly: first, monthlyLast: last, total };
  }
}

function fmt(n) { return Math.round(n).toLocaleString("ja-JP"); }
function fmtMan(n) { return Math.round(n / 10000).toLocaleString("ja-JP"); }

// ── Rate Type Labels ──
const RATE_TYPES = [
  { key: "variable", label: "変動金利", desc: "半年ごとに見直し" },
  { key: "fixed10", label: "10年固定", desc: "10年間金利固定" },
  { key: "fixed35", label: "35年固定", desc: "全期間金利固定" },
];

// ── Reform Presets ──
const reformPresets = [
  { name: "10年メンテパック", cost: 300, desc: "外壁屋根塗装＋防蟻＋バルコニー防水＋10年延長保証" },
  { name: "外壁塗装", cost: 150, desc: "外壁塗装単体" },
  { name: "太陽光・蓄電池", cost: 450, desc: "太陽光＋蓄電池設置" },
  { name: "中規模リフォーム", cost: 200, desc: "水回り・内装" },
  { name: "大規模リフォーム", cost: 500, desc: "水回り全体＋外装" },
  { name: "カスタム金額", cost: 0, desc: "金額を自由入力" },
];

// ── Bank Data ──
const banks = [
  { name: "千葉銀行", variable: 0.725, fixed10: 1.55, fixed35: 1.95 },
  { name: "千葉興業銀行", variable: 0.775, fixed10: 1.50, fixed35: 1.90 },
  { name: "京葉銀行", variable: 0.750, fixed10: 1.60, fixed35: 2.00 },
  { name: "ろうきん", variable: 0.80, fixed10: 1.35, fixed35: 1.85 },
  { name: "千葉信用金庫", variable: 0.85, fixed10: 1.65, fixed35: 2.10 },
  { name: "JA（農協）", variable: 0.80, fixed10: 1.45, fixed35: 1.92 },
];

const PIE_COLORS = ["#0f2848", "#e8963e"];

// ── Styles ──
const card = {
  background: "#fff", borderRadius: 16, padding: "20px 18px",
  boxShadow: "0 2px 16px rgba(15,40,72,0.06)", marginBottom: 16,
};

const sectionTitle = (text, sub) => (
  <div style={{ marginBottom: 14 }}>
    <h2 style={{ fontSize: 16, fontWeight: 800, color: "#0f2848", margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{ display: "inline-block", width: 4, height: 20, background: "linear-gradient(180deg,#e8963e,#d4782a)", borderRadius: 2, flexShrink: 0 }} />
      {text}
    </h2>
    {sub && <p style={{ fontSize: 12, color: "#7a8a9e", margin: "3px 0 0 12px" }}>{sub}</p>}
  </div>
);

function SliderInput({ label, value, onChange, min, max, step, unit, note, color = "#0f2848" }) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
        <label style={{ fontSize: 13, fontWeight: 700, color: "#2c3e50" }}>{label}</label>
        <div style={{ display: "flex", alignItems: "baseline", gap: 3 }}>
          <input type="number" value={value} step={step}
            onChange={e => onChange(Math.min(max, Math.max(min, Number(e.target.value))))}
            style={{ width: unit === "万円" ? 75 : 55, textAlign: "right", fontSize: 20, fontWeight: 800, color: "#0f2848", border: "none", borderBottom: "2px solid #e8963e", background: "transparent", outline: "none" }} />
          <span style={{ fontSize: 13, fontWeight: 700, color: "#5a6a7e" }}>{unit}</span>
        </div>
      </div>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(Number(e.target.value))}
        style={{ width: "100%", height: 6, appearance: "none", WebkitAppearance: "none", background: `linear-gradient(to right, ${color} 0%, ${color} ${pct}%, #dde3ec ${pct}%, #dde3ec 100%)`, borderRadius: 3, outline: "none", cursor: "pointer" }} />
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "#9aa5b4", marginTop: 3 }}>
        <span>{min}{unit}</span><span>{max.toLocaleString()}{unit}</span>
      </div>
      {note && <p style={{ fontSize: 11, color: "#9aa5b4", margin: "4px 0 0", lineHeight: 1.5 }}>{note}</p>}
    </div>
  );
}

function RateTypeSelector({ value, onChange, label }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <label style={{ fontSize: 13, fontWeight: 700, color: "#2c3e50", display: "block", marginBottom: 6 }}>{label}</label>
      <div style={{ display: "flex", gap: 6 }}>
        {RATE_TYPES.map(rt => (
          <button key={rt.key} onClick={() => onChange(rt.key)} style={{
            flex: 1, padding: "8px 4px", borderRadius: 10, fontSize: 12, fontWeight: 700, cursor: "pointer",
            border: value === rt.key ? "2px solid #0f2848" : "1px solid #ccd5e0",
            background: value === rt.key ? "#0f2848" : "#fff",
            color: value === rt.key ? "#fff" : "#5a6a7e",
            transition: "all 0.2s",
          }}>
            {rt.label}
            <br /><span style={{ fontSize: 10, fontWeight: 400, opacity: 0.7 }}>{rt.desc}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function OptionalInput({ label, value, onChange, unit, placeholder }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <label style={{ fontSize: 12, fontWeight: 600, color: "#5a6a7e" }}>{label}</label>
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <input type="number" value={value} placeholder={placeholder || "未入力可"}
            onChange={e => onChange(e.target.value === "" ? "" : Number(e.target.value))}
            style={{ width: 100, textAlign: "right", fontSize: 15, fontWeight: 700, color: "#0f2848", border: "1px solid #dde3ec", borderRadius: 8, padding: "6px 8px", outline: "none", background: "#f8fafb" }} />
          <span style={{ fontSize: 12, color: "#7a8a9e" }}>{unit}</span>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════
// Main Component
// ══════════════════════════════════════
export default function KariSapoSimulator() {
  // ── Mode ──
  const [mode, setMode] = useState("reform"); // "reform" | "simple"
  const [animIn, setAnimIn] = useState(false);
  useEffect(() => { setAnimIn(true); }, []);

  // ── Before (Current Loan) ──
  const [balance, setBalance] = useState(2000);
  const [currentRateType, setCurrentRateType] = useState("variable");
  const [currentRate1, setCurrentRate1] = useState(1.2);
  const [currentRate1Period, setCurrentRate1Period] = useState(0); // 0 = 全期間
  const [currentRate2, setCurrentRate2] = useState(1.5);
  const [remainYears, setRemainYears] = useState(20);
  const [repayMethod, setRepayMethod] = useState("equal");
  const [bonusAmount, setBonusAmount] = useState(0);

  // ── After (Refinanced Loan) ──
  const [newRateType, setNewRateType] = useState("variable");
  const [newRate1, setNewRate1] = useState(0.7);
  const [newRate1Period, setNewRate1Period] = useState(0);
  const [newRate2, setNewRate2] = useState(1.0);
  const [newYears, setNewYears] = useState(25);
  const [newRepayMethod, setNewRepayMethod] = useState("equal");
  const [newBonusAmount, setNewBonusAmount] = useState(0);

  // ── Reform ──
  const [reformCost, setReformCost] = useState(300);
  const [selectedReform, setSelectedReform] = useState(0);
  const [customReformCost, setCustomReformCost] = useState(300);

  // ── Fees (optional) ──
  const [financingFee, setFinancingFee] = useState("");
  const [guaranteeFee, setGuaranteeFee] = useState("");

  // ── UI State ──
  const [showBanks, setShowBanks] = useState(false);
  const [showDetail, setShowDetail] = useState(false);

  // ── Calculations ──
  const result = useMemo(() => {
    const P_before = balance * 10000;
    const P_reform = mode === "reform" ? reformCost * 10000 : 0;
    const P_after = P_before + P_reform;

    const monthsBefore = remainYears * 12;
    const monthsAfter = newYears * 12;

    // Before calculation
    let beforeMonths1 = currentRate1Period === 0 ? monthsBefore : currentRate1Period * 12;
    let beforeMonths2 = currentRate1Period === 0 ? 0 : monthsBefore - beforeMonths1;
    if (beforeMonths1 > monthsBefore) { beforeMonths1 = monthsBefore; beforeMonths2 = 0; }

    const beforeTotal = beforeMonths2 > 0
      ? calcTotalDualRate(P_before, currentRate1, beforeMonths1, currentRate2, beforeMonths2, repayMethod, bonusAmount * 10000, currentRate1, currentRate2)
      : calcSimple(P_before - bonusAmount * 10000, currentRate1, monthsBefore, repayMethod).total + (bonusAmount > 0 ? calcSimple(bonusAmount * 10000, currentRate1, Math.floor(monthsBefore / 6), repayMethod).total : 0);

    const beforeMonthly = repayMethod === "equal"
      ? calcMonthlyEqual(P_before - bonusAmount * 10000, currentRate1, monthsBefore)
      : calcMonthlyPrincipal(P_before - bonusAmount * 10000, currentRate1, monthsBefore, 1);

    // After calculation
    let afterMonths1 = newRate1Period === 0 ? monthsAfter : newRate1Period * 12;
    let afterMonths2 = newRate1Period === 0 ? 0 : monthsAfter - afterMonths1;
    if (afterMonths1 > monthsAfter) { afterMonths1 = monthsAfter; afterMonths2 = 0; }

    const afterTotal = afterMonths2 > 0
      ? calcTotalDualRate(P_after, newRate1, afterMonths1, newRate2, afterMonths2, newRepayMethod, newBonusAmount * 10000, newRate1, newRate2)
      : calcSimple(P_after - newBonusAmount * 10000, newRate1, monthsAfter, newRepayMethod).total + (newBonusAmount > 0 ? calcSimple(newBonusAmount * 10000, newRate1, Math.floor(monthsAfter / 6), newRepayMethod).total : 0);

    const afterMonthly = newRepayMethod === "equal"
      ? calcMonthlyEqual(P_after - newBonusAmount * 10000, newRate1, monthsAfter)
      : calcMonthlyPrincipal(P_after - newBonusAmount * 10000, newRate1, monthsAfter, 1);

    // Fees
    const feeTotal = (financingFee !== "" ? financingFee : 0) + (guaranteeFee !== "" ? guaranteeFee : 0);
    const autoExpenses = Math.round(P_after * 0.022 + 20000 + 120000);
    const expenses = feeTotal > 0 ? feeTotal : autoExpenses;

    const monthlySave = beforeMonthly - afterMonthly;
    const totalSave = beforeTotal - afterTotal - expenses;

    // Interest breakdown (first month)
    const r1 = currentRate1 / 100 / 12;
    const r2 = newRate1 / 100 / 12;
    const interestBefore = P_before * r1;
    const interestAfter = P_after * r2;

    return {
      beforeMonthly, afterMonthly, monthlySave,
      beforeTotal, afterTotal, totalSave,
      expenses, P_before, P_after, P_reform,
      interestBefore, principalBefore: beforeMonthly - interestBefore,
      interestAfter, principalAfter: afterMonthly - interestAfter,
      totalInterestBefore: beforeTotal - P_before,
      totalInterestAfter: afterTotal - P_after,
      rateDiff: currentRate1 - newRate1,
    };
  }, [balance, currentRate1, currentRate1Period, currentRate2, remainYears, repayMethod, bonusAmount, newRate1, newRate1Period, newRate2, newYears, newRepayMethod, newBonusAmount, reformCost, mode, financingFee, guaranteeFee, currentRateType, newRateType]);

  const barData = [
    { name: "現在", total: Math.round(result.beforeTotal), interest: Math.round(result.totalInterestBefore) },
    { name: "借り換え後", total: Math.round(result.afterTotal), interest: Math.round(result.totalInterestAfter) },
  ];

  return (
    <div style={{
      minHeight: "100vh", background: "linear-gradient(175deg, #f0f4f8 0%, #e8ecf2 40%, #f5f0eb 100%)",
      fontFamily: "'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic UI', sans-serif",
      maxWidth: 520, margin: "0 auto", padding: "0 0 40px",
      opacity: animIn ? 1 : 0, transition: "opacity 0.6s ease",
    }}>
      {/* ── Header ── */}
      <div style={{
        background: "linear-gradient(135deg, #0f2848 0%, #1a3a5c 50%, #0f2848 100%)",
        padding: "28px 20px 24px", textAlign: "center", position: "relative", overflow: "hidden",
      }}>
        <div style={{ position: "absolute", top: -40, right: -40, width: 160, height: 160, borderRadius: "50%", background: "rgba(232,150,62,0.12)" }} />
        {CONFIG.company.logoUrl ? (
          <div style={{ marginBottom: 12, display: "flex", justifyContent: "center", position: "relative", zIndex: 1 }}>
            <img
              src={CONFIG.company.logoUrl}
              alt={CONFIG.company.name}
              style={{ maxHeight: 72, maxWidth: "min(100%, 340px)", width: "auto", objectFit: "contain", display: "block" }}
            />
          </div>
        ) : null}
        <div style={{ display: "inline-block", padding: "3px 14px", borderRadius: 20, background: "rgba(232,150,62,0.2)", marginBottom: 10 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: "#e8963e", letterSpacing: "0.1em" }}>カリサポ ー 住宅ローン借り換えサービス</span>
        </div>
        <h1 style={{ fontSize: 20, fontWeight: 900, color: "#fff", margin: "0 0 6px", lineHeight: 1.4 }}>
          住宅ローン借り換え<br />シミュレーター
        </h1>
        <p style={{ fontSize: 12, color: "rgba(255,255,255,0.6)", margin: 0, lineHeight: 1.6 }}>
          金利タイプ・返済方法を選んで<br />借り換えメリットを無料診断
        </p>
      </div>

      {/* ── Mode Toggle ── */}
      <div style={{ padding: "16px 16px 0" }}>
        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          {[
            { key: "reform", icon: "🏠", title: "リフォーム込み借り換え", sub: "ローンにリフォーム費用を合算" },
            { key: "simple", icon: "🔄", title: "住宅ローン借り換え", sub: "金利見直し・年数延長" },
          ].map(m => (
            <button key={m.key} onClick={() => setMode(m.key)} style={{
              flex: 1, padding: "14px 10px", borderRadius: 14, cursor: "pointer", textAlign: "center",
              border: mode === m.key ? "2.5px solid #0f2848" : "1.5px solid #ccd5e0",
              background: mode === m.key ? "linear-gradient(135deg, #0f2848, #1a3a5c)" : "#fff",
              color: mode === m.key ? "#fff" : "#2c3e50",
              transition: "all 0.3s", boxShadow: mode === m.key ? "0 4px 16px rgba(15,40,72,0.2)" : "none",
            }}>
              <span style={{ fontSize: 24, display: "block", marginBottom: 4 }}>{m.icon}</span>
              <span style={{ fontSize: 13, fontWeight: 800, display: "block", lineHeight: 1.3 }}>{m.title}</span>
              <span style={{ fontSize: 10, opacity: 0.7, display: "block", marginTop: 2 }}>{m.sub}</span>
            </button>
          ))}
        </div>

        {/* ── Alert Banner ── */}
        <div style={{
          padding: "12px 14px", borderRadius: 12, marginBottom: 16,
          background: "linear-gradient(90deg, #fff8f0, #fff5eb)", border: "1px solid #f0d4b0",
        }}>
          <p style={{ fontSize: 12, color: "#8b5e2a", margin: 0, lineHeight: 1.7, fontWeight: 500 }}>
            {mode === "reform"
              ? <>リフォーム代を<span style={{ fontWeight: 800, color: "#d4782a" }}>住宅ローンに組み込んで借り換え</span>ることで、手元の現金を出さずにリフォームが可能です。</>
              : <><span style={{ fontWeight: 800 }}>金利上昇局面</span>の今こそ、金利の安い銀行への借り換えや<span style={{ fontWeight: 800, color: "#d4782a" }}>返済年数の延長</span>で月々の負担を軽減するチャンスです。</>
            }
          </p>
        </div>

        {/* ══════════════════════════════════════ */}
        {/* ── Reform Selection (reform mode) ── */}
        {/* ══════════════════════════════════════ */}
        {mode === "reform" && (
          <div style={card}>
            {sectionTitle("リフォーム内容を選択", "ローンに合算するリフォーム費用")}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
              {reformPresets.map((r, i) => (
                <button key={i} onClick={() => {
                  setSelectedReform(i);
                  if (i < reformPresets.length - 1) setReformCost(r.cost);
                  else setReformCost(customReformCost);
                }}
                  style={{
                    padding: "7px 12px", borderRadius: 20, fontSize: 11, fontWeight: 600, cursor: "pointer",
                    border: selectedReform === i ? "2px solid #e8963e" : "1px solid #ccc",
                    background: selectedReform === i ? "#fff8f0" : "#fff",
                    color: selectedReform === i ? "#d4782a" : "#5a6a7e",
                  }}>
                  {r.name}{i < reformPresets.length - 1 ? ` (${r.cost}万円)` : ""}
                </button>
              ))}
            </div>
            {selectedReform >= 0 && selectedReform < reformPresets.length - 1 && (
              <p style={{ fontSize: 11, color: "#8b5e2a", background: "#fff8f0", padding: "6px 10px", borderRadius: 8, margin: "0 0 8px" }}>
                {reformPresets[selectedReform].desc}
              </p>
            )}
            {selectedReform === reformPresets.length - 1 && (
              <div style={{ marginTop: 8 }}>
                <SliderInput label="リフォーム費用" value={customReformCost} onChange={v => { setCustomReformCost(v); setReformCost(v); }} min={50} max={1500} step={10} unit="万円" />
              </div>
            )}
            <div style={{ padding: "10px 14px", borderRadius: 10, background: "#f0f7ff", border: "1px solid #d0e4f5" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: "#0f2848" }}>借り換え後の総借入額</span>
                <span style={{ fontSize: 20, fontWeight: 900, color: "#0f2848" }}>
                  {(balance + reformCost).toLocaleString()}<span style={{ fontSize: 13 }}>万円</span>
                </span>
              </div>
              <p style={{ fontSize: 11, color: "#7a8a9e", margin: "4px 0 0" }}>
                残債 {balance.toLocaleString()}万円 ＋ リフォーム {reformCost.toLocaleString()}万円
              </p>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════ */}
        {/* ── Current Loan (Before) ── */}
        {/* ══════════════════════════════════════ */}
        <div style={card}>
          {sectionTitle("現在の住宅ローン", "借り換え前の条件")}

          <SliderInput label="住宅ローン残債" value={balance} onChange={setBalance} min={100} max={5000} step={50} unit="万円" />

          <RateTypeSelector value={currentRateType} onChange={setCurrentRateType} label="現在の金利タイプ" />

          <SliderInput label="現在の金利（当初金利）" value={currentRate1} onChange={setCurrentRate1} min={0.1} max={5.0} step={0.05} unit="%" note="※ 現在の住宅ローン金利をご入力ください。返済明細書でご確認いただけます。" />

          {/* Rate Period */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: "#5a6a7e" }}>当初金利の適用期間</label>
              <select value={currentRate1Period} onChange={e => setCurrentRate1Period(Number(e.target.value))}
                style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #dde3ec", fontSize: 13, color: "#0f2848", fontWeight: 600, background: "#f8fafb" }}>
                <option value={0}>全期間</option>
                {[1,2,3,5,7,10,15,20,25,30].map(y => <option key={y} value={y}>{y}年間</option>)}
              </select>
            </div>
          </div>

          {currentRate1Period > 0 && (
            <SliderInput label="第二金利" value={currentRate2} onChange={setCurrentRate2} min={0.1} max={8.0} step={0.05} unit="%" color="#e8963e" />
          )}

          <SliderInput label="残りの返済年数" value={remainYears} onChange={setRemainYears} min={1} max={50} step={1} unit="年" />

          {/* Repayment Method */}
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 13, fontWeight: 700, color: "#2c3e50", display: "block", marginBottom: 6 }}>返済方法</label>
            <div style={{ display: "flex", gap: 8 }}>
              {[{ k: "equal", l: "元利均等" }, { k: "principal", l: "元金均等" }].map(m => (
                <button key={m.k} onClick={() => setRepayMethod(m.k)} style={{
                  flex: 1, padding: "10px", borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: "pointer",
                  border: repayMethod === m.k ? "2px solid #0f2848" : "1px solid #ccd5e0",
                  background: repayMethod === m.k ? "#0f2848" : "#fff",
                  color: repayMethod === m.k ? "#fff" : "#5a6a7e",
                }}>{m.l}</button>
              ))}
            </div>
          </div>

          <OptionalInput label="ボーナス返済分" value={bonusAmount} onChange={setBonusAmount} unit="万円" placeholder="0" />
        </div>

        {/* ══════════════════════════════════════ */}
        {/* ── After (Refinanced Loan) ── */}
        {/* ══════════════════════════════════════ */}
        <div style={{ ...card, border: "2px solid #e8963e" }}>
          {sectionTitle("借り換え後の条件", "希望する借り換え条件を設定")}

          <RateTypeSelector value={newRateType} onChange={setNewRateType} label="借り換え後の金利タイプ" />

          <SliderInput label="借り換え後の金利（当初金利）" value={newRate1} onChange={setNewRate1} min={0.1} max={5.0} step={0.05} unit="%" color="#e8963e" />

          <div style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: "#5a6a7e" }}>当初金利の適用期間</label>
              <select value={newRate1Period} onChange={e => setNewRate1Period(Number(e.target.value))}
                style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #dde3ec", fontSize: 13, color: "#0f2848", fontWeight: 600, background: "#f8fafb" }}>
                <option value={0}>全期間</option>
                {[1,2,3,5,7,10,15,20,25,30,35].map(y => <option key={y} value={y}>{y}年間</option>)}
              </select>
            </div>
          </div>

          {newRate1Period > 0 && (
            <SliderInput label="第二金利" value={newRate2} onChange={setNewRate2} min={0.1} max={8.0} step={0.05} unit="%" color="#e8963e" />
          )}

          <SliderInput label="借り換え後の返済年数" value={newYears} onChange={setNewYears} min={1} max={50} step={1} unit="年" color="#e8963e" />

          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 13, fontWeight: 700, color: "#2c3e50", display: "block", marginBottom: 6 }}>返済方法</label>
            <div style={{ display: "flex", gap: 8 }}>
              {[{ k: "equal", l: "元利均等" }, { k: "principal", l: "元金均等" }].map(m => (
                <button key={m.k} onClick={() => setNewRepayMethod(m.k)} style={{
                  flex: 1, padding: "10px", borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: "pointer",
                  border: newRepayMethod === m.k ? "2px solid #e8963e" : "1px solid #ccd5e0",
                  background: newRepayMethod === m.k ? "#e8963e" : "#fff",
                  color: newRepayMethod === m.k ? "#fff" : "#5a6a7e",
                }}>{m.l}</button>
              ))}
            </div>
          </div>

          <OptionalInput label="ボーナス返済分" value={newBonusAmount} onChange={setNewBonusAmount} unit="万円" placeholder="0" />

          {/* ── Fees ── */}
          <div style={{ borderTop: "1px solid #eef1f5", paddingTop: 12, marginTop: 8 }}>
            <p style={{ fontSize: 12, fontWeight: 700, color: "#7a8a9e", margin: "0 0 8px" }}>諸費用（任意入力）</p>
            <OptionalInput label="融資手数料" value={financingFee} onChange={setFinancingFee} unit="円" placeholder="未入力で自動概算" />
            <OptionalInput label="保証料" value={guaranteeFee} onChange={setGuaranteeFee} unit="円" placeholder="未入力で自動概算" />
            {financingFee === "" && guaranteeFee === "" && (
              <p style={{ fontSize: 10, color: "#9aa5b4", margin: 0 }}>※ 未入力の場合、借入額×2.2%＋印紙税＋登記費用の概算で試算します</p>
            )}
          </div>
        </div>

        {/* ══════════════════════════════════════ */}
        {/* ── Results ── */}
        {/* ══════════════════════════════════════ */}
        <div style={{
          ...card, background: "linear-gradient(135deg, #0f2848 0%, #1a3a5c 100%)",
          padding: "24px 18px", position: "relative", overflow: "hidden",
        }}>
          <div style={{ position: "absolute", top: -20, right: -20, width: 120, height: 120, borderRadius: "50%", background: "rgba(232,150,62,0.1)" }} />

          <h2 style={{ fontSize: 16, fontWeight: 800, color: "#fff", margin: "0 0 16px", textAlign: "center" }}>
            シミュレーション結果
          </h2>

          {/* Monthly Savings */}
          <div style={{
            textAlign: "center", padding: "16px 14px", borderRadius: 14,
            background: "linear-gradient(135deg, rgba(232,150,62,0.15), rgba(232,150,62,0.08))",
            border: "1px solid rgba(232,150,62,0.3)", marginBottom: 16,
          }}>
            <p style={{ fontSize: 11, color: "rgba(255,255,255,0.7)", margin: "0 0 4px" }}>月々の返済額の差</p>
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "center", gap: 4 }}>
              {result.monthlySave > 0 ? (
                <>
                  <span style={{ fontSize: 14, color: "#e8963e", fontWeight: 700 }}>▼</span>
                  <span style={{ fontSize: 36, fontWeight: 900, color: "#e8963e", lineHeight: 1 }}>{fmt(result.monthlySave)}</span>
                  <span style={{ fontSize: 14, fontWeight: 700, color: "#e8963e" }}>円 削減</span>
                </>
              ) : (
                <>
                  <span style={{ fontSize: 14, color: "#ff6b6b", fontWeight: 700 }}>▲</span>
                  <span style={{ fontSize: 28, fontWeight: 900, color: "#ff6b6b", lineHeight: 1 }}>{fmt(Math.abs(result.monthlySave))}</span>
                  <span style={{ fontSize: 14, fontWeight: 700, color: "#ff6b6b" }}>円 増加</span>
                </>
              )}
            </div>
            {result.monthlySave > 0 && (
              <p style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", margin: "6px 0 0" }}>年間 約{fmtMan(result.monthlySave * 12)}万円のお得</p>
            )}
            {mode === "reform" && result.monthlySave < 0 && (
              <p style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", margin: "6px 0 0" }}>
                リフォーム費用{reformCost}万円込みでこの差額！現金負担なし
              </p>
            )}
          </div>

          {/* Comparison Grid */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 14 }}>
            <div style={{ background: "rgba(255,255,255,0.06)", borderRadius: 12, padding: "14px 10px", textAlign: "center" }}>
              <p style={{ fontSize: 10, color: "rgba(255,255,255,0.5)", margin: "0 0 3px" }}>現在の月々返済額</p>
              <p style={{ fontSize: 20, fontWeight: 800, color: "#fff", margin: 0 }}>{fmt(result.beforeMonthly)}<span style={{ fontSize: 11 }}>円</span></p>
              <p style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", margin: "3px 0 0" }}>{currentRate1}% / {remainYears}年</p>
            </div>
            <div style={{ background: "rgba(232,150,62,0.12)", borderRadius: 12, padding: "14px 10px", textAlign: "center", border: "1px solid rgba(232,150,62,0.3)" }}>
              <p style={{ fontSize: 10, color: "rgba(255,255,255,0.5)", margin: "0 0 3px" }}>借り換え後の月々</p>
              <p style={{ fontSize: 20, fontWeight: 800, color: "#e8963e", margin: 0 }}>{fmt(result.afterMonthly)}<span style={{ fontSize: 11 }}>円</span></p>
              <p style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", margin: "3px 0 0" }}>{newRate1}% / {newYears}年</p>
            </div>
          </div>

          {/* Total + Fees */}
          <div style={{ background: "rgba(255,255,255,0.05)", borderRadius: 12, padding: "14px", marginBottom: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={{ fontSize: 12, color: "rgba(255,255,255,0.6)" }}>総返済額（現在）</span>
              <span style={{ fontSize: 15, fontWeight: 700, color: "#fff" }}>{fmtMan(result.beforeTotal)}万円</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={{ fontSize: 12, color: "rgba(255,255,255,0.6)" }}>総返済額（借り換え後）</span>
              <span style={{ fontSize: 15, fontWeight: 700, color: "#e8963e" }}>{fmtMan(result.afterTotal)}万円</span>
            </div>
            {mode === "reform" && (
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontSize: 12, color: "rgba(255,255,255,0.5)" }}>うちリフォーム費用</span>
                <span style={{ fontSize: 13, color: "rgba(255,255,255,0.6)" }}>{reformCost}万円</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={{ fontSize: 12, color: "rgba(255,255,255,0.5)" }}>借り換え諸費用</span>
              <span style={{ fontSize: 13, color: "rgba(255,255,255,0.6)" }}>約{fmtMan(result.expenses)}万円</span>
            </div>
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: 10, display: "flex", justifyContent: "space-between" }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "rgba(255,255,255,0.8)" }}>総額差（諸費用込）</span>
              <span style={{ fontSize: 17, fontWeight: 900, color: result.totalSave > 0 ? "#4ade80" : "#ff6b6b" }}>
                {result.totalSave > 0 ? "▼" : "▲"} {fmtMan(Math.abs(result.totalSave))}万円
              </span>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <div style={{ background: "rgba(255,255,255,0.06)", borderRadius: 10, padding: "10px", textAlign: "center" }}>
              <p style={{ fontSize: 10, color: "rgba(255,255,255,0.5)", margin: "0 0 3px" }}>金利差</p>
              <p style={{ fontSize: 18, fontWeight: 800, color: result.rateDiff > 0 ? "#4ade80" : "#ff6b6b", margin: 0 }}>
                {result.rateDiff > 0 ? "-" : "+"}{Math.abs(result.rateDiff).toFixed(2)}%
              </p>
            </div>
            <div style={{ background: "rgba(255,255,255,0.06)", borderRadius: 10, padding: "10px", textAlign: "center" }}>
              <p style={{ fontSize: 10, color: "rgba(255,255,255,0.5)", margin: "0 0 3px" }}>借り換え後の借入額</p>
              <p style={{ fontSize: 16, fontWeight: 700, color: "rgba(255,255,255,0.8)", margin: 0 }}>{fmtMan(result.P_after)}万円</p>
            </div>
          </div>
        </div>

        {/* ── Charts ── */}
        <div style={card}>
          {sectionTitle("返済内訳（月々・初回）")}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {[
              { label: "現在", data: [{ name: "元本", value: Math.max(0, result.principalBefore) }, { name: "利息", value: Math.max(0, result.interestBefore) }], rate: currentRate1 },
              { label: "借り換え後", data: [{ name: "元本", value: Math.max(0, result.principalAfter) }, { name: "利息", value: Math.max(0, result.interestAfter) }], rate: newRate1 },
            ].map((item, idx) => (
              <div key={idx} style={{ textAlign: "center" }}>
                <p style={{ fontSize: 11, fontWeight: 700, color: "#5a6a7e", margin: "0 0 4px" }}>{item.label}（{item.rate}%）</p>
                <ResponsiveContainer width="100%" height={120}>
                  <PieChart>
                    <Pie data={item.data} dataKey="value" cx="50%" cy="50%" innerRadius={25} outerRadius={48} strokeWidth={0}>
                      {item.data.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                    </Pie>
                    <Tooltip formatter={v => `${fmt(v)}円`} />
                  </PieChart>
                </ResponsiveContainer>
                <div style={{ display: "flex", justifyContent: "center", gap: 10, marginTop: 2 }}>
                  <span style={{ fontSize: 10, color: "#0f2848" }}>● 元本</span>
                  <span style={{ fontSize: 10, color: "#e8963e" }}>● 利息</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={card}>
          {sectionTitle("総返済額の比較")}
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={barData} barCategoryGap="30%">
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#5a6a7e" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "#9aa5b4" }} axisLine={false} tickLine={false} tickFormatter={v => `${Math.round(v / 10000)}万`} width={45} />
              <Tooltip formatter={v => `${fmtMan(v)}万円`} />
              <Bar dataKey="total" name="総返済額" fill="#0f2848" radius={[6, 6, 0, 0]} />
              <Bar dataKey="interest" name="うち利息" fill="#e8963e" radius={[6, 6, 0, 0]} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* ── Bank Comparison ── */}
        <div style={card}>
          <button onClick={() => setShowBanks(!showBanks)} style={{
            width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center",
            background: "none", border: "none", cursor: "pointer", padding: 0,
          }}>
            {sectionTitle("金融機関 金利比較", "千葉エリア主要金融機関")}
            <span style={{ fontSize: 18, color: "#7a8a9e", transition: "transform 0.3s", transform: showBanks ? "rotate(180deg)" : "rotate(0deg)" }}>▼</span>
          </button>
          {showBanks && (
            <div style={{ overflowX: "auto", marginTop: 8 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead>
                  <tr style={{ background: "#0f2848" }}>
                    <th style={{ padding: "8px 10px", color: "#fff", fontWeight: 700, textAlign: "left", borderRadius: "8px 0 0 0" }}>金融機関</th>
                    <th style={{ padding: "8px 10px", color: "#fff", fontWeight: 700, textAlign: "center" }}>変動</th>
                    <th style={{ padding: "8px 10px", color: "#fff", fontWeight: 700, textAlign: "center" }}>10年固定</th>
                    <th style={{ padding: "8px 10px", color: "#fff", fontWeight: 700, textAlign: "center", borderRadius: "0 8px 0 0" }}>35年固定</th>
                  </tr>
                </thead>
                <tbody>
                  {banks.map((b, i) => (
                    <tr key={i} style={{ background: i % 2 === 0 ? "#f8fafb" : "#fff" }}>
                      <td style={{ padding: "8px 10px", fontWeight: 600, color: "#2c3e50", borderBottom: "1px solid #eef1f5" }}>{b.name}</td>
                      <td style={{ padding: "8px 10px", textAlign: "center", fontWeight: 700, color: "#0f2848", borderBottom: "1px solid #eef1f5" }}>{b.variable.toFixed(3)}%</td>
                      <td style={{ padding: "8px 10px", textAlign: "center", fontWeight: 700, color: "#5a6a7e", borderBottom: "1px solid #eef1f5" }}>{b.fixed10.toFixed(2)}%</td>
                      <td style={{ padding: "8px 10px", textAlign: "center", fontWeight: 700, color: "#5a6a7e", borderBottom: "1px solid #eef1f5" }}>{b.fixed35.toFixed(2)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p style={{ fontSize: 10, color: "#9aa5b4", margin: "6px 0 0" }}>※ 金利は参考値です。最新の金利は各金融機関にお問い合わせください。</p>
            </div>
          )}
        </div>

        {/* ── CTA Section ── */}
        <div style={{
          ...card, background: "linear-gradient(135deg, #fff8f0, #fff5eb)",
          border: "1px solid #f0d4b0", textAlign: "center", padding: "24px 18px",
        }}>
          <p style={{ fontSize: 18, fontWeight: 900, color: "#0f2848", margin: "0 0 6px" }}>
            借り換えの無料相談はこちら
          </p>
          <p style={{ fontSize: 12, color: "#7a8a9e", margin: "0 0 16px", lineHeight: 1.6 }}>
            金融機関の比較・最適プランのご提案を<br />専門スタッフが無料でサポートします
          </p>
          <a href="https://www.karikae-madoguchi.com/" target="_blank" rel="noopener noreferrer"
            style={{
              display: "block", padding: "14px 20px", borderRadius: 12, textDecoration: "none",
              background: "linear-gradient(135deg, #e8963e, #d4782a)", color: "#fff",
              fontSize: 15, fontWeight: 800, marginBottom: 10,
              boxShadow: "0 4px 16px rgba(232,150,62,0.35)",
            }}>
            カリサポ 公式サイトで相談する
          </a>
          <a href="https://www.instagram.com/karisapokuramoto/" target="_blank" rel="noopener noreferrer"
            style={{
              display: "block", padding: "12px 20px", borderRadius: 12, textDecoration: "none",
              background: "#fff", color: "#0f2848", border: "2px solid #0f2848",
              fontSize: 13, fontWeight: 700, marginBottom: 10,
            }}>Instagram をフォローする</a>
          <a href="https://line.me/R/ti/p/@440txxip?ts=02150008&oat_content=url" target="_blank" rel="noopener noreferrer"
            style={{
              display: "inline-flex", alignItems: "center", gap: 6, padding: "10px 20px",
              borderRadius: 10, background: "#06C755", textDecoration: "none",
              boxShadow: "0 4px 16px rgba(6,199,85,0.35)",
            }}>
            <span style={{ fontSize: 18 }}>💬</span>
            <span style={{ fontSize: 14, fontWeight: 800, color: "#fff" }}>LINE で無料診断する</span>
          </a>
        </div>

        {/* ── Disclaimer ── */}
        <div style={{ padding: "14px 18px", borderRadius: 12, background: "rgba(255,255,255,0.6)" }}>
          <p style={{ fontSize: 10, fontWeight: 700, color: "#7a8a9e", margin: "0 0 4px" }}>ご注意事項</p>
          <ul style={{ fontSize: 10, color: "#9aa5b4", margin: 0, padding: "0 0 0 14px", lineHeight: 1.8 }}>
            <li>本シミュレーションの結果は概算です。実際の借り換え条件・諸費用は金融機関により異なります。</li>
            <li>表示される金利は参考値です。最新の金利は各金融機関にお問い合わせください。</li>
            <li>借り換えには審査があり、ご希望に添えない場合があります。</li>
            <li>元金均等返済の月々返済額は初回の金額を表示しています。毎月減少します。</li>
            <li>第二金利を設定した場合、当初金利期間終了後に第二金利で再計算されます。</li>
          </ul>
        </div>

        <div style={{ textAlign: "center", padding: "20px 0 0" }}>
          <p style={{ fontSize: 10, color: "#9aa5b4", margin: 0 }}>Powered by カリサポ ー 住宅ローン借り換えサービス</p>
        </div>
      </div>

      <style>{`
        input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 20px; height: 20px; border-radius: 50%; background: #fff; border: 3px solid #0f2848; box-shadow: 0 2px 6px rgba(0,0,0,0.15); cursor: pointer; }
        input[type="range"]::-moz-range-thumb { width: 20px; height: 20px; border-radius: 50%; background: #fff; border: 3px solid #0f2848; box-shadow: 0 2px 6px rgba(0,0,0,0.15); cursor: pointer; }
        input[type="number"]::-webkit-inner-spin-button, input[type="number"]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        input[type="number"] { -moz-appearance: textfield; }
        * { box-sizing: border-box; }
      `}</style>
    </div>
  );
}
