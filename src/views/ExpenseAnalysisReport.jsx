import React from 'react';
import * as U from '../utils/format';
import { Watermark } from '../components/Watermark';
import { LOGO_BASE64 } from '../assets/logoData';

// রিপোর্ট: সার্ভিস চার্জ জমা ও খাতওয়ারি খরচ বিশ্লেষণ
// হিসাব utils/analysis.js (expenseAnalysis) থেকে আসে — এখানে কেবল সাজানো।
//   ১ম পাতা: সারসংক্ষেপ — জমা, খাতওয়ারি খরচ, ক্যাশের হিসাব, ফ্ল্যাট মালিকগণের বকেয়া
//   ২য় পাতা: মাসওয়ারি ছক, পর্যবেক্ষণ, স্বাক্ষর, QR
//   সংযুক্তি: খাতওয়ারি প্রতিটি খরচের তালিকা (ইচ্ছাধীন)

const money = (n) => U.bnNumber(Math.round(Number(n) || 0));
const pct = (n) => `${U.bnDigits((Number(n) || 0).toFixed(1))}%`;
const share = (part, whole) => (whole ? (part / whole) * 100 : 0);
const mShort = (m) => U.monthLabelShort(m);
const BLANK = <span style={{ color: '#94a3b8' }}>—</span>;
// ঋণাত্মক অঙ্ক বন্ধনীতে লাল — হিসাবের প্রচলিত রীতি (ঘাটতি, ক্যাশ কমা)
const signed = (v) => (v < 0 ? <span className="due-amount">({money(-v)})</span> : money(v));
// ক্যাশ বৃদ্ধি / (হ্রাস) — বৃদ্ধি সবুজ, হ্রাস লাল বন্ধনীতে
const signedCash = (v) => (v < 0 ? <span className="due-amount">({money(-v)})</span> : v > 0 ? <span className="cash-up">{money(v)}</span> : money(v));
// বকেয়ার বৃদ্ধি — বাড়লে লাল, কমলে সবুজ বন্ধনীতে
const signedDue = (v) => (v > 0
  ? <span className="due-amount">{money(v)}</span>
  : v < 0 ? <span style={{ color: '#15803d' }}>({money(-v)}) কমেছে</span> : money(0));
// নিয়মিত খাতে (বিদ্যুৎ/পানি/বেতন) কোনো মাসে এন্ট্রি না থাকলে লাল '-' — চোখে পড়ার জন্য
const MISSING = <span className="dash">-</span>;
const REGULAR = ['electricity', 'wasa', 'salary'];
// বকেয়ার ছক পাশাপাশি কয় ভাগে ছাপে
const DUES_GROUPS = [0, 1, 2];

/** হিসাব থেকে নিজে বানানো পর্যবেক্ষণ — অঙ্ক বদলালে লেখাও বদলায় */
function observations(a) {
  const out = [];
  const n = a.count;
  const cat = (id) => a.cats.find((c) => c.id === id);
  const gap = -a.net;

  if (a.collection > 0) {
    out.push(
      gap > 0
        ? <>জমার চেয়ে খরচ <b>{money(gap)}</b> টাকা বেশি — জমার প্রতি ১০০ টাকার বিপরীতে খরচ <b>{U.bnDigits(share(a.opExpense, a.collection).toFixed(1))}</b> টাকা। মাসে গড়ে জমা {money(a.collection / n)}, খরচ {money(a.opExpense / n)}; গড় মাসিক ঘাটতি <b>{money(gap / n)}</b>।</>
        : <>খরচ মিটিয়ে জমা থেকে <b>{money(-gap)}</b> টাকা উদ্বৃত্ত — জমার প্রতি ১০০ টাকার বিপরীতে খরচ <b>{U.bnDigits(share(a.opExpense, a.collection).toFixed(1))}</b> টাকা। মাসে গড়ে জমা {money(a.collection / n)}, খরচ {money(a.opExpense / n)}।</>
    );
  }

  const ranked = a.cats.slice().sort((x, y) => y.total - x.total).filter((c) => c.total > 0);
  if (ranked.length >= 2) {
    out.push(
      <>সবচেয়ে বড় খাত <b>{ranked[0].label}</b> — মোট খরচের {pct(ranked[0].shareOfExpense)}; এরপর {ranked[1].label} ({pct(ranked[1].shareOfExpense)})।</>
    );
  }

  const fixed = REGULAR.reduce((t, id) => t + cat(id).total, 0);
  const rest = cat('misc').total + cat('meeting').total;
  if (fixed > 0 && a.collection > 0) {
    const fs = share(fixed, a.collection);
    out.push(
      <>বিদ্যুৎ, পানি ও বেতন — এই তিন নিয়মিত খাতেই গেছে <b>{money(fixed)}</b> টাকা, যা মোট জমার <b>{pct(fs)}</b>।{' '}
        {fs >= 100
          ? <>অর্থাৎ জমার পুরোটাই এই তিন খাতে শেষ; বিবিধ ও সভার খরচ ({money(rest)}) পুরোটাই ঘাটতি থেকে এসেছে।</>
          : fs >= 90
            ? <>বিবিধ ও সভার খরচের ({money(rest)}) জন্য জমার মাত্র {pct(100 - fs)} বাকি থাকে।</>
            : <>জমার বাকি {pct(100 - fs)} থেকে বিবিধ ও সভার খরচ ({money(rest)}) চলেছে।</>}
      </>
    );
  }

  const live = a.months.filter((m) => !m.empty);
  const neg = live.filter((m) => m.net < 0);
  if (live.length) {
    const worst = live.reduce((x, y) => (y.net < x.net ? y : x));
    const best = live.reduce((x, y) => (y.net > x.net ? y : x));
    out.push(
      <>{U.bnDigits(live.length)} মাসের মধ্যে <b>{U.bnDigits(neg.length)} মাসে</b> ঐ মাসের জমা দিয়ে ঐ মাসের খরচ মেটেনি।
        {worst.net < 0 && <> সবচেয়ে বড় ঘাটতি {mShort(worst.month)} ({money(-worst.net)})।</>}
        {best.net > 0 && <> সবচেয়ে বড় উদ্বৃত্ত {mShort(best.month)} ({money(best.net)})।</>}
      </>
    );
  }

  if (a.demand.total > 0) {
    const got = a.income.sc + a.income.shopRent;
    const left = a.demand.total - a.opExpense;
    out.push(
      <>এই সময়ে ধার্য ছিল <b>{money(a.demand.total)}</b> টাকা (ফ্ল্যাট {money(a.demand.flats)} + দোকান ভাড়া {money(a.demand.shops)}); জমা পড়েছে তার <b>{pct(share(got, a.demand.total))}</b>। ধার্যের পুরোটা আদায় হলে খরচ মিটিয়ে{' '}
        {left >= 0 ? <>{money(left)} টাকা উদ্বৃত্ত থাকত।</> : <>আরও {money(-left)} টাকা ঘাটতি থাকত।</>}
      </>
    );
  }

  if (a.outsideSupport > 0) {
    const loanNet = a.income.loan - a.expense.repay;
    out.push(
      <>ঘাটতি মিটেছে
        {loanNet > 0 && <> সদস্যদের ব্যক্তিগত তহবিল থেকে নেওয়া <b>{money(loanNet)}</b> টাকায় (ফেরত বাদে)</>}
        {loanNet > 0 && a.income.fund > 0 && ' ও'}
        {a.income.fund > 0 && <> ভবনের কমন ফান্ড থেকে নেওয়া <b>{money(a.income.fund)}</b> টাকায়</>}।
        {loanNet > 0 && <> খতিয়ানের ভাষ্য অনুযায়ী ব্যক্তিগত তহবিলের টাকা পরবর্তীতে সমন্বয়যোগ্য।</>}
      </>
    );
  }

  const gaps = REGULAR.map((id) => cat(id)).filter((c) => c.missing.length);
  if (gaps.length) {
    out.push(
      <>যেসব মাসে খতিয়ানে এন্ট্রি নেই —{' '}
        {gaps.map((c, i) => (
          <span key={c.id}>{i > 0 ? '; ' : ''}<b>{c.short}:</b> {c.missing.map(mShort).join(', ')}</span>
        ))}
        । এসব মাসের বিল পরের মাসে একসাথে দেওয়া হয়ে থাকতে পারে, অথবা এখনো বাকি বা খতিয়ানে তোলা হয়নি — তখন উপরের অঙ্ক বদলাবে।
      </>
    );
  }
  return out;
}

