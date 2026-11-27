import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { UserCheck, MapPin, Mail, AlertCircle, ArrowRight, ShieldCheck, Heart } from 'lucide-react';

export default function AddAppointmentPage() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    email: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.name.trim() || !formData.address.trim() || !formData.email.trim()) {
      setError('Please fill in all required fields.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/add-appointment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(formData)
      });

      const data = await res.json();

      if (res.ok && data.redirect) {
        navigate(data.redirect);
      } else if (data.error) {
        setError(data.error);
      } else if (data.errors) {
        setError(data.errors.map(err => err.msg).join(', '));
      } else {
        setError('Failed to confirm appointment. Please check your session or try again.');
      }
    } catch (err) {
      console.error('Add appointment error:', err);
      setError('Network communication error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="py-12 bg-slate-50 min-h-[calc(100vh-140px)] flex items-center justify-center">
      <div className="max-w-xl w-full px-4 sm:px-6">
        
        <div className="bg-white rounded-3xl p-8 sm:p-10 shadow-xl border border-slate-200 space-y-6">
          
          <div className="text-center space-y-2">
            <span className="text-xs font-bold text-emerald-600 uppercase tracking-widest bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100">
              Phone Verified Successfully
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900 font-heading">
              Patient & Visit Details
            </h1>
            <p className="text-slate-600 text-sm">
              Please provide your address so our specialist can arrive prepared for your home consultation.
            </p>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-bold text-navy-900 mb-1.5 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-brand-blue" /> Full Name:
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="e.g. John Smith"
                required
                className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-sm font-semibold rounded-xl focus:ring-brand-blue focus:border-brand-blue block p-3.5"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-navy-900 mb-1.5 flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-brand-blue" /> Email Address:
              </label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="john.smith@example.com"
                required
                className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-sm font-semibold rounded-xl focus:ring-brand-blue focus:border-brand-blue block p-3.5"
              />
              <p className="text-xs text-slate-500 mt-1">
                We'll email your booking confirmation and preparation instructions here.
              </p>
            </div>

            <div>
              <label className="block text-sm font-bold text-navy-900 mb-1.5 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-brand-blue" /> Home Address & Postcode:
              </label>
              <textarea
                name="address"
                rows="3"
                value={formData.address}
                onChange={handleChange}
                placeholder="House name/number, street name, town, and postcode (e.g. SL6 1XX)"
                required
                className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-sm font-semibold rounded-xl focus:ring-brand-blue focus:border-brand-blue block p-3.5"
              ></textarea>
            </div>

            <div className="pt-3">
              <button
                type="submit"
                disabled={loading}
                className="w-full btn-primary py-4 text-base font-bold shadow-xl flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? (
                  <span>Securing Appointment...</span>
                ) : (
                  <>
                    <span>Confirm Home Visit Appointment</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-xs text-slate-500 text-center">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Strict medical confidentiality & GDPR compliance observed.</span>
          </div>

        </div>

      </div>
    </div>
  );
}
