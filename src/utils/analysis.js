// সার্ভিস চার্জ জমা ও খাতওয়ারি খরচ বিশ্লেষণ
//
// উৎস: মাসিক আয়-ব্যয় খতিয়ান (ledgerSummary) — অর্থাৎ ছাপা "সার্ভিস হিসাবায়ন
// সারসংক্ষেপ"-এ যা যায়, হুবহু সেটিই। খতিয়ানের সারিতে আলাদা "খাত" ঘর নেই, তাই
// প্রতিটি সারি/উপ-লাইনের লেখা দেখে খাত ঠিক করা হয় (নিচের নিয়ম)। যে লেখা কোনো
// নিয়মে পড়ে না, সেটি "বিবিধ"-এ যায় — বিবিধই তো "আর যা আছে সব"।
import * as U from './format';
import {
  ledgerSummary, chargeUpTo, shopChargeUpTo, summary, dueMonthsEquivalent, shopStatus,
  shopsSorted, shopLabel, shopDepositByTenancy, shopCurrentTenancy
} from './calc';

/** খরচের খাত — রিপোর্টের কলামের ক্রমেই */
export const EXPENSE_CATS = [
  { id: 'electricity', label: 'কমন বিদ্যুৎ (ELECTRICITY) বিল', short: 'বিদ্যুৎ বিল', color: '#f59e0b' },
  { id: 'wasa', label: 'পানির (WASA) বিল', short: 'পানির বিল', color: '#0ea5e9' },
  { id: 'salary', label: 'কেয়ারটেকার / গার্ডের বেতন', short: 'বেতন', color: '#8b5cf6' },
  { id: 'misc', label: 'বিবিধ খরচ (ভবন রক্ষণাবেক্ষণ ও অন্যান্য)', short: 'বিবিধ', color: '#64748b' },
  { id: 'meeting', label: 'সাধারণ সভা ও অন্যান্য সভায় খরচ', short: 'সভা', color: '#10b981' }
];
const CAT_IDS = EXPENSE_CATS.map((c) => c.id);

/** বিশ্লেষণ যে মাস থেকে শুরু করা যায় — তার আগের হিসাব একত্রিত (আগস্ট-২৩ হতে
 *  জানুয়ারী-২৫), খাতওয়ারি ভাঙা নেই */
export const ANALYSIS_FIRST_MONTH = '2025-02';

/* --------------------------------------------------------------------------
   খাত চেনার নিয়ম — ক্রম গুরুত্বপূর্ণ (উপরেরটি আগে মেলে)
   -------------------------------------------------------------------------- */

// খরচের দিকের একটি লেখা কোন খাতে — না মিললে null
function expenseKindOf(text) {
  const t = text || '';
  // আগের মাসের ঘাটতি এ মাসে টেনে আনা — নতুন খরচ নয়, তাই বিশ্লেষণে বাদ
  if (/ঘাটতি পূরণ/.test(t)) return 'carry';
  // কারো ব্যক্তিগত তহবিল থেকে নেওয়া টাকা ফেরত — খরচ নয়, দেনা শোধ
  if (/ব্যক্তিগত খাতে ফেরত|নিজ তহবিল.*ফেরত|সমন্বয়করণ বাবদ ফেরত/.test(t)) return 'repay';
  if (/বিদ্যুৎ[^,;]*বিল|ELECTRICITY/i.test(t)) return 'electricity';
  if (/পানির[^,;]*বিল|WASA/i.test(t)) return 'wasa';
  if (/বেতন|বোনাস/.test(t)) return 'salary';
  // সভার জন্য কেনা চেয়ার সভার আপ্যায়ন খরচ নয় — স্থায়ী মালামাল, তাই বিবিধে
  if (/সভা(?!পতি)|মিটিং|meeting/i.test(t) && !/চেয়ার/.test(t)) return 'meeting';
  return null;
}

/** খরচের একটি অংশ (সারি বা তার উপ-লাইন) কোন খাতে */
export function classifyExpense(entry, line) {
  if (entry.source === 'carryover') return 'carry';
  // দোকানের জামানত ফেরতের স্বয়ংক্রিয় সারি
  if (entry.source === 'shop-rent') return 'deposit-refund';
  // আগে উপ-লাইনের নিজের লেখা, তারপর সারির শিরোনাম ("কেয়ারটেকারকে বেতন" সারির
  // লাইনে শুধু "JUNE-26 = ১২,০০০/-" থাকে — খাত শিরোনাম থেকেই আসে)
  return (line && expenseKindOf(line.text)) || expenseKindOf(entry.title) || 'misc';
}

