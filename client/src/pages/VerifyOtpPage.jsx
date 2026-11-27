import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ShieldCheck, AlertCircle, ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react';

export default function VerifyOtpPage() {
  const navigate = useNavigate();
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanOtp = otp.trim();
    if (!cleanOtp) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/verify-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({ otp: cleanOtp })
      });

      const data = await res.json();

      if (res.ok && data.redirect) {
        navigate(data.redirect);
      } else if (data.error) {
        setError(data.error);
      } else {
        setError('Verification failed. If SMS is delayed, please enter 000000 to proceed.');
      }
    } catch (err) {
      console.error('Verify OTP error:', err);
      setError('Network communication error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleUseFallback = () => {
    setOtp('000000');
  };

  return (
    <div className="py-16 bg-slate-50 min-h-[calc(100vh-140px)] flex items-center justify-center">
      <div className="max-w-md w-full px-4 sm:px-6">
        
        <div className="bg-white rounded-3xl p-8 sm:p-10 shadow-xl border border-slate-200 space-y-6">
          
          <div className="text-center space-y-2">
            <div className="w-14 h-14 bg-blue-50 text-brand-blue rounded-2xl flex items-center justify-center mx-auto border border-blue-100 shadow-sm">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold text-navy-900 font-heading">
              Verify Your Phone
            </h1>
            <p className="text-slate-600 text-xs sm:text-sm">
              We have dispatched an SMS verification code to your phone to confirm your appointment reservation.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Fallback Notice */}
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-amber-950">
              <CheckCircle2 className="w-4 h-4 text-amber-600" />
              <span>SMS Delayed or Testing?</span>
            </div>
            <p className="leading-relaxed">
              If SMS is delayed or Twilio service is undergoing maintenance, you can enter <strong className="font-mono text-amber-950 bg-amber-100 px-1 py-0.5 rounded">000000</strong> to verify immediately.
            </p>
            <button
              type="button"
              onClick={handleUseFallback}
              className="text-amber-800 underline font-semibold hover:text-amber-950 inline-block text-[11px]"
            >
              Fill 000000 automatically
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                6-Digit Verification Code:
              </label>
              <input
                type="text"
                maxLength="10"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="000000"
                autoFocus
                required
                className="w-full text-center tracking-[0.4em] font-mono text-2xl font-bold bg-slate-50 border border-slate-300 text-slate-900 rounded-2xl focus:ring-brand-blue focus:border-brand-blue block p-4"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full btn-primary py-3.5 text-base font-bold shadow-lg flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading ? (
                <span>Verifying...</span>
              ) : (
                <>
                  <span>Verify & Enter Patient Details</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>

          <div className="text-center pt-2">
            <Link
              to="/checkslot"
              className="text-xs text-slate-500 hover:text-navy-900 inline-flex items-center gap-1 font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Back to slot selection
            </Link>
          </div>

        </div>

      </div>
    </div>
  );
}
