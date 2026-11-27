import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Phone, Mail, UserCheck, MessageSquare, AlertCircle, CheckCircle2, ArrowRight } from 'lucide-react';

export default function FreeCallPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    question: ''
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/save-chat-query', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(formData)
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setSuccess(true);
      } else if (data.errors) {
        setError(data.errors.map(err => err.msg).join(', '));
      } else {
        setError(data.error || 'Failed to submit callback request. Please try calling directly.');
      }
    } catch (err) {
      console.error('Save chat query error:', err);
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
            <span className="text-xs font-bold text-brand-blue uppercase tracking-widest bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
              No Obligation
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900 font-heading">
              Request a Free Callback
            </h1>
            <p className="text-slate-600 text-sm max-w-md mx-auto">
              Discuss your mobility concerns, surgery recovery, or pain symptoms with our specialist before booking.
            </p>
          </div>

          {success ? (
            <div className="text-center py-8 space-y-4">
              <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto border-2 border-emerald-200">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-navy-900 font-heading">
                Callback Request Submitted!
              </h3>
              <p className="text-slate-600 text-sm max-w-sm mx-auto">
                Thank you, {formData.name}. Our team will review your details and contact you shortly.
              </p>
              <div className="pt-4">
                <Link to="/" className="btn-primary text-sm px-6 py-2.5">
                  Back to Homepage
                </Link>
              </div>
            </div>
          ) : (
            <>
              {error && (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-600" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1 flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-brand-blue" /> Your Full Name:
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="e.g. Eleanor Vance"
                    required
                    className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-sm font-semibold rounded-xl focus:ring-brand-blue focus:border-brand-blue block p-3.5"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1 flex items-center gap-1.5">
                      <Phone className="w-4 h-4 text-brand-blue" /> Phone Number:
                    </label>
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="+44 7930 167674"
                      required
                      className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-sm font-semibold rounded-xl focus:ring-brand-blue focus:border-brand-blue block p-3.5"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1 flex items-center gap-1.5">
                      <Mail className="w-4 h-4 text-brand-blue" /> Email:
                    </label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="eleanor@example.com"
                      required
                      className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-sm font-semibold rounded-xl focus:ring-brand-blue focus:border-brand-blue block p-3.5"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1 flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-brand-blue" /> Brief Description of Condition or Question:
                  </label>
                  <textarea
                    name="question"
                    rows="3"
                    value={formData.question}
                    onChange={handleChange}
                    placeholder="e.g. My father recently had a stroke and needs home gait and balance retraining in Windsor..."
                    required
                    className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-sm font-semibold rounded-xl focus:ring-brand-blue focus:border-brand-blue block p-3.5"
                  ></textarea>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full btn-primary py-3.5 text-base font-bold shadow-lg flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {loading ? (
                      <span>Sending Request...</span>
                    ) : (
                      <>
                        <span>Submit Free Callback Request</span>
                        <ArrowRight className="w-5 h-5" />
                      </>
                    )}
                  </button>
                </div>
              </form>

              <div className="text-center pt-2 text-xs text-slate-500">
                Or call us directly now on{' '}
                <a href="tel:+447930167674" className="font-bold text-brand-blue hover:underline">
                  +44 07930167674
                </a>
              </div>
            </>
          )}

        </div>

      </div>
    </div>
  );
}