/** আয়ের একটি অংশ কোন খাতে */
export function classifyIncome(entry, line) {
  if (entry.source === 'carryover') return 'carry';
  if (entry.source === 'collector') return 'sc';
  const title = entry.title || '';
  if (entry.source === 'shop-rent') {
    if (/:advance$/.test(entry.refId || '') || /অ্যাডভান্স|জামানত/.test(title)) return 'deposit';
    const t = line ? line.text || '' : title;
    // "(এছাড়া বিদ্যুৎ বিল অ্যাডভান্স থেকে সমন্বয় …)" স্মারকটুকু বাদ দিয়ে দেখা
    return /বিদ্যুৎ|কারেন্ট/.test(t.replace(/\(এছাড়া[^)]*\)/g, '')) ? 'shopElec' : 'shopRent';
  }
  if (/পূর্বের (নগদ |হিসাবের )?ক্যাশ|পূর্বের আদায়/.test(title)) return 'carry';
  if (/ব্যক্তিগত খাত হতে|ব্যক্তিগতভাবে প্রদান/.test(title)) return 'loan';
  // কমন ফান্ড থেকে আনা টাকা — খতিয়ানে লেখা নানা রকম: "কমন ফান্ড হতে গ্রহণ",
  // "কমন ফান্ড হতে … ভর্তুকি প্রদান" (গ্রহণ শব্দ নেই), "কম ফান্ড হতে" (বানান), "ফাণ্ড"
  if (/কমন? ফা[নণ]্ড (হতে|থেকে)/.test(title)) return 'fund';
  // কাগজ থেকে তোলা মাসে আদায়কারীদের সারি হাতে লেখা (source 'manual')
  if (/কর্তৃক আদায়/.test(title) && /সার্ভিস চার্জ/.test(title)) return 'sc';
  return 'other';
}

/** একটি সারিকে টাকার অংশে ভাঙা — উপ-লাইন থাকলে প্রতিটি লাইন, নইলে সারি নিজে।
 *  due:true (কাগজে "বকেয়া" লেখা, টাকা দেওয়া হয়নি) লাইন যোগফলে নেই, আলাদা ফেরত। */
function piecesOf(entry) {
  const lines = entry.lines || [];
  if (!lines.length) {
    const amount = Number(entry.amount) || 0;
    return { paid: amount ? [{ line: null, amount }] : [], due: [] };
  }
  return {
    paid: lines.filter((l) => !l.due && Number(l.amount)).map((l) => ({ line: l, amount: Number(l.amount) || 0 })),
    due: lines.filter((l) => l.due)
  };
}

const ZERO_INCOME = () => ({ sc: 0, shopRent: 0, shopElec: 0, other: 0, loan: 0, fund: 0, deposit: 0, carry: 0 });
const ZERO_EXPENSE = () => ({ electricity: 0, wasa: 0, salary: 0, misc: 0, meeting: 0, repay: 0, 'deposit-refund': 0, carry: 0 });

/**
 * ফ্ল্যাট মালিকগণের বকেয়া সার্ভিস চার্জ — toMonth পর্যন্ত (ঐ মাসের ধার্য ও শুরুর
 * বকেয়াসহ)। উৎস ফ্ল্যাটভিত্তিক আদায়ের খাতা (payments), খতিয়ান নয় — তাই অঙ্কটি
 * "বকেয়া তালিকা" ও মাসিক সারসংক্ষেপের সাথে হুবহু মেলে। জমা-খরচের বিশ্লেষণের
 * অংশ নয়; রিপোর্টে আলাদা ছকে দেখায়।
 *
 * rows: বকেয়া আছে এমন ফ্ল্যাট, বেশি বকেয়া আগে (সমান হলে ফ্ল্যাটের ক্রমে)।
 * before: সময়কাল শুরুর আগের মাস পর্যন্ত বকেয়া — এই সময়ে কত বাড়ল/কমল বোঝাতে।
 */