export function ExpenseAnalysisPages({ a, headBlock, signsBlock, footerLinkBlock, showDetail = true }) {
  const n = a.count;
  const range = `${mShort(a.fromMonth)} হতে ${mShort(a.toMonth)}`;
  const gap = -a.net;
  const obs = observations(a);
  const loanNet = a.income.loan - a.expense.repay;
  // দোকান থেকে জমা = ভাড়া + দোকান থেকে আদায় করা বিদ্যুৎ বিল (জামানত নয়)
  const shopIncome = a.income.shopRent + a.income.shopElec;
  // বকেয়ার ছক পাশাপাশি তিন ভাগে — প্রতি ভাগে এক-তৃতীয়াংশ ফ্ল্যাট, উপর থেকে নিচে
  const dues = a.dues;
  const duesPer = Math.ceil(dues.rows.length / DUES_GROUPS.length);
  const cashDrop = a.openingCash - a.closingCash;
  const detailCount = a.cats.reduce((t, c) => t + c.items.length, 0);
  // ঘাটতি পূরণের উৎস — কমন ফান্ড থেকে গ্রহণ, ব্যক্তিগত তহবিল ও তার ফেরত (সংযুক্তি-১)
  const fundRows = a.others.filter((o) => o.kind === 'fund');
  const loanRows = a.others.filter((o) => o.kind === 'loan' || o.kind === 'repay');
  const hasSupport = fundRows.length > 0 || loanRows.length > 0;

  // মাসওয়ারি ঘাটতি পূরণ — প্রতি মাসে জমা−খরচ, বাইরের যোগান, আর হাতের ক্যাশ
  // কোথায় দাঁড়াল (জামানত বাদে; শেষ মাসের ক্যাশ = a.closingCash)
  let running = a.openingCash;
  const coverRows = a.months.map((m) => {
    const fund = m.income.fund;
    const loan = m.income.loan - m.expense.repay;
    const other = m.income.other;
    const change = m.net + fund + loan + other;
    const start = running;
    running += change;
    // ঘাটতি কোথা থেকে মিটল — হাতের ক্যাশ ঋণাত্মক হলে (খতিয়ানের "পূর্বের হিসাবের
    // ক্যাশ ঘাটতি পূরণ" সারি) সেটি মেটেনি, পরের মাসে বয়ে গেছে
    const parts = [];
    let how;
    if (m.net >= 0) {
      how = !m.net ? '—' : start < 0 ? 'উদ্বৃত্ত — আগের ঘাটতি পূরণে' : 'উদ্বৃত্ত — ক্যাশে জমা';
    } else {
      if (fund) parts.push('কমন ফান্ড');
      if (loan > 0) parts.push('ব্যক্তিগত তহবিল');
      if (other) parts.push('অন্যান্য আয়');
      const covered = fund + Math.max(0, loan) + other;
      if (covered < -m.net && start > 0) parts.push('আগের ক্যাশ');
      if (running < 0) parts.push(`বাকি ${money(-running)} পরের মাসে বহন`);
      how = parts.join(' + ');
    }
    return { month: m.month, collection: m.collection, opExpense: m.opExpense, net: m.net, fund, loan, other, change, end: running, how };
  });
  const deficitRows = coverRows.filter((r) => r.net < 0);
  const coverStats = {
    deficitMonths: deficitRows.length,
    byFund: deficitRows.filter((r) => r.fund > 0).length,
    // কমন ফান্ড ছাড়াই মেটানো — আগের জমা ক্যাশ/অন্যান্য আয়/ব্যক্তিগত তহবিলে, শেষে ক্যাশ ঋণাত্মক নয়
    byCash: deficitRows.filter((r) => !r.fund && r.end >= 0).length,
    // মাস শেষে ক্যাশ ঋণাত্মক — ঘাটতি মেটেনি, পরের মাসে বয়ে গেছে
    carried: coverRows.filter((r) => r.end < 0).map((r) => r.month),
    deficitSum: -deficitRows.reduce((t, r) => t + r.net, 0),
    surplusSum: coverRows.filter((r) => r.net > 0).reduce((t, r) => t + r.net, 0),
    lastFund: (coverRows.filter((r) => r.fund > 0).pop() || {}).month || ''
  };
  // সংযুক্তির পাতা — ঘাটতি পূরণের উৎস থাকলে সবসময়, খাতওয়ারি তালিকা টিক-ঘর অনুযায়ী
  // দোকানের জামানত — শুরু থেকে শেষ মাস পর্যন্ত; কিছু গ্রহণ হয়ে থাকলেই সংযুক্তি ছাপে
  const dep = a.deposits;
  const hasDeposit = dep.totals.received > 0;
  const hasAnnex = hasSupport || hasDeposit || showDetail;
  // সংযুক্তির ক্রমিক — যেগুলো ছাপে সেগুলোই ১, ২, ৩
  let annexSeq = 0;
  const annexSupport = hasSupport ? ++annexSeq : 0;
  const annexDeposit = hasDeposit ? ++annexSeq : 0;
  const annexDetail = showDetail ? ++annexSeq : 0;
  // জামানত আছে অথচ ভাড়া বকেয়া তার চেয়ে বেশি, বা জামানতই নেই অথচ এক মাসের বেশি বকেয়া
  const depUncovered = dep.rows.filter((r) => r.due != null && r.due > r.balance && r.due > r.monthRate);
  const depHeld = dep.rows.filter((r) => r.balance > 0);
  const DEP_KIND = {
    advance: 'জামানত গ্রহণ',
    'advance-adjust': 'ভাড়ায় সমন্বয়',
    'advance-adjust-elec': 'বিদ্যুৎ বিলে সমন্বয়',
    'advance-refund': 'ফেরত'
  };
  // দণ্ডের দৈর্ঘ্য সবচেয়ে বড় খাতের সাপেক্ষে — ছোট খাতগুলোর পার্থক্যও চোখে পড়ে
  const maxShare = Math.max(1, ...a.cats.map((c) => c.shareOfExpense));

  const sources = [
    { id: 'sc', label: 'ফ্ল্যাট মালিকদের সার্ভিস চার্জ', amount: a.income.sc, demand: a.demand.flats, dueUp: dues.periodFlats },
    { id: 'shopRent', label: 'দোকান ভাড়া', amount: a.income.shopRent, demand: a.demand.shops, dueUp: dues.periodShops },
    { id: 'shopElec', label: 'দোকান থেকে বিদ্যুৎ বিল আদায়', amount: a.income.shopElec, demand: null, dueUp: null }
  ];

  return (
    <>
      {/* ---------------- ১ম পাতা: সারসংক্ষেপ ---------------- */}
      <div className="shop-page is-first ea-page">
        <Watermark logoSrc={LOGO_BASE64} opacity={0.1} />
        {headBlock}

        <div className="ea-caption">
          সময়কাল: <b>{range}</b> ({U.bnDigits(n)} মাস) &nbsp;|&nbsp; উৎস: প্রতি মাসের আয়-ব্যয় খতিয়ান (সার্ভিস হিসাবায়ন সারসংক্ষেপ)
        </div>

        <div className="ea-kpis">
          {/* জমা দুই আলাদা ঘরে — ফ্ল্যাট ও দোকান; দুটির যোগফলই মোট জমা (ছক ক) */}
          <div className="k">
            <span>ফ্ল্যাট থেকে মোট জমা</span>
            <b className="amt-paid">{money(a.income.sc)}</b>
            <small>সার্ভিস চার্জ · মাসে গড়ে {money(a.income.sc / n)}</small>
          </div>
          <div className="k">
            <span>দোকান থেকে মোট জমা</span>
            <b className="amt-paid">{money(shopIncome)}</b>
            {/* "বিল" শব্দটি বাদ — পর্দার সরু ঘরে লাইনটি যেন দুই লাইনে না ভাঙে */}
            <small>ভাড়া + বিদ্যুৎ · মাসে গড়ে {money(shopIncome / n)}</small>
          </div>
          {/* দুটির যোগফল — ছক ক-এর "মোট জমা" সারির সাথে মেলে */}
          <div className="k is-total">
            <span>মোট জমা</span>
            <b className="amt-paid">{money(a.collection)}</b>
            <small>= ফ্ল্যাট {money(a.income.sc)} + দোকান {money(shopIncome)}</small>
            <small>মাসে গড়ে {money(a.collection / n)}</small>
          </div>
          <div className="k">
            <span>মোট খরচ (৫ খাত)</span>
            <b>{money(a.opExpense)}</b>
            <small>মাসে গড়ে {money(a.opExpense / n)}</small>
          </div>
          <div className={`k ${gap > 0 ? 'is-bad' : 'is-good'}`}>
            <span>{gap > 0 ? 'ঘাটতি (খরচ − মোট জমা)' : 'উদ্বৃত্ত (মোট জমা − খরচ)'}</span>
            <b>{money(Math.abs(gap))}</b>
            {/* ঘাটতি কোথা থেকে মিটল — বিস্তারিত গ (ক্যাশের হিসাব) ও সংযুক্তি-১ এ */}
            <small>
              মাসে গড়ে {money(Math.abs(gap) / n)}
              {gap > 0 && <> · পূরণ: "গ"{hasSupport ? ` ও সংযুক্তি-${U.bnDigits(annexSupport)}` : ''}</>}
            </small>
          </div>
          <div className="k">
            <span>জমার প্রতি ১০০ টাকায় খরচ</span>
            <b>{U.bnDigits(share(a.opExpense, a.collection).toFixed(1))} টাকা</b>
            <small>{gap > 0 ? 'জমার চেয়ে খরচ বেশি' : 'জমার ভেতরেই খরচ'}</small>
          </div>
        </div>

        <div className="shop-page-title">ক. জমা — কোন উৎস থেকে কত</div>
        <table className="print-table tbl-ea">
          <thead>
            <tr>
              <th style={{ textAlign: 'left' }}>জমার উৎস</th>
              {/* "এই সময়ে ধার্য" কলাম সমিতির নির্দেশে বাদ (২ ডিসে ২৬) */}
              <th className="th-paid" style={{ width: '15%' }}>জমা</th>
              {/* এই সময়ে নতুন বকেয়া — শেষ মাসের বকেয়া − সময়কাল শুরুর আগের বকেয়া */}
              <th className="th-due" style={{ width: '15%' }}>এই সময়ে<br />বকেয়া বেড়েছে</th>
              <th style={{ width: '12%' }}>ধার্যের কত %</th>
              <th style={{ width: '12%' }}>মোট জমার %</th>
              <th style={{ width: '12%' }}>মাসিক গড়</th>
            </tr>
          </thead>
          <tbody>
            {sources.map((r) => (
              <tr key={r.id}>
                <td style={{ textAlign: 'left' }}>{r.label}</td>
                <td className="col-paid" style={{ textAlign: 'right' }}>{money(r.amount)}</td>
                <td style={{ textAlign: 'right' }}>{r.dueUp != null ? signedDue(r.dueUp) : BLANK}</td>
                <td style={{ textAlign: 'right' }}>{r.demand ? pct(share(r.amount, r.demand)) : BLANK}</td>
                <td style={{ textAlign: 'right' }}>{pct(share(r.amount, a.collection))}</td>
                <td style={{ textAlign: 'right' }}>{money(r.amount / n)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td style={{ textAlign: 'right' }}>মোট জমা</td>
              <td className="col-paid" style={{ textAlign: 'right' }}>{money(a.collection)}</td>
              <td style={{ textAlign: 'right' }}>{signedDue(dues.periodFlats + dues.periodShops)}</td>
              <td style={{ textAlign: 'right' }}>{a.demand.total ? pct(share(a.income.sc + a.income.shopRent, a.demand.total)) : BLANK}</td>
              <td style={{ textAlign: 'right' }}>{pct(100)}</td>
              <td style={{ textAlign: 'right' }}>{money(a.collection / n)}</td>
            </tr>
          </tfoot>
        </table>
        <div className="ea-foot-note">
          "এই সময়ে বকেয়া বেড়েছে" = {mShort(a.toMonth)} পর্যন্ত বকেয়া − {mShort(U.addMonths(a.fromMonth, -1))} পর্যন্ত বকেয়া
          (ধার্যের মাস ধরে)। ফ্ল্যাট মালিকদের মোট বকেয়া {mShort(dues.fromMonth)} হতে {money(dues.total)}, যার মধ্যে{' '}
          {money(dues.before)} এই সময়কাল শুরুর আগের — বিস্তারিত "ঘ"। "জমা" খতিয়ানের মাস ধরে, তাতে আগের মাসের বকেয়া আদায়ও আছে।
        </div>

        <div className="shop-page-title">খ. খরচ — কোন খাতে কত</div>
        <table className="print-table tbl-ea">
          <thead>
            <tr>
              <th style={{ textAlign: 'left' }}>খরচের খাত</th>
              <th style={{ width: '12%' }}>মোট খরচ</th>
              <th style={{ width: '18%' }}>মোট খরচের %</th>
              <th style={{ width: '10%' }}>জমার %</th>
              <th style={{ width: '10%' }}>মাসিক গড়</th>
              <th style={{ width: '17%' }}>সর্বোচ্চ (মাস)</th>
              <th style={{ width: '8%' }}>কত মাসে</th>
            </tr>
          </thead>
          <tbody>
            {a.cats.map((c) => (
              <tr key={c.id}>
                <td style={{ textAlign: 'left' }}>
                  <i className="ea-dot" style={{ background: c.color }} />
                  <b>{c.label}</b>
                </td>
                <td style={{ textAlign: 'right', fontWeight: 700 }}>{money(c.total)}</td>
                <td>
                  <div className="ea-bar">
                    <span className="v">{pct(c.shareOfExpense)}</span>
                    <span className="t"><i style={{ width: `${(c.shareOfExpense / maxShare) * 100}%`, background: c.color }} /></span>
                  </div>
                </td>
                <td style={{ textAlign: 'right' }}>{pct(c.shareOfCollection)}</td>
                <td style={{ textAlign: 'right' }}>{money(c.avg)}</td>
                <td style={{ textAlign: 'right' }}>
                  {c.max ? <>{money(c.max.amount)} <span className="ea-sub">({mShort(c.max.month)})</span></> : BLANK}
                </td>
                <td style={{ textAlign: 'center' }}>{U.bnDigits(c.paidCount)}/{U.bnDigits(n)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td style={{ textAlign: 'right' }}>মোট খরচ</td>
              <td style={{ textAlign: 'right' }}>{money(a.opExpense)}</td>
              <td style={{ textAlign: 'left' }}>{pct(100)}</td>
              <td style={{ textAlign: 'right' }}>
                <span className={gap > 0 ? 'due-amount' : undefined}>{pct(share(a.opExpense, a.collection))}</span>
              </td>
              <td style={{ textAlign: 'right' }}>{money(a.opExpense / n)}</td>
              <td colSpan={2}></td>
            </tr>
          </tfoot>
        </table>

        <div className="shop-page-title">গ. {gap > 0 ? 'ঘাটতি কোথা থেকে মিটল' : 'উদ্বৃত্ত কোথায় গেল'} — ক্যাশের হিসাব</div>
        <table className="print-table tbl-ea tbl-ea-cash">
          <thead>
            <tr>
              <th style={{ textAlign: 'left' }}>বিবরণ</th>
              <th className="th-paid" style={{ width: '18%' }}>এসেছে (+)</th>
              <th className="th-due" style={{ width: '18%' }}>গেছে (−)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ textAlign: 'left' }}>শুরুর ক্যাশ — {mShort(U.addMonths(a.fromMonth, -1))} এর হিসাব থেকে আনা</td>
              <td className="col-paid" style={{ textAlign: 'right' }}>{a.openingCash >= 0 ? money(a.openingCash) : ''}</td>
              <td style={{ textAlign: 'right' }}>{a.openingCash < 0 ? money(-a.openingCash) : ''}</td>
            </tr>
            <tr>
              <td style={{ textAlign: 'left' }}>মোট জমা (ক)</td>
              <td className="col-paid" style={{ textAlign: 'right' }}>{money(a.collection)}</td>
              <td></td>
            </tr>
            {a.income.other > 0 && (
              <tr>
                <td style={{ textAlign: 'left' }}>
                  অন্যান্য আয় <span className="ea-sub">({a.others.filter((o) => o.kind === 'other').map((o) => o.text).join(', ')})</span>
                </td>
                <td className="col-paid" style={{ textAlign: 'right' }}>{money(a.income.other)}</td>
                <td></td>
              </tr>
            )}
            {/* ঘাটতি মেটানোর মূল উৎস কমন ফান্ড — তাই আগে; বিস্তারিত সংযুক্তি-১ এ */}
            {a.income.fund > 0 && (
              <tr>
                <td style={{ textAlign: 'left' }}>
                  ভবনের কমন ফান্ড থেকে গ্রহণ <span className="ea-sub">({U.bnDigits(fundRows.length)} বার — বিস্তারিত সংযুক্তি-১)</span>
                </td>
                <td className="col-paid" style={{ textAlign: 'right' }}>{money(a.income.fund)}</td>
                <td></td>
              </tr>
            )}
            {a.income.loan > 0 && (
              <tr>
                <td style={{ textAlign: 'left' }}>
                  সদস্যদের ব্যক্তিগত তহবিল থেকে প্রদান{' '}
                  <span className="ea-sub">({loanNet > 0 ? 'পরবর্তীতে সমন্বয়যোগ্য' : 'পুরোটাই ফেরত দেওয়া হয়েছে — নিচে'})</span>
                </td>
                <td className="col-paid" style={{ textAlign: 'right' }}>{money(a.income.loan)}</td>
                <td></td>
              </tr>
            )}
            <tr>
              <td style={{ textAlign: 'left' }}>মোট খরচ (খ)</td>
              <td></td>
              <td style={{ textAlign: 'right' }}>{money(a.opExpense)}</td>
            </tr>
            {a.expense.repay > 0 && (
              <tr>
                <td style={{ textAlign: 'left' }}>ব্যক্তিগত তহবিলে ফেরত</td>
                <td></td>
                <td style={{ textAlign: 'right' }}>{money(a.expense.repay)}</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <td style={{ textAlign: 'right' }}>সময়কাল শেষে হাতে ক্যাশ ({mShort(a.toMonth)})</td>
              <td colSpan={2} style={{ textAlign: 'center' }}>
                <span className={a.closingCash < 0 ? 'due-amount' : undefined}>
                  {a.closingCash < 0 ? `ঘাটতি ${money(-a.closingCash)}` : money(a.closingCash)}
                </span>
              </td>
            </tr>
          </tfoot>
        </table>
        <div className="ea-foot-note">
          {gap > 0 && (
            <>ঘাটতি {money(gap)} ={' '}
              {[
                loanNet > 0 && `ব্যক্তিগত তহবিল ${money(loanNet)}`,
                a.income.fund > 0 && `কমন ফান্ড ${money(a.income.fund)}`,
                a.income.other > 0 && `অন্যান্য আয় ${money(a.income.other)}`,
                cashDrop !== 0 && `ক্যাশ ${cashDrop > 0 ? 'কমেছে' : 'বেড়েছে'} ${money(Math.abs(cashDrop))}`
              ].filter(Boolean).join(' + ')}।{' '}
              {a.income.loan > 0 && loanNet === 0 && (
                <>ব্যক্তিগত তহবিলের {money(a.income.loan)} পুরোটাই ফেরত দেওয়া হয়েছে, তাই ঘাটতি মেটানোয় এর ভূমিকা নেই।{' '}</>
              )}
            </>
          )}
          {/* জামানতের অঙ্ক দোকানের খাতা থেকে (খতিয়ান নয়) — কাগজ থেকে তোলা মাসের
              জামানত খতিয়ানে ওঠে না, তাই খতিয়ানের অঙ্ক কম দেখাত */}
          {hasDeposit && (
            <>দোকানের জামানত (এই সময়ে গ্রহণ {money(dep.period.received)}
              {dep.period.adjusted > 0 && <>, ভাড়া ও বিদ্যুৎ বিলে সমন্বয় {money(dep.period.adjusted)}</>}
              {dep.period.refunded > 0 && <>, ফেরত {money(dep.period.refunded)}</>}) এই হিসাবে ধরা হয়নি —
              এটি ভাড়াটিয়ার ফেরতযোগ্য আমানত; বিস্তারিত সংযুক্তি-{U.bnDigits(annexDeposit)}।</>
          )}
        </div>

        {/* ফ্ল্যাট মালিকগণের বকেয়া — আলাদা হিসাব। উপরের জমা-খরচ খতিয়ান থেকে, আর এটি
            ফ্ল্যাটভিত্তিক আদায়ের খাতা থেকে (বকেয়া তালিকার অঙ্ক)। পাশাপাশি তিন ভাগে —
            ২৭টি ফ্ল্যাটও ৯ সারিতে ধরে, ফলে ক থেকে ঘ পর্যন্ত সব এক পাতাতেই থাকে। */}
        {/* বকেয়া সার্ভিস চার্জ শুরুর মাস (আগস্ট-২৪) থেকে রিপোর্টে বাছা মাস পর্যন্ত —
            বিশ্লেষণের সময়কাল (ফেব্রুয়ারি-২৫ থেকে) নয় */}
        <div className="shop-page-title">ঘ. ফ্ল্যাট মালিকগণের বকেয়া সার্ভিস চার্জ — {mShort(dues.fromMonth)} হতে {mShort(dues.asOf)} পর্যন্ত</div>
        {dues.rows.length > 0 ? (
          <table className="print-table tbl-ea tbl-ea-dues">
            <thead>
              <tr>
                {DUES_GROUPS.map((k) => (
                  <React.Fragment key={k}>
                    <th className={`th-flat${k ? ' grp' : ''}`} style={{ width: '5%' }}>ফ্ল্যাট</th>
                    <th style={{ textAlign: 'left' }}>মালিকের নাম</th>
                    <th style={{ width: '4.5%' }} title="বকেয়া কত মাসের ধার্যের সমান">মাস</th>
                    <th className="th-due" style={{ width: '7.5%' }}>বকেয়া</th>
                  </React.Fragment>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: duesPer }).map((_, i) => (
                <tr key={i}>
                  {DUES_GROUPS.map((k) => {
                    const r = dues.rows[i + k * duesPer];
                    return r ? (
                      <React.Fragment key={k}>
                        <td className={k ? 'grp' : undefined} style={{ textAlign: 'center' }}><b className="flat-no">{r.flatNo}</b></td>
                        <td style={{ textAlign: 'left' }}>{r.ownerName}</td>
                        <td style={{ textAlign: 'center' }}>{U.bnDigits(r.months)}</td>
                        <td style={{ textAlign: 'right' }}><span className="due-amount">{money(r.due)}</span></td>
                      </React.Fragment>
                    ) : (
                      <td key={k} colSpan={4} className={k ? 'grp' : undefined}></td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={DUES_GROUPS.length * 4 - 1} style={{ textAlign: 'right' }}>
                  মোট বকেয়া — {U.bnDigits(dues.flatCount)}টি ফ্ল্যাটের মধ্যে {U.bnDigits(dues.count)}টির
                </td>
                <td style={{ textAlign: 'right' }}><span className="due-amount">{money(dues.total)}</span></td>
              </tr>
            </tfoot>
          </table>
        ) : (
          <div className="ea-foot-note">{mShort(dues.asOf)} পর্যন্ত কোনো ফ্ল্যাটের সার্ভিস চার্জ বকেয়া নেই।</div>
        )}
        <div className="ea-foot-note">
          {mShort(dues.fromMonth)} (সার্ভিস চার্জ ধার্য শুরু) হতে {mShort(dues.asOf)} পর্যন্ত মোট ধার্য থেকে মোট জমা বাদে যা বাকি।
          {dues.advance > 0 && <> এর বাইরে অগ্রীম জমা আছে {money(dues.advance)}।</>}
          {' '}"মাস" = বকেয়া কত মাসের ধার্যের সমান। বকেয়ার অঙ্ক ফ্ল্যাটভিত্তিক আদায়ের খাতা থেকে (বকেয়া তালিকার সমান) — {mShort(dues.asOf)} মাসের ধার্যসহ; উপরের জমা-খরচের হিসাবে এটি ধরা হয়নি।
        </div>

        <div className="print-foot">
          {range} ({U.bnDigits(n)} মাস) &nbsp;|&nbsp; পাতা ১ &nbsp;|&nbsp; নীলকণ্ঠ ফ্ল্যাট মালিক সমিতি সার্ভিস চার্জ সফটওয়্যার দ্বারা প্রস্তুত
        </div>
      </div>

      {/* ---------------- ২য় পাতা: মাসওয়ারি ছক ---------------- */}
      <div className="shop-page ea-page">
        <Watermark logoSrc={LOGO_BASE64} opacity={0.1} />
        <div className="shop-page-title">ঙ. মাসওয়ারি জমা ও খাতওয়ারি খরচ — {range}</div>
        {/* ২৪ মাসের বেশি হলে ছোট মাপ — এই পাতায় এখন পর্যবেক্ষণও বসে, তাই ছক আগের
            (২৬) চেয়ে আগেই ঘন হয়, নইলে স্বাক্ষর পরের পাতায় গড়াত */}
        <table className={`print-table tbl-ea tbl-ea-months${n > 24 ? ' is-dense' : ''}`}>
          <thead>
            <tr>
              <th rowSpan={2} style={{ textAlign: 'left', width: '13%' }}>খতিয়ানের মাস</th>
              <th colSpan={3} className="th-paid grp">জমা</th>
              <th colSpan={6} className="th-exp grp">খরচ</th>
              <th rowSpan={2} className="grp" style={{ width: '10%' }}>উদ্বৃত্ত /<br />(ঘাটতি)</th>
            </tr>
            <tr>
              <th className="th-paid grp">সার্ভিস<br />চার্জ</th>
              <th className="th-paid">দোকান</th>
              <th className="th-paid">মোট জমা</th>
              {a.cats.map((c, i) => (
                <th key={c.id} className={i === 0 ? 'th-exp grp' : 'th-exp'}>{c.short}</th>
              ))}
              <th className="th-exp">মোট খরচ</th>
            </tr>
          </thead>
          <tbody>
            {a.months.map((m) => (
              <tr key={m.month} className={m.empty ? 'is-empty' : undefined}>
                <td style={{ textAlign: 'left' }}><b>{mShort(m.month)}</b></td>
                <td className="col-paid grp" style={{ textAlign: 'right' }}>{m.income.sc ? money(m.income.sc) : BLANK}</td>
                <td className="col-paid" style={{ textAlign: 'right' }}>
                  {m.income.shopRent + m.income.shopElec ? money(m.income.shopRent + m.income.shopElec) : BLANK}
                </td>
                <td className="col-paid" style={{ textAlign: 'right', fontWeight: 700 }}>{money(m.collection)}</td>
                {a.cats.map((c, i) => (
                  <td key={c.id} className={i === 0 ? 'grp' : undefined} style={{ textAlign: 'right' }}>
                    {m.expense[c.id] ? money(m.expense[c.id]) : REGULAR.includes(c.id) ? MISSING : BLANK}
                  </td>
                ))}
                <td className="col-exp" style={{ textAlign: 'right', fontWeight: 700 }}>{money(m.opExpense)}</td>
                <td className="grp" style={{ textAlign: 'right', fontWeight: 700 }}>
                  {m.net < 0
                    ? <span className="due-amount">({money(-m.net)})</span>
                    : <span style={{ color: '#15803d' }}>{money(m.net)}</span>}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td style={{ textAlign: 'left' }}>মোট ({U.bnDigits(n)} মাস)</td>
              <td className="col-paid grp" style={{ textAlign: 'right' }}>{money(a.income.sc)}</td>
              <td className="col-paid" style={{ textAlign: 'right' }}>{money(a.income.shopRent + a.income.shopElec)}</td>
              <td className="col-paid" style={{ textAlign: 'right' }}>{money(a.collection)}</td>
              {a.cats.map((c, i) => (
                <td key={c.id} className={i === 0 ? 'grp' : undefined} style={{ textAlign: 'right' }}>{money(c.total)}</td>
              ))}
              <td className="col-exp" style={{ textAlign: 'right' }}>{money(a.opExpense)}</td>
              <td className="grp" style={{ textAlign: 'right' }}>
                {a.net < 0 ? <span className="due-amount">({money(-a.net)})</span> : money(a.net)}
              </td>
            </tr>
            <tr className="sub">
              <td style={{ textAlign: 'left' }}>মাসিক গড়</td>
              <td className="col-paid grp" style={{ textAlign: 'right' }}>{money(a.income.sc / n)}</td>
              <td className="col-paid" style={{ textAlign: 'right' }}>{money((a.income.shopRent + a.income.shopElec) / n)}</td>
              <td className="col-paid" style={{ textAlign: 'right' }}>{money(a.collection / n)}</td>
              {a.cats.map((c, i) => (
                <td key={c.id} className={i === 0 ? 'grp' : undefined} style={{ textAlign: 'right' }}>{money(c.avg)}</td>
              ))}
              <td style={{ textAlign: 'right' }}>{money(a.opExpense / n)}</td>
              <td className="grp" style={{ textAlign: 'right' }}>
                {a.net < 0 ? <span className="due-amount">({money(-a.net / n)})</span> : money(a.net / n)}
              </td>
            </tr>
            <tr className="sub">
              <td style={{ textAlign: 'left' }}>মোট জমার %</td>
              <td className="col-paid grp" style={{ textAlign: 'right' }}>{pct(share(a.income.sc, a.collection))}</td>
              <td className="col-paid" style={{ textAlign: 'right' }}>{pct(share(a.income.shopRent + a.income.shopElec, a.collection))}</td>
              <td className="col-paid" style={{ textAlign: 'right' }}>{pct(100)}</td>
              {a.cats.map((c, i) => (
                <td key={c.id} className={i === 0 ? 'grp' : undefined} style={{ textAlign: 'right' }}>{pct(c.shareOfCollection)}</td>
              ))}
              <td style={{ textAlign: 'right' }}>{pct(share(a.opExpense, a.collection))}</td>
              <td className="grp" style={{ textAlign: 'right' }}>{pct(share(Math.abs(a.net), a.collection))}</td>
            </tr>
          </tfoot>
        </table>

        <div className="print-note print-note-sm">
          <span className="print-note-tag">বি.দ্র.</span>
          <span>
            সব অঙ্ক খতিয়ানের মাস অনুযায়ী — যে মাসের খতিয়ানে টাকা জমা বা খরচ দেখানো হয়েছে; বিদ্যুৎ ও পানির বিল সাধারণত আগের মাসের বিল,
            পরের মাসের খতিয়ানে পরিশোধ। "দোকান" = দোকান ভাড়া ও দোকান থেকে আদায় করা বিদ্যুৎ বিল। লাল "-" মানে ঐ মাসের খতিয়ানে খাতটির এন্ট্রি নেই।
            আগের মাসের ক্যাশ টেনে আনা, ব্যক্তিগত তহবিলের লেনদেন, কমন ফান্ড থেকে গ্রহণ ও দোকানের জামানত জমা বা খরচের খাতে ধরা হয়নি (১ম পাতার "গ" দেখুন)।
            খাত ঠিক করা হয়েছে খতিয়ানের সারির লেখা দেখে; একই লাইনে সভা ও অন্য খরচ একসাথে লেখা থাকলে পুরোটা সভার খাতে।
            {a.cats.find((c) => c.id === 'wasa').items.some((x) => /মিটার/.test(x.text)) && (
              <> পানির বিলের খাতে WASA-র নতুন মিটার ক্রয়ের {money(a.cats.find((c) => c.id === 'wasa').items.filter((x) => /মিটার/.test(x.text)).reduce((t, x) => t + x.amount, 0))} টাকাও আছে।</>
            )}
          </span>
        </div>

        {/* পর্যবেক্ষণ সব ছকের শেষে, স্বাক্ষরের ঠিক উপরে — ১ম পাতায় বকেয়ার ছক
            বসার পর সেখানে আর জায়গা নেই */}
        <div className="shop-page-title">চ. মূল পর্যবেক্ষণ</div>
        <ol className="ea-obs">
          {obs.map((o, i) => <li key={i}>{o}</li>)}
        </ol>

        {signsBlock}

        <div className="print-foot">
          {range} ({U.bnDigits(n)} মাস) &nbsp;|&nbsp; পাতা ২{hasAnnex ? ' (এরপর সংযুক্তি)' : ''} &nbsp;|&nbsp; নীলকণ্ঠ ফ্ল্যাট মালিক সমিতি সার্ভিস চার্জ সফটওয়্যার দ্বারা প্রস্তুত
        </div>
        {footerLinkBlock}
      </div>

      {hasAnnex && (
        <div className="shop-page ea-page ea-annex">
          {/* ---- সংযুক্তি-১: ঘাটতি পূরণের উৎস — সবসময় ছাপে (খাতওয়ারি তালিকা ছাড়াও) ---- */}
          {hasSupport && (
            <>
              <div className="shop-page-title">
                সংযুক্তি-{U.bnDigits(annexSupport)} — ঘাটতি পূরণের উৎস: কমন ফান্ড ও ব্যক্তিগত তহবিলের লেনদেন ({range})
              </div>
              <table className="print-table tbl-ea tbl-ea-detail">
                <thead>
                  <tr>
                    <th style={{ width: '6%' }}>ক্রম</th>
                    <th style={{ width: '14%', textAlign: 'left' }}>খতিয়ানের মাস</th>
                    <th style={{ textAlign: 'left' }}>বিবরণ (খতিয়ানে যেমন লেখা)</th>
                    <th className="th-paid" style={{ width: '12%' }}>এসেছে (+)</th>
                    <th className="th-due" style={{ width: '12%' }}>ফেরত (−)</th>
                  </tr>
                </thead>
                {fundRows.length > 0 && (
                  <tbody>
                    <tr className="cat-row">
                      <td colSpan={3} style={{ textAlign: 'left' }}>ক. ভবনের কমন ফান্ড থেকে গ্রহণ — {U.bnDigits(fundRows.length)}টি এন্ট্রি</td>
                      <td style={{ textAlign: 'right' }}>{money(a.income.fund)}</td>
                      <td></td>
                    </tr>
                    {fundRows.map((o, i) => (
                      <tr key={i}>
                        <td style={{ textAlign: 'center' }}>{U.bnDigits(i + 1)}</td>
                        <td style={{ textAlign: 'left', whiteSpace: 'nowrap' }}>{mShort(o.month)}</td>
                        <td style={{ textAlign: 'left' }}>{o.text}</td>
                        <td className="col-paid" style={{ textAlign: 'right' }}>{money(o.amount)}</td>
                        <td></td>
                      </tr>
                    ))}
                    <tr className="sub-row">
                      <td colSpan={3} style={{ textAlign: 'right' }}>কমন ফান্ড থেকে মোট গ্রহণ</td>
                      <td style={{ textAlign: 'right' }}>{money(a.income.fund)}</td>
                      <td></td>
                    </tr>
                  </tbody>
                )}
                {loanRows.length > 0 && (
                  <tbody>
                    <tr className="cat-row">
                      <td colSpan={3} style={{ textAlign: 'left' }}>খ. সদস্যদের ব্যক্তিগত তহবিল — প্রদান ও ফেরত</td>
                      <td style={{ textAlign: 'right' }}>{money(a.income.loan)}</td>
                      <td style={{ textAlign: 'right' }}>{money(a.expense.repay)}</td>
                    </tr>
                    {loanRows.map((o, i) => (
                      <tr key={i}>
                        <td style={{ textAlign: 'center' }}>{U.bnDigits(i + 1)}</td>
                        <td style={{ textAlign: 'left', whiteSpace: 'nowrap' }}>{mShort(o.month)}</td>
                        <td style={{ textAlign: 'left' }}>{o.text}</td>
                        <td className="col-paid" style={{ textAlign: 'right' }}>{o.kind === 'loan' ? money(o.amount) : ''}</td>
                        <td style={{ textAlign: 'right' }}>{o.kind === 'repay' ? money(o.amount) : ''}</td>
                      </tr>
                    ))}
                    <tr className="sub-row">
                      <td colSpan={3} style={{ textAlign: 'right' }}>
                        {loanNet > 0 ? `ফেরত বাকি ${money(loanNet)}` : 'পুরোটাই ফেরত দেওয়া হয়েছে — বাকি নেই'}
                      </td>
                      <td style={{ textAlign: 'right' }}>{money(a.income.loan)}</td>
                      <td style={{ textAlign: 'right' }}>{money(a.expense.repay)}</td>
                    </tr>
                  </tbody>
                )}
              </table>
              {gap > 0 && (
                <div className="ea-foot-note">
                  {U.bnDigits(n)} মাসের ঘাটতি {money(gap)} টাকার মধ্যে কমন ফান্ড থেকে এসেছে {money(a.income.fund)}{' '}
                  ({pct(share(a.income.fund, gap))})
                  {loanNet > 0 && <>, ব্যক্তিগত তহবিল থেকে (ফেরত বাদে) {money(loanNet)}</>}
                  {a.income.other > 0 && <>, অন্যান্য আয় {money(a.income.other)}</>}
                  {cashDrop > 0 && <>, আর বাকি {money(cashDrop)} হাতের ক্যাশ থেকে</>}।
                </div>
              )}

              {/* ---- গ. মাসওয়ারি — প্রতি মাসের ঘাটতি কোথা থেকে মিটল ----
                  মাস শেষের ক্যাশ = আগের ক্যাশ + উদ্বৃত্ত/(ঘাটতি) + কমন ফান্ড +
                  ব্যক্তিগত তহবিল (নিট) + অন্যান্য আয়। জামানত বাদে, তাই খতিয়ানের
                  ক্যাশ থেকে জামানতের অঙ্কে আলাদা হতে পারে। */}
              <div className="shop-page-title" style={{ marginTop: '12px' }}>
                গ. মাসওয়ারি ঘাটতি পূরণ — কোন মাসের ঘাটতি কোথা থেকে মিটল
              </div>
              <table className="print-table tbl-ea tbl-ea-cover">
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', width: '12%' }}>খতিয়ানের মাস</th>
                    <th className="th-paid">মোট জমা</th>
                    <th>মোট খরচ</th>
                    <th className="grp">উদ্বৃত্ত /<br />(ঘাটতি)</th>
                    <th className="th-paid grp">কমন ফান্ড<br />হতে গ্রহণ</th>
                    <th className="th-paid">ব্যক্তিগত<br />তহবিল (নিট)</th>
                    <th className="th-paid">অন্যান্য<br />আয়</th>
                    {/* শিরোনামে "বৃদ্ধি" সবুজ, "(হ্রাস)" লাল (সমিতির নির্দেশ, ২ ডিসে ২৬) */}
                    <th className="grp">ক্যাশ<br /><span className="th-up">বৃদ্ধি</span> / <span className="th-down">(হ্রাস)</span></th>
                    <th>মাস শেষে<br />হাতে ক্যাশ</th>
                    <th style={{ textAlign: 'left', width: '20%' }}>ঘাটতি মিটেছে</th>
                  </tr>
                </thead>
                <tbody>
                  {coverRows.map((r) => (
                    <tr key={r.month}>
                      <td style={{ textAlign: 'left', fontWeight: 700 }}>{mShort(r.month)}</td>
                      <td className="col-paid" style={{ textAlign: 'right' }}>{money(r.collection)}</td>
                      <td style={{ textAlign: 'right' }}>{money(r.opExpense)}</td>
                      <td className="grp" style={{ textAlign: 'right' }}>{signed(r.net)}</td>
                      <td className="col-paid grp" style={{ textAlign: 'right' }}>{r.fund ? money(r.fund) : BLANK}</td>
                      <td className="col-paid" style={{ textAlign: 'right' }}>{r.loan ? signed(r.loan) : BLANK}</td>
                      <td className="col-paid" style={{ textAlign: 'right' }}>{r.other ? money(r.other) : BLANK}</td>
                      <td className="grp" style={{ textAlign: 'right' }}>{signedCash(r.change)}</td>
                      <td style={{ textAlign: 'right', fontWeight: 700 }}>{signed(r.end)}</td>
                      <td style={{ textAlign: 'left' }} className="ea-sub">{r.how}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td style={{ textAlign: 'left' }}>মোট ({U.bnDigits(n)} মাস)</td>
                    <td className="col-paid" style={{ textAlign: 'right' }}>{money(a.collection)}</td>
                    <td style={{ textAlign: 'right' }}>{money(a.opExpense)}</td>
                    <td className="grp" style={{ textAlign: 'right' }}>{signed(a.net)}</td>
                    <td className="col-paid grp" style={{ textAlign: 'right' }}>{money(a.income.fund)}</td>
                    <td className="col-paid" style={{ textAlign: 'right' }}>{signed(loanNet)}</td>
                    <td className="col-paid" style={{ textAlign: 'right' }}>{money(a.income.other)}</td>
                    <td className="grp" style={{ textAlign: 'right' }}>{signedCash(-cashDrop)}</td>
                    <td style={{ textAlign: 'right' }}>{signed(a.closingCash)}</td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
              <div className="ea-foot-note">
                শুরুর ক্যাশ ({mShort(U.addMonths(a.fromMonth, -1))} থেকে আনা) {money(a.openingCash)}।
                ঘাটতির {U.bnDigits(coverStats.deficitMonths)} মাসের মধ্যে {U.bnDigits(coverStats.byFund)} মাসে কমন ফান্ড থেকে টাকা আনা হয়েছে
                {coverStats.byCash > 0 && <>, {U.bnDigits(coverStats.byCash)} মাসের ঘাটতি আগের জমে থাকা ক্যাশ বা অন্যান্য আয় থেকে মিটেছে</>}।
                {coverStats.carried.length > 0 && (
                  <> {coverStats.carried.map(mShort).join(', ')} — এই {U.bnDigits(coverStats.carried.length)} মাস শেষে হাতে ক্যাশ ঋণাত্মক, অর্থাৎ ঘাটতি পুরো মেটেনি, পরের মাসের খতিয়ানে "পূর্বের হিসাবের ক্যাশ ঘাটতি পূরণ" হিসেবে বয়ে গেছে।</>
                )}{' '}
                মোট ঘাটতির মাসগুলোতে ঘাটতি {money(coverStats.deficitSum)}, উদ্বৃত্তের মাসগুলোতে উদ্বৃত্ত {money(coverStats.surplusSum)}।
                {coverStats.lastFund && <> সর্বশেষ কমন ফান্ড থেকে আনা হয়েছে {mShort(coverStats.lastFund)} মাসে।</>}
                {' '}ক্যাশ জামানত বাদে গোনা।
              </div>
            </>
          )}

          {/* ---- দোকানের জামানতের হিসাব ও বিশ্লেষণ ----
              জামানত আয় নয়; তবে মাসে মাসে ভাড়া ও বিদ্যুৎ বিলে সমন্বয় হলে সেই অংশ
              সমিতির আয় হয়ে যায়। নগদ খতিয়ানের জমা-খরচে এটি নেই বলে এখানে আলাদা। */}
          {hasDeposit && (
            <>
              {/* ছাপায় নতুন পাতা থেকে শুরু (ea-break-before) — নইলে ছকটি আগের
                  সংযুক্তির নিচে দুই সারি ছেপে পরের পাতায় ভেঙে যেত */}
              <div
                className={`shop-page-title${annexDeposit > 1 ? ' ea-break-before' : ''}`}
                style={annexDeposit > 1 ? { marginTop: '14px' } : undefined}
              >
                সংযুক্তি-{U.bnDigits(annexDeposit)} — দোকানের জামানতের (অ্যাডভান্স) হিসাব ও বিশ্লেষণ — {mShort(dep.asOf)} পর্যন্ত
              </div>
              <table className="print-table tbl-ea tbl-ea-detail tbl-ea-deposit">
                <thead>
                  <tr>
                    <th style={{ width: '10%', textAlign: 'left' }}>দোকান</th>
                    <th style={{ textAlign: 'left' }}>ভাড়াটিয়া</th>
                    <th className="th-paid" style={{ width: '15%' }}>জামানত গ্রহণ</th>
                    <th style={{ width: '11%' }}>ভাড়ায়<br />সমন্বয়</th>
                    <th style={{ width: '11%' }}>বিদ্যুৎ বিলে<br />সমন্বয়</th>
                    <th style={{ width: '9%' }}>ফেরত</th>
                    <th className="th-exp" style={{ width: '12%' }}>অবশিষ্ট জামানত<br />(ফেরতযোগ্য)</th>
                    <th className="th-due" style={{ width: '11%' }}>ভাড়া বকেয়া</th>
                  </tr>
                </thead>
                <tbody>
                  {dep.rows.map((r) => (
                    <tr key={r.key}>
                      <td style={{ textAlign: 'left', fontWeight: 700 }}>{r.shop}</td>
                      <td style={{ textAlign: 'left' }}>
                        {r.tenant || BLANK}
                        {!r.isCurrent && <span className="ea-sub"> (আগের ভাড়াটিয়া)</span>}
                      </td>
                      <td className="col-paid" style={{ textAlign: 'right' }}>
                        {r.received
                          ? <>{money(r.received)} <span className="ea-sub">({r.receivedMonths.map(mShort).join(', ')})</span></>
                          : <span className="ea-sub">জামানত নেই</span>}
                      </td>
                      <td style={{ textAlign: 'right' }}>{r.adjustedRent ? money(r.adjustedRent) : BLANK}</td>
                      <td style={{ textAlign: 'right' }}>{r.adjustedElec ? money(r.adjustedElec) : BLANK}</td>
                      <td style={{ textAlign: 'right' }}>{r.refunded ? money(r.refunded) : BLANK}</td>
                      <td className="col-exp" style={{ textAlign: 'right', fontWeight: 700 }}>{r.received ? money(r.balance) : BLANK}</td>
                      <td style={{ textAlign: 'right' }}>
                        {r.due == null ? BLANK : r.due > 0 ? <span className="due-amount">{money(r.due)}</span> : 'নেই'}
                      </td>
                    </tr>
                  ))}
                  <tr className="sub-row">
                    <td colSpan={2} style={{ textAlign: 'right' }}>মোট</td>
                    <td style={{ textAlign: 'right' }}>{money(dep.totals.received)}</td>
                    <td style={{ textAlign: 'right' }}>{money(dep.totals.adjustedRent)}</td>
                    <td style={{ textAlign: 'right' }}>{money(dep.totals.adjustedElec)}</td>
                    <td style={{ textAlign: 'right' }}>{money(dep.totals.refunded)}</td>
                    <td style={{ textAlign: 'right' }}>{money(dep.totals.balance)}</td>
                    <td style={{ textAlign: 'right' }}>{money(dep.totals.due)}</td>
                  </tr>
                </tbody>
              </table>

              {/* যাঁর জামানত থেকে কাটা হয়েছে তাঁর খাতা — মাসে মাসে কীভাবে কমল */}
              {dep.ledgers.map((lg) => (
                <React.Fragment key={lg.key}>
                  <div className="ea-foot-note" style={{ marginTop: '8px', fontWeight: 700, color: '#0f172a' }}>
                    {lg.shop}{lg.tenant ? ` — ${lg.tenant}` : ''}: জামানত থেকে মাসে মাসে সমন্বয়ের খাতা
                  </div>
                  <table className="print-table tbl-ea tbl-ea-detail tbl-ea-deposit">
                    <thead>
                      <tr>
                        <th style={{ width: '6%' }}>ক্রম</th>
                        <th style={{ width: '16%', textAlign: 'left' }}>কোন মাসের</th>
                        <th style={{ textAlign: 'left' }}>বিবরণ</th>
                        <th style={{ width: '16%', textAlign: 'left' }}>খাতায় ওঠার মাস</th>
                        <th className="th-paid" style={{ width: '12%' }}>গ্রহণ (+)</th>
                        <th style={{ width: '12%' }}>সমন্বয় / ফেরত (−)</th>
                        <th className="th-exp" style={{ width: '13%' }}>জামানত বাকি</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lg.lines.map((ln, i) => (
                        <tr key={i}>
                          <td style={{ textAlign: 'center' }}>{U.bnDigits(i + 1)}</td>
                          <td style={{ textAlign: 'left', whiteSpace: 'nowrap' }}>{mShort(ln.month)}</td>
                          <td style={{ textAlign: 'left' }}>{DEP_KIND[ln.kind] || ln.kind}</td>
                          <td style={{ textAlign: 'left', whiteSpace: 'nowrap' }}>{mShort(ln.paidMonth)}</td>
                          <td className="col-paid" style={{ textAlign: 'right' }}>{ln.kind === 'advance' ? money(ln.amount) : ''}</td>
                          <td style={{ textAlign: 'right' }}>{ln.kind === 'advance' ? '' : money(ln.amount)}</td>
                          <td className="col-exp" style={{ textAlign: 'right', fontWeight: 700 }}>{money(ln.left)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </React.Fragment>
              ))}

              <div className="shop-page-title" style={{ marginTop: '8px', fontSize: '12px' }}>জামানতের বিশ্লেষণ</div>
              <ol className="ea-obs">
                <li>
                  শুরু থেকে মোট জামানত গ্রহণ <b>{money(dep.totals.received)}</b> টাকা।
                  {dep.totals.adjusted > 0 && (
                    <> এর <b>{money(dep.totals.adjusted)}</b> ({pct(share(dep.totals.adjusted, dep.totals.received))}) মাসে মাসে ভাড়া
                      ({money(dep.totals.adjustedRent)}) ও বিদ্যুৎ বিলে ({money(dep.totals.adjustedElec)}) সমন্বয় হয়েছে — এই অংশ সমিতির আয়, আর ফেরত দিতে হবে না।</>
                  )}
                  {dep.totals.refunded > 0 && <> দোকান ছাড়ায় ফেরত দেওয়া হয়েছে {money(dep.totals.refunded)}।</>}
                  {' '}এখনো ফেরতযোগ্য আমানত হিসেবে জমা আছে <b>{money(dep.totals.balance)}</b>
                  {depHeld.length > 0 && <> ({depHeld.map((r) => `${r.shop} ${money(r.balance)}`).join(', ')})</>}।
                </li>
                {dep.period.adjusted > 0 && (
                  <li>
                    এই রিপোর্টের সময়কালে ({range}) জামানত থেকে সমন্বয় হয়েছে <b>{money(dep.period.adjusted)}</b> টাকা
                    (ভাড়া {money(dep.period.adjustedRent)} + বিদ্যুৎ বিল {money(dep.period.adjustedElec)})। সমন্বয়ে নতুন নগদ আসে না —
                    নগদ এসেছিল জামানত নেওয়ার সময় — তাই ১ম পাতার মোট জমা ({money(a.collection)}) ও ঘাটতির হিসাবে এটি ধরা নেই।
                    {gap > 0 && (
                      <> এই সমন্বয়কে আদায় ধরলে মোট জমা দাঁড়ায় <b>{money(a.collection + dep.period.adjusted)}</b>, আর ঘাটতি{' '}
                        {money(gap)} থেকে কমে <b>{money(gap - dep.period.adjusted)}</b>।</>
                    )}
                  </li>
                )}
                <li>
                  অবশিষ্ট {money(dep.totals.balance)} টাকা সমিতির আয় নয়, দায় — ভাড়াটিয়া দোকান ছাড়লে ফেরত দিতে হবে, অথবা চুক্তি অনুযায়ী
                  পরের মাসগুলোর ভাড়া ও বিলে সমন্বয় হবে। জামানতের নগদ সার্ভিস চার্জের ক্যাশে টেনে আনা হয় না, তাই ১ম পাতার হাতের ক্যাশ
                  ({money(a.closingCash)}) জামানত বাদে।
                </li>
                {depUncovered.length > 0 ? (
                  <li>
                    ভাড়া বকেয়া জামানতের চেয়ে বেশি —{' '}
                    {depUncovered.map((r, i) => (
                      <span key={r.key}>
                        {i > 0 ? '; ' : ''}<b>{r.shop}</b>: বকেয়া {money(r.due)}, {r.balance > 0 ? `জামানত ${money(r.balance)}` : 'জামানত নেই'}
                      </span>
                    ))}
                    । এই বকেয়া জামানত দিয়ে ঢাকা নেই।
                  </li>
                ) : dep.totals.due > 0 && (
                  <li>দোকানগুলোর মোট ভাড়া বকেয়া {money(dep.totals.due)} — সবগুলোই নিজ নিজ জামানতের ভেতরে বা চলতি এক মাসের।</li>
                )}
              </ol>
            </>
          )}

      {/* ---------------- খাতওয়ারি বিস্তারিত ---------------- */}
      {showDetail && (
        <>
          <div className="shop-page-title" style={annexDetail > 1 ? { marginTop: '14px' } : undefined}>
            সংযুক্তি-{U.bnDigits(annexDetail)} — খাতওয়ারি খরচের বিস্তারিত তালিকা ({range}) — মোট {U.bnDigits(detailCount)}টি এন্ট্রি
          </div>
          <table className="print-table tbl-ea tbl-ea-detail">
            <thead>
              <tr>
                <th style={{ width: '6%' }}>ক্রম</th>
                <th style={{ width: '14%', textAlign: 'left' }}>খতিয়ানের মাস</th>
                <th style={{ textAlign: 'left' }}>বিবরণ (খতিয়ানে যেমন লেখা)</th>
                <th style={{ width: '13%' }}>টাকা</th>
              </tr>
            </thead>
            {a.cats.map((c, ci) => (
              <tbody key={c.id}>
                <tr className="cat-row">
                  <td colSpan={3} style={{ textAlign: 'left' }}>
                    <i className="ea-dot" style={{ background: c.color }} />
                    {U.bnDigits(ci + 1)}. {c.label} — {U.bnDigits(c.items.length)}টি এন্ট্রি
                  </td>
                  <td style={{ textAlign: 'right' }}>{money(c.total)}</td>
                </tr>
                {c.items.map((it, i) => (
                  <tr key={i}>
                    <td style={{ textAlign: 'center' }}>{U.bnDigits(i + 1)}</td>
                    <td style={{ textAlign: 'left', whiteSpace: 'nowrap' }}>{mShort(it.month)}</td>
                    <td style={{ textAlign: 'left' }}>
                      {it.text}
                      {/* বেতনের উপ-লাইনে কেবল "JUNE-26 = ১২,০০০/-" জাতীয় লেখা থাকলে সারির শিরোনাম প্রসঙ্গ দেয় */}
                      {it.title && c.id === 'salary' && !/বেতন/.test(it.text) && <span className="ea-sub"> — {it.title}</span>}
                    </td>
                    <td style={{ textAlign: 'right' }}>{money(it.amount)}</td>
                  </tr>
                ))}
                {!c.items.length && (
                  <tr><td colSpan={4} style={{ textAlign: 'center', color: '#64748b' }}>এই সময়ে কোনো এন্ট্রি নেই</td></tr>
                )}
                {/* খাতের নিজের যোগফল — এন্ট্রিগুলোর ঠিক নিচে। এটি না থাকলে শেষ খাতের
                    এন্ট্রির পরেই সর্বমোটের সারি পড়ে, আর সেটিকেই ঐ খাতের মোট মনে হয় */}
                {c.items.length > 0 && (
                  <tr className="sub-row">
                    <td colSpan={3} style={{ textAlign: 'right' }}>
                      {U.bnDigits(ci + 1)}. {c.label} — {U.bnDigits(c.items.length)}টি এন্ট্রির মোট
                    </td>
                    <td style={{ textAlign: 'right' }}>{money(c.total)}</td>
                  </tr>
                )}
              </tbody>
            ))}
            <tbody>
              <tr className="total-row">
                <td colSpan={3} style={{ textAlign: 'right' }}>
                  সর্বমোট খরচ — {U.bnDigits(a.cats.length)}টি খাত, {U.bnDigits(detailCount)}টি এন্ট্রি
                </td>
                <td style={{ textAlign: 'right' }}>{money(a.opExpense)}</td>
              </tr>
            </tbody>
          </table>
        </>
      )}
        </div>
      )}
    </>
  );
}
