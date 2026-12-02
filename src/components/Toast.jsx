import React, { useEffect } from 'react';
import { useData } from '../context/DataContext';
import { CheckCircle2, AlertCircle, AlertTriangle } from 'lucide-react';

// ---------------------------------------------------------------------------
//  নিশ্চিতকরণ পপ-আপ
//
//  আগে এটি পর্দার নিচ-ডানে ছোট টোস্ট ছিল — চোখ এড়িয়ে যেত। এখন পর্দার
//  মাঝখানে কার্ড হয়ে আসে: রঙিন আইকন, শিরোনাম, বার্তা ও "ঠিক আছে" বোতাম।
//
//  বন্ধ হয় তিনভাবে — "ঠিক আছে" চাপলে, পর্দার যেকোনো জায়গায় ক্লিক করলে,
//  আর কিছু না করলে কয়েক সেকেন্ড পর নিজে থেকেই (DataContext-এর টাইমার)।
//  ফলে পরপর অনেক এন্ট্রি দেওয়ার সময় প্রতিবার ক্লিক করা বাধ্যতামূলক নয়।
//
//  বিস্তারিতসহ পপ-আপ (sticky, যেমন জমার রশিদ) আলাদা: পড়তে সময় লাগে বলে
//  নিজে থেকে মিলিয়ে যায় না — "ঠিক আছে" চাপলে, Enter/Esc চাপলে বা কার্ডের
//  বাইরে ক্লিক করলে বন্ধ হয়। কার্ডের ভেতরে ক্লিক করলে (লেখা বাছাই) বন্ধ হয় না।
// ---------------------------------------------------------------------------

const KIND = {
  success: { Icon: CheckCircle2, title: 'সফল হয়েছে' },
  error: { Icon: AlertCircle, title: 'সমস্যা হয়েছে' },
  warning: { Icon: AlertTriangle, title: 'সতর্কতা' },
};

export function ToastContainer() {
  const { toasts, removeToast } = useData();
  const open = toasts.length > 0;

  // Esc = সব পপ-আপ বন্ধ (Enter কাজ করে "ঠিক আছে" বোতামে ফোকাস থাকায়)
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') toasts.forEach((t) => removeToast(t.id));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!open) return null;

  const closeAll = () => toasts.forEach((t) => removeToast(t.id));

  return (
    <div className="toast-overlay no-print" onClick={closeAll} role="presentation">
      {toasts.map((t) => {
        const kind = KIND[t.type] || KIND.success;
        const { Icon } = kind;
        const title = t.title || kind.title;
        const details = Array.isArray(t.details) ? t.details : [];
        return (
          <div
            key={t.id}
            className={`toast-card ${t.type || 'success'}${details.length ? ' has-details' : ''}`}
            role="alertdialog"
            aria-label={title}
            onClick={t.sticky ? (e) => e.stopPropagation() : undefined}
          >
            <div className="toast-icon">
              <Icon size={32} strokeWidth={2.2} />
            </div>
            <div className="toast-title">{title}</div>
            {t.message && <div className="toast-msg">{t.message}</div>}
            {details.length > 0 && (
              <dl className="toast-details">
                {details.map((d, i) => (
                  <div key={i} className="row">
                    <dt>{d.label}</dt>
                    <dd className={d.tone ? `is-${d.tone}` : undefined}>{d.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {/* sticky পপ-আপে বোতামে ফোকাস — Enter চাপলেই বন্ধ, মাউস লাগে না।
                সাধারণ পপ-আপে নয়: সেগুলো নিজে মিলিয়ে যায়, ফোকাস টানলে চলতি
                ঘরে লেখা থেমে যেত। */}
            <button
              type="button"
              className="toast-ok"
              autoFocus={t.sticky}
              onClick={() => removeToast(t.id)}
            >
              ঠিক আছে
            </button>
          </div>
        );
      })}
    </div>
  );
}