export function flatDues(data, fromMonth, toMonth) {
  const settings = data.settings || {};
  const beforeMonth = U.addMonths(fromMonth, -1);
  const { rows, totals } = summary(data, toMonth);
  const list = rows
    .filter((r) => r.due > 0)
    .map((r) => ({
      flatId: r.flat.id,
      flatNo: r.flat.flatNo,
      ownerName: r.flat.ownerName,
      due: r.due,
      months: dueMonthsEquivalent(settings, r.flat, toMonth, r.due)
    }))
    .sort((x, y) => y.due - x.due);
  return {
    asOf: toMonth,
    total: totals.totalDue,
    count: list.length,
    flatCount: totals.flatCount,
    advance: totals.totalAdvance,
    // বকেয়া কোন মাস থেকে গোনা — সার্ভিস চার্জ ধার্য শুরুর মাস (সেটিংসের startMonth)
    fromMonth: settings.startMonth || '2024-08',
    beforeMonth,
    before: summary(data, beforeMonth).totals.totalDue,
    // এই বিশ্লেষণের সময়কালে বকেয়া কত বাড়ল — শেষ মাসের বকেয়া − শুরুর আগের মাসের বকেয়া
    // (ধার্যের মাস ধরে; ফ্ল্যাট payments থেকে, দোকান shop_rents থেকে)
    periodFlats: totals.totalDue - summary(data, beforeMonth).totals.totalDue,
    periodShops: (data.shops || []).reduce(
      (t, sh) => t + shopStatus(data, sh, toMonth).due - shopStatus(data, sh, beforeMonth).due, 0),
    rows: list
  };
}

/**
 * দোকানের জামানত (অ্যাডভান্স) — দোকান ও ভাড়াটিয়াওয়ারি, শুরু থেকে toMonth পর্যন্ত।
 *
 * জামানত আয় নয়, ফেরতযোগ্য আমানত। তবে তা মাসে মাসে ভাড়া ও বিদ্যুৎ বিলে সমন্বয়
 * হয় (সমিতির ব্যাখ্যা, ২ ডিসে ২৬) — সমন্বয়ের অংশটুকু তখন সমিতির আয়, আর ফেরত দিতে
 * হয় না। সমন্বয়ে নগদ আসে না (নগদ এসেছিল জামানত নেওয়ার সময়), তাই নগদ খতিয়ান-
 * ভিত্তিক জমা-খরচে এটি নেই; রিপোর্টে আলাদা সংযুক্তিতে দেখায়।
 *
 * rows        — ভাড়াটিয়াওয়ারি: গ্রহণ, ভাড়ায়/বিলে সমন্বয়, ফেরত, অবশিষ্ট; দোকানের বর্তমান
 *               ভাড়াটিয়ার সারিতে ভাড়া বকেয়াও (জামানত বকেয়া ঢাকে কিনা দেখতে)। জামানত
 *               না থাকলেও দোকানটি থাকে — বকেয়া আছে অথচ জামানত নেই, সেটিই দেখার।
 * ledgers     — যে ভাড়াটিয়ার জামানত থেকে কিছু কাটা/ফেরত হয়েছে তাঁর খাতা: প্রতিটি
 *               লেনদেন ও তার পরে জামানত কত রইল।
 * period      — এই বিশ্লেষণের সময়কালে (খতিয়ানের মাস ধরে) গ্রহণ, সমন্বয়, ফেরত।
 */
export function shopDeposits(data, fromMonth, toMonth) {
  const fromIdx = U.monthIndex(fromMonth);
  const toIdx = U.monthIndex(toMonth);
  const inPeriod = (m) => U.monthIndex(m) >= fromIdx && U.monthIndex(m) <= toIdx;
  const rows = [];
  const ledgers = [];
  const period = { received: 0, adjustedRent: 0, adjustedElec: 0, refunded: 0 };

  shopsSorted(data, true).forEach((shop) => {
    const status = shopStatus(data, shop, toMonth);
    const current = shopCurrentTenancy(shop, toMonth);
    const list = shopDepositByTenancy(data, shop, toMonth);
    const shown = list.filter(
      (d) => d.received || d.adjusted || d.refunded || (current && d.tenancy.id === current.id)
    );
    // ভাড়াটিয়ার ইতিহাস না থাকলেও দোকানটি এক সারিতে থাকে
    if (!shown.length) shown.push({ tenancy: { id: '', tenantName: shop.tenantName || '' }, received: 0, adjustedRent: 0, adjustedElec: 0, refunded: 0, balance: 0, history: [] });

    shown.forEach((d, i) => {
      const isCurrent = current ? d.tenancy.id === current.id : i === shown.length - 1;
      const label = shopLabel(shop);
      const tenant = d.tenancy.tenantName || '';
      rows.push({
        key: `${shop.id}-${d.tenancy.id || i}`,
        shop: label,
        tenant,
        isCurrent,
        receivedMonths: d.history.filter((h) => h.kind === 'advance').map((h) => h.rentMonth),
        received: d.received,
        adjustedRent: d.adjustedRent,
        adjustedElec: d.adjustedElec,
        refunded: d.refunded,
        balance: d.balance,
        // ভাড়া বকেয়া দোকানের — বর্তমান ভাড়াটিয়ার সারিতেই বসে
        due: isCurrent ? status.due : null,
        monthRate: isCurrent ? status.monthRate : 0
      });

      d.history.forEach((h) => {
        if (!inPeriod(h.paidMonth)) return;
        if (h.kind === 'advance') period.received += h.amount;
        else if (h.kind === 'advance-adjust') period.adjustedRent += h.amount;
        else if (h.kind === 'advance-adjust-elec') period.adjustedElec += h.amount;
        else if (h.kind === 'advance-refund') period.refunded += h.amount;
      });

      if (d.adjusted || d.refunded) {
        let left = 0;
        ledgers.push({
          key: `${shop.id}-${d.tenancy.id || i}`,
          shop: label,
          tenant,
          lines: d.history.map((h) => {
            left += h.kind === 'advance' ? h.amount : -h.amount;
            return { month: h.rentMonth, paidMonth: h.paidMonth, kind: h.kind, amount: h.amount, left };
          })
        });
      }
    });
  });

  const sum = (k) => rows.reduce((t, r) => t + (Number(r[k]) || 0), 0);
  const totals = {
    received: sum('received'),
    adjustedRent: sum('adjustedRent'),
    adjustedElec: sum('adjustedElec'),
    refunded: sum('refunded'),
    balance: sum('balance'),
    due: sum('due')
  };
  totals.adjusted = totals.adjustedRent + totals.adjustedElec;
  period.adjusted = period.adjustedRent + period.adjustedElec;
  return { asOf: toMonth, rows, ledgers, totals, period };
}

