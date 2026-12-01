import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import * as U from '../utils/format';
import * as Calc from '../utils/calc';
import { Settings, Download, Upload, AlertTriangle, Save, RefreshCw, Eye, Plus, Trash2 } from 'lucide-react';

export function SettingsBackupView() {
  const { data, updateSettings, exportBackupJson, importBackupJson, resetToDefault } = useData();
  const { isReadOnly } = useAuth();

  const [settingsForm, setSettingsForm] = useState({
    societyName: data.settings.societyName || '',
    committeeName: data.settings.committeeName || '',
    monthlyRate: data.settings.monthlyRate || 1500,
    startMonth: data.settings.startMonth || '2024-08'
  });

  // সার্ভিস চার্জের হার — কোন মাস থেকে কত। সভার সিদ্ধান্তে হার বদলালে এখানে
  // নতুন সারি যোগ করলেই সেই মাস থেকে সবার ধার্য নতুন হারে হিসাব হয়; আগের
  // মাসগুলোর ধার্য ও বকেয়া অপরিবর্তিত থাকে।
  const [rateRows, setRateRows] = useState(() =>
    Calc.rateHistory(data.settings).map((h) => ({ fromMonth: h.fromMonth, rate: String(h.rate), note: h.note }))
  );
  const [rateError, setRateError] = useState('');
  const setRateRow = (i, patch) => {
    setRateRows((rows) => rows.map((r, x) => (x === i ? { ...r, ...patch } : r)));
    setRateError('');
  };
  const addRateRow = () => {
    setRateRows((rows) => [...rows, { fromMonth: U.currentMonth(), rate: '', note: '' }]);
    setRateError('');
  };
  const removeRateRow = (i) => {
    setRateRows((rows) => rows.filter((_, x) => x !== i));
    setRateError('');
  };
  // চলতি মাসে কোন হার পড়বে — সেভের আগেই দেখে নেওয়ার জন্য
  const rateNow = (() => {
    const valid = rateRows
      .filter((r) => /^\d{4}-\d{2}$/.test(r.fromMonth) && Number(r.rate) > 0)
      .sort((a, b) => U.monthIndex(a.fromMonth) - U.monthIndex(b.fromMonth));
    let rate = valid.length ? 0 : Number(settingsForm.monthlyRate) || 0;
    valid.forEach((r) => {
      if (U.monthIndex(r.fromMonth) <= U.monthIndex(U.currentMonth())) rate = Number(r.rate);
    });
    return rate;
  })();

  const handleSaveSettings = (e) => {
    e.preventDefault();
    if (isReadOnly) return;
    if (rateRows.some((r) => !/^\d{4}-\d{2}$/.test(r.fromMonth))) {
      setRateError('হারের প্রতিটি সারিতে "কোন মাস থেকে" বাছুন।');
      return;
    }
    if (rateRows.some((r) => !(Number(r.rate) > 0))) {
      setRateError('হারের প্রতিটি সারিতে টাকার অঙ্ক লিখুন (০ এর বেশি)।');
      return;
    }
    if (new Set(rateRows.map((r) => r.fromMonth)).size !== rateRows.length) {
      setRateError('একই মাস দুই সারিতে আছে — একটি রাখুন।');
      return;
    }
    const history = rateRows
      .slice()
      .sort((a, b) => U.monthIndex(a.fromMonth) - U.monthIndex(b.fromMonth))
      .map((r) => {
        const row = { fromMonth: r.fromMonth, rate: Number(r.rate) };
        if ((r.note || '').trim()) row.note = r.note.trim();
        return row;
      });
    setRateError('');
    updateSettings({
      societyName: settingsForm.societyName,
      committeeName: settingsForm.committeeName,
      // ছকে সারি থাকলে ভিত্তি-হার = প্রথম সারির হার (ছকের আগের মাস থাকলে সেখানে লাগে)
      monthlyRate: history.length ? history[0].rate : Number(settingsForm.monthlyRate),
      rateHistory: history,
      startMonth: settingsForm.startMonth
    });
  };

  const handleFileUpload = (e) => {
    if (isReadOnly) return;
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        importBackupJson(parsed);
      } catch (err) {
        alert('ভুল ফাইল ফরম্যাট! সঠিক JSON ফাইল আপলোড করুন।');
      }
    };
    reader.readAsText(file);
    e.target.value = null;
  };

  return (
    <div className="page-body">
      {isReadOnly && (
        <div
          style={{
            padding: '14px 18px',
            background: '#ecfdf5',
            border: '1px solid #a7f3d0',
            borderRadius: 'var(--radius-md)',
            marginBottom: '20px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            color: '#065f46',
            fontSize: '13px',
            fontWeight: 600
          }}
        >
          <Eye size={18} />
          <span>আপনি ভিউ মুডে (View-Only) যুক্ত আছেন। সেটিংস পরিবর্তন বা ডেটা সম্পাদনার জন্য অ্যাডমিন অ্যাকাউন্ট (nitish) দিয়ে লগইন করুন।</span>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: '20px' }}>
        {/* General Settings */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <Settings size={18} color="var(--primary)" />
              <span>সাধারণ সেটিংস ও তথ্যাবলী</span>
            </div>
          </div>
          <div className="card-body">
            <form onSubmit={handleSaveSettings}>
              <div className="form-group">
                <label className="form-label">সমিতির নাম:</label>
                <input
                  type="text"
                  disabled={isReadOnly}
                  className="form-input"
                  style={{ background: isReadOnly ? '#f8fafc' : '#fff' }}
                  value={settingsForm.societyName}
                  onChange={(e) => setSettingsForm({ ...settingsForm, societyName: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">কমিটির নাম:</label>
                <input
                  type="text"
                  disabled={isReadOnly}
                  className="form-input"
                  style={{ background: isReadOnly ? '#f8fafc' : '#fff' }}
                  value={settingsForm.committeeName}
                  onChange={(e) => setSettingsForm({ ...settingsForm, committeeName: e.target.value })}
                  required
                />
              </div>

              {/* হারের ছকে কোনো সারি না থাকলেই কেবল এই একক হার কাজ করে */}
              {rateRows.length === 0 && (
              <div className="form-group">
                <label className="form-label">ডিফল্ট মাসিক সার্ভিস চার্জ (টাকা):</label>
                <input
                  type="number"
                  disabled={isReadOnly}
                  className="form-input"
                  style={{ background: isReadOnly ? '#f8fafc' : '#fff' }}
                  value={settingsForm.monthlyRate}
                  onChange={(e) => setSettingsForm({ ...settingsForm, monthlyRate: e.target.value })}
                  required
                />
              </div>
              )}

              <div className="form-group">
                <label className="form-label">মাসিক সার্ভিস চার্জের হার — কোন মাস থেকে কত:</label>
                <div className="rate-history">
                  {rateRows.map((r, i) => (
                    <div className="rh-row" key={i}>
                      <input
                        type="month"
                        disabled={isReadOnly}
                        className="form-input rh-month"
                        value={r.fromMonth}
                        onChange={(e) => setRateRow(i, { fromMonth: e.target.value })}
                        title="কোন মাস থেকে এই হার"
                      />
                      <span className="rh-sep">হতে</span>
                      <input
                        type="number"
                        min="0"
                        disabled={isReadOnly}
                        className="form-input rh-rate"
                        placeholder="টাকা"
                        value={r.rate}
                        onChange={(e) => setRateRow(i, { rate: e.target.value })}
                        title="মাসিক সার্ভিস চার্জ (টাকা)"
                      />
                      <input
                        type="text"
                        disabled={isReadOnly}
                        className="form-input rh-note"
                        placeholder="মন্তব্য (যেমন কোন সভার সিদ্ধান্ত)"
                        value={r.note || ''}
                        onChange={(e) => setRateRow(i, { note: e.target.value })}
                      />
                      {!isReadOnly && (
                        <button type="button" className="btn-icon" style={{ color: '#dc2626' }}
                          title="এই সারি বাদ দিন" onClick={() => removeRateRow(i)}>
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  ))}
                  {!isReadOnly && (
                    <button type="button" className="btn btn-outline btn-sm" onClick={addRateRow}>
                      <Plus size={14} /> নতুন হার যোগ করুন
                    </button>
                  )}
                </div>
                <span style={{ fontSize: '11px', color: '#64748b', display: 'block', marginTop: '6px' }}>
                  হার বদলালে পুরোনো সারি না বদলে নিচে নতুন সারি যোগ করুন — সেই মাস থেকে সবার ধার্য নতুন হারে হবে,
                  আগের মাসগুলোর হিসাব যেমন আছে তেমনই থাকবে। চলতি মাসে ({U.monthLabel(U.currentMonth())}) প্রযোজ্য হার:{' '}
                  <b>{U.bnTaka(rateNow)}</b>। "সেটিংস সংরক্ষণ করুন" চাপলে তবেই কার্যকর হয়।
                </span>
                {rateError && <div className="form-error" style={{ marginTop: '6px' }}>{rateError}</div>}
              </div>

              <div className="form-group">
                <label className="form-label">সার্ভিস চার্জ শুরুর মাস:</label>
                <input
                  type="text"
                  disabled={isReadOnly}
                  className="form-input"
                  style={{ background: isReadOnly ? '#f8fafc' : '#fff' }}
                  value={settingsForm.startMonth}
                  onChange={(e) => setSettingsForm({ ...settingsForm, startMonth: e.target.value })}
                  required
                />
                <span style={{ fontSize: '11px', color: '#64748b' }}>ডিফল্ট ফরম্যাট: 2024-08 (আগস্ট ২০২৪)</span>
              </div>

              {!isReadOnly && (
                <button type="submit" className="btn btn-primary" style={{ marginTop: '10px' }}>
                  <Save size={16} />
                  <span>সেটিংস সংরক্ষণ করুন</span>
                </button>
              )}
            </form>
          </div>
        </div>

        {/* Backup and Restore */}
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <Download size={18} color="var(--primary)" />
              <span>ডেটা ব্যাকআপ ও রিস্টোর</span>
            </div>
          </div>
          <div className="card-body">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {!isReadOnly ? (
                <div
                  style={{
                    padding: '16px',
                    background: '#f0f9ff',
                    border: '1px solid #bae6fd',
                    borderRadius: 'var(--radius-md)'
                  }}
                >
                  <h4 style={{ fontSize: '13.5px', fontWeight: 700, color: '#0369a1', marginBottom: '6px' }}>
                    ১. ব্যাকআপ ডাউনলোড (Export)
                  </h4>
                  <p style={{ fontSize: '11.5px', color: '#64748b', marginBottom: '12px' }}>
                    সম্পূর্ণ ডেটাবেজের একটি `.json` কপি নিজের কম্পিউটার বা মোবাইলে সেভ করুন।
                  </p>
                  <button onClick={exportBackupJson} className="btn btn-primary btn-sm">
                    <Download size={15} />
                    <span>ব্যাকআপ JSON ডাউনলোড করুন</span>
                  </button>
                </div>
              ) : (
                <div
                  style={{
                    padding: '16px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: 'var(--radius-md)',
                    color: '#64748b',
                    fontSize: '12px'
                  }}
                >
                  🔒 <b>ডেটা ডাউনলোড সংরক্ষিত:</b> ভিউ মুডে ডেটাবেজ ডাউনলোড বা ব্যাকআপ সুবিধা নিষ্ক্রিয় রয়েছে। ডেটা এক্সপোর্ট করতে অ্যাডমিন অ্যাকাউন্ট ব্যবহার করুন।
                </div>
              )}

              {!isReadOnly && (
                <>
                  <div
                    style={{
                      padding: '16px',
                      background: '#f8fafc',
                      border: '1px solid #cbd5e1',
                      borderRadius: 'var(--radius-md)'
                    }}
                  >
                    <h4 style={{ fontSize: '13.5px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                      ২. ব্যাকআপ রিস্টোর (Import)
                    </h4>
                    <p style={{ fontSize: '11.5px', color: '#64748b', marginBottom: '12px' }}>
                      পূর্বে ডাউনলোড করা ব্যাকআপ JSON ফাইল আপলোড করে ডেটা ফিরিয়ে আনুন।
                    </p>
                    <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', display: 'inline-flex' }}>
                      <Upload size={15} />
                      <span>ব্যাকআপ ফাইল আপলোড করুন</span>
                      <input
                        type="file"
                        accept=".json"
                        style={{ display: 'none' }}
                        onChange={handleFileUpload}
                      />
                    </label>
                  </div>

                  <div
                    style={{
                      padding: '16px',
                      background: '#fef2f2',
                      border: '1px solid #fecaca',
                      borderRadius: 'var(--radius-md)',
                      marginTop: '10px'
                    }}
                  >
                    <h4 style={{ fontSize: '13.5px', fontWeight: 700, color: '#991b1b', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <AlertTriangle size={16} /> ডেটা রিসেট (Reset to Initial Seed)
                    </h4>
                    <p style={{ fontSize: '11.5px', color: '#7f1d1d', marginBottom: '12px' }}>
                      সফটওয়্যারটিকে মূল ২১৬টি পেমেন্ট রেকর্ডযুক্ত আদি অবস্থায় ফিরিয়ে নিতে চান?
                    </p>
                    <button
                      onClick={() => {
                        if (window.confirm('আপনি কি নিশ্চিত যে ডেটাবেজ রিসেট করতে চান?')) {
                          resetToDefault();
                        }
                      }}
                      className="btn btn-outline btn-sm"
                      style={{ borderColor: '#ef4444', color: '#ef4444' }}
                    >
                      <RefreshCw size={14} />
                      <span>ডিফল্ট ডেটায় রিসেট করুন</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
