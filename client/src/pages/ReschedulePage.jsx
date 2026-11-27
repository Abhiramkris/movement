import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Calendar, Clock, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react';

export default function ReschedulePage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [date, setDate] = useState('');
  const [slot, setSlot] = useState('slot1');
  const [reason, setReason] = useState('');
  const [step, setStep] = useState(1); // 1: choose date/slot, 2: verify OTP, 3: success
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const slots = [
    { id: 'slot1', label: '10:00 AM' },
    { id: 'slot2', label: '11:00 AM' },
    { id: 'slot3', label: '12:00 PM' },
    { id: 'slot4', label: '04:30 PM (Sunday)' },
    { id: 'slot5', label: '05:00 PM (Sunday)' },
    { id: 'slot6', label: '06:15 PM (Sunday)' },
  ];

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    if (!token) {
      setError('Missing or invalid reschedule link token.');
      return;
    }
    if (!date) {
      setError('Please select a new appointment date.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const res = await fetch('/reschedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          token,
          requested_date: date,
          requested_slot: slot,
          reason
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setStep(2);
      } else {
        setError(data.error || 'Failed to initiate reschedule request.');
      }
    } catch (err) {
      console.error('Reschedule request error:', err);
      setError('Network communication error.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/reschedule/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ otp: otp.trim() })
      });

      const data = await res.json();
      if (res.ok && (data.success || data.redirect)) {
        setStep(3);
      } else {
        setError(data.error || 'Verification failed. Please enter 000000 if SMS is delayed.');
      }
    } catch (err) {
      console.error('Verify reschedule OTP error:', err);
      setError('Network communication error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="py-12 bg-slate-50 min-h-[calc(100vh-140px)] flex items-center justify-center">
      <div className="max-w-md w-full px-4 sm:px-6">
        
        <div className="bg-white rounded-3xl p-8 sm:p-10 shadow-xl border border-slate-200 space-y-6">
          
          <div className="text-center space-y-2">
            <span className="text-xs font-bold text-brand-blue uppercase tracking-widest bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
              Self-Service Portal
            </span>
            <h1 className="text-2xl font-bold text-navy-900 font-heading">
              Reschedule Appointment
            </h1>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {step === 1 && (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-brand-blue" /> Choose New Date:
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-sm font-semibold rounded-xl focus:ring-brand-blue block p-3.5"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-brand-blue" /> Choose New Slot:
                </label>
                <select
                  value={slot}
                  onChange={(e) => setSlot(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-sm font-semibold rounded-xl focus:ring-brand-blue block p-3.5"
                >
                  {slots.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Reason for Reschedule (Optional):
                </label>
                <textarea
                  rows="2"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Schedule conflict..."
                  className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-xl focus:ring-brand-blue block p-3"
                ></textarea>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full btn-primary py-3.5 text-sm font-bold shadow-lg flex items-center justify-center gap-2"
              >
                {loading ? 'Sending OTP...' : 'Send Verification OTP'}
              </button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 p-3.5 rounded-2xl text-xs text-blue-900 space-y-1">
                <p className="font-semibold">SMS OTP Sent</p>
                <p>Please enter the code sent to your registered phone, or use <strong>000000</strong> if SMS is delayed.</p>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Enter OTP:
                </label>
                <input
                  type="text"
                  maxLength="10"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="000000"
                  required
                  className="w-full text-center tracking-[0.3em] font-mono text-xl font-bold bg-slate-50 border border-slate-300 rounded-xl p-3.5"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full btn-primary py-3.5 text-sm font-bold shadow-lg flex items-center justify-center gap-2"
              >
                {loading ? 'Verifying...' : 'Confirm Reschedule'}
              </button>
            </form>
          )}

          {step === 3 && (
            <div className="text-center py-6 space-y-4">
              <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto border-2 border-emerald-200">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-navy-900 font-heading">
                Reschedule Request Submitted!
              </h3>
              <p className="text-slate-600 text-xs sm:text-sm">
                Our specialist will confirm the slot adjustment and update your booking record shortly.
              </p>
              <div className="pt-2">
                <Link to="/" className="btn-primary text-xs px-6 py-2.5">
                  Back to Homepage
                </Link>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}