/**
 * fromMonth হতে toMonth পর্যন্ত মাসওয়ারি ও মোট বিশ্লেষণ।
 *
 * জমা (collection) = ফ্ল্যাট মালিকদের সার্ভিস চার্জ + দোকান ভাড়া + দোকান থেকে
 * বিদ্যুৎ বিল আদায়। পরিচালন খরচ = পাঁচ খাতের যোগফল। আগের ক্যাশ টেনে আনা,
 * ব্যক্তিগত তহবিলের ধার ও ফেরত, কমন ফান্ড থেকে গ্রহণ আর দোকানের জামানত
 * আয়ও নয় খরচও নয় — এগুলো আলাদা ঘরে থাকে, খাতওয়ারি হিসাবে ঢোকে না।
 */
export function expenseAnalysis(data, fromMonth, toMonth) {
  const fromIdx = U.monthIndex(fromMonth);
  const toIdx = U.monthIndex(toMonth);
  const months = [];
  const items = [];   // খরচের প্রতিটি অংশ — খাতওয়ারি বিস্তারিত তালিকার জন্য
  const others = [];  // আয়ও নয় খরচও নয় এমন লেনদেন + অন্যান্য আয় — আলাদা তালিকা

  for (let i = fromIdx; i <= toIdx; i += 1) {
    const month = U.indexToMonth(i);
    const s = ledgerSummary(data, month);
    const income = ZERO_INCOME();
    const expense = ZERO_EXPENSE();

    s.income.forEach((e) => {
      const { paid } = piecesOf(e);
      // উপ-লাইনের যোগফল আর সারির অঙ্ক না মিললে (হওয়ার কথা নয়) সারির অঙ্কই ঠিক
      paid.forEach((p) => {
        const kind = classifyIncome(e, p.line);
        income[kind] += p.amount;
        if (['other', 'loan', 'fund', 'deposit'].includes(kind)) {
          others.push({ month, side: 'income', kind, amount: p.amount, text: p.line ? p.line.text || e.title : e.title });
        }
      });
    });

    s.expense.forEach((e) => {
      const { paid } = piecesOf(e);
      paid.forEach((p) => {
        const kind = classifyExpense(e, p.line);
        expense[kind] += p.amount;
        const text = p.line ? p.line.text || e.title : e.title;
        if (CAT_IDS.includes(kind)) {
          items.push({ month, kind, amount: p.amount, text, title: p.line ? e.title : '' });
        } else if (kind !== 'carry') {
          others.push({ month, side: 'expense', kind, amount: p.amount, text });
        }
      });
    });

    const collection = income.sc + income.shopRent + income.shopElec;
    const opExpense = CAT_IDS.reduce((t, c) => t + expense[c], 0);
    months.push({
      month,
      income,
      expense,
      collection,
      opExpense,
      // ঐ মাসের জমা দিয়ে ঐ মাসের খরচ মিটল কিনা (ঋণাত্মক = ঘাটতি)
      net: collection - opExpense,
      // খতিয়ানে মাসটির কোনো সারিই নেই — হিসাব এখনো তোলা হয়নি
      empty: s.income.length + s.expense.length === 0,
      // মাস শেষে খতিয়ানের ক্যাশ (জামানতসহ, খতিয়ান যেমন দেখায়)
      ledgerBalance: s.balance
    });
  }

  const sumIncome = ZERO_INCOME();
  const sumExpense = ZERO_EXPENSE();
  months.forEach((m) => {
    Object.keys(sumIncome).forEach((k) => { sumIncome[k] += m.income[k]; });
    Object.keys(sumExpense).forEach((k) => { sumExpense[k] += m.expense[k]; });
  });
  const collection = sumIncome.sc + sumIncome.shopRent + sumIncome.shopElec;
  const opExpense = CAT_IDS.reduce((t, c) => t + sumExpense[c], 0);
  const first = months[0];
  // শুরুর ক্যাশ = প্রথম মাসে আগের হিসাব থেকে টেনে আনা (উদ্বৃত্ত − ঘাটতি)
  const openingCash = first ? first.income.carry - first.expense.carry : 0;

  // এই সময়কালে ধার্য — ফ্ল্যাটের সার্ভিস চার্জ ও দোকানের ভাড়া (চার্জের মাস ধরে)
  const prevMonth = U.addMonths(fromMonth, -1);
  const settings = data.settings || {};
  const demandFlats = (data.flats || []).reduce(
    (t, f) => t + chargeUpTo(f, settings, toMonth) - chargeUpTo(f, settings, prevMonth), 0);
  const demandShops = (data.shops || []).reduce(
    (t, sh) => t + shopChargeUpTo(sh, settings, toMonth) - shopChargeUpTo(sh, settings, prevMonth), 0);
  const demand = { flats: demandFlats, shops: demandShops, total: demandFlats + demandShops };

  const cats = EXPENSE_CATS.map((c) => {
    const perMonth = months.map((m) => ({ month: m.month, amount: m.expense[c.id] }));
    const paidMonths = perMonth.filter((x) => x.amount > 0);
    const total = sumExpense[c.id];
    const max = paidMonths.reduce((a, b) => (b.amount > (a ? a.amount : -1) ? b : a), null);
    const min = paidMonths.reduce((a, b) => (b.amount < (a ? a.amount : Infinity) ? b : a), null);
    return {
      ...c,
      total,
      shareOfExpense: opExpense ? (total / opExpense) * 100 : 0,
      shareOfCollection: collection ? (total / collection) * 100 : 0,
      avg: months.length ? total / months.length : 0,
      paidCount: paidMonths.length,
      // এন্ট্রি নেই এমন মাস — নিয়মিত খাতে (বিদ্যুৎ/পানি/বেতন) এটি অসম্পূর্ণ হিসাবের ইঙ্গিত
      missing: perMonth.filter((x) => x.amount <= 0).map((x) => x.month),
      max,
      min,
      items: items.filter((x) => x.kind === c.id)
    };
  });

  return {
    fromMonth,
    toMonth,
    months,
    count: months.length,
    income: sumIncome,
    expense: sumExpense,
    collection,
    opExpense,
    // জমা − পরিচালন খরচ (ঋণাত্মক = ঘাটতি)
    net: collection - opExpense,
    demand,
    openingCash,
    // সময়কাল শেষে হাতে থাকা ক্যাশ — জামানত বাদে (জামানত ভাড়াটিয়ার আমানত,
    // সার্ভিস চার্জের ক্যাশে টেনে আনা হয় না)
    closingCash:
      openingCash + collection + sumIncome.other + sumIncome.loan + sumIncome.fund - opExpense - sumExpense.repay,
    // বাইরের যোগান: ব্যক্তিগত তহবিলের ধার (ফেরত বাদে) + কমন ফান্ড
    outsideSupport: sumIncome.loan - sumExpense.repay + sumIncome.fund,
    depositNet: sumIncome.deposit - sumExpense['deposit-refund'],
    cats,
    others,
    // ফ্ল্যাট মালিকগণের বকেয়া — আলাদা হিসাব (উপরের জমা-খরচে ধরা নয়)
    dues: flatDues(data, fromMonth, toMonth),
    // দোকানের জামানত — আলাদা হিসাব ও বিশ্লেষণ (সংযুক্তি)
    deposits: shopDeposits(data, fromMonth, toMonth)
  };
}
