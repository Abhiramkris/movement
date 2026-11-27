import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Calendar as CalendarIcon, Clock, MapPin, Phone, ShieldCheck, AlertCircle, ArrowRight, Check } from 'lucide-react';

export default function CheckSlotPage() {
  const navigate = useNavigate();

  // Generate next 10 days for date selector
  const [dateList, setDateList] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Maidenhead');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const list = [];
    for (let i = 0; i < 10; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const iso = d.toISOString().split('T')[0];
      const dayNum = d.getDate();
      const weekday = d.toLocaleDateString('en-US', { weekday: 'short' });
      const month = d.toLocaleDateString('en-US', { month: 'short' });
      list.push({ iso, dayNum, weekday, month, isSunday: d.getDay() === 0 });
    }
    setDateList(list);
    if (list.length > 0) {
      setSelectedDate(list[0].iso);
    }
  }, []);

  const isSunday = () => {
    if (!selectedDate) return false;
    const d = new Date(selectedDate);
    return d.getDay() === 0;
  };

  const slots = [
    { id: 'slot1', label: '10:00 AM', period: 'Morning' },
    { id: 'slot2', label: '11:00 AM', period: 'Morning' },
    { id: 'slot3', label: '12:00 PM', period: 'Midday' },
    ...(isSunday()
      ? [
          { id: 'slot4', label: '04:30 PM', period: 'Afternoon' },
          { id: 'slot5', label: '05:00 PM', period: 'Afternoon' },
          { id: 'slot6', label: '06:15 PM', period: 'Evening' },
        ]
      : []),
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!selectedDate) {
      setError('Please choose an appointment date.');
      return;
    }
    if (!selectedSlot) {
      setError('Please select an available appointment time slot.');
      return;
    }
    if (!phone || phone.trim().length < 8) {
      setError('Please enter a valid mobile number for verification.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/checkslot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          date: selectedDate,
          slot: selectedSlot,
          phone: phone.trim(),
          city
        })
      });

      const data = await res.json();

      if (res.ok && data.redirect) {
        navigate(data.redirect);
      } else if (data.error) {
        setError(data.error);
      } else if (data.errors) {
        setError(data.errors.map(err => err.msg).join(', '));
      } else {
        setError('Unable to reserve slot. Please select another time or call directly.');
      }
    } catch (err) {
      console.error('Check slot request error:', err);
      setError('Network communication error. Please try again or call us at +44 07930167674.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="py-12 bg-slate-50 min-h-[calc(100vh-140px)]">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        
        {/* Header */}
        <div className="text-center mb-8 space-y-2">
          <span className="text-xs font-bold text-brand-blue uppercase tracking-widest bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
            Home Consultation
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900 font-heading">
            Check Availability & Book Slot
          </h1>
          <p className="text-slate-600 text-sm max-w-lg mx-auto">
            Choose your preferred date and time for our specialist to visit your home in Maidenhead, Windsor, or Reading.
          </p>
        </div>

        {/* Card Form */}
        <div className="bg-white rounded-3xl p-6 sm:p-10 shadow-lg border border-slate-200">
          
          {error && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-3">
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8">
            
            {/* 1. Date Selector Strip */}
            <div>
              <label className="block text-sm font-bold text-navy-900 mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <CalendarIcon className="w-4 h-4 text-brand-blue" /> 1. Select Date
                </span>
                <span className="text-xs text-slate-500 font-normal">Next 10 days</span>
              </label>

              <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 overflow-x-auto pb-2">
                {dateList.map((d) => {
                  const active = selectedDate === d.iso;
                  return (
                    <button
                      type="button"
                      key={d.iso}
                      onClick={() => {
                        setSelectedDate(d.iso);
                        setSelectedSlot(''); // reset slot on date change
                      }}
                      className={`flex flex-col items-center justify-center py-2.5 px-1 rounded-xl border text-center transition-all ${
                        active
                          ? 'bg-navy-900 text-white border-navy-900 shadow-md font-bold'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                      }`}
                    >
                      <span className={`text-[10px] uppercase tracking-wider ${active ? 'text-sky-300' : 'text-slate-500'}`}>
                        {d.weekday}
                      </span>
                      <span className="text-base font-extrabold my-0.5">
                        {d.dayNum}
                      </span>
                      <span className={`text-[10px] ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                        {d.month}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Custom Date Input for fallback */}
              <div className="mt-2 text-right">
                <label className="text-xs text-slate-500 cursor-pointer inline-flex items-center gap-1">
                  <span>Custom date:</span>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => {
                      setSelectedDate(e.target.value);
                      setSelectedSlot('');
                    }}
                    className="text-xs border border-slate-300 rounded px-2 py-0.5 bg-white text-slate-700"
                  />
                </label>
              </div>
            </div>

            {/* 2. City Selection */}
            <div>
              <label className="block text-sm font-bold text-navy-900 mb-2 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-brand-blue" /> 2. Home Visit Location
              </label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-sm font-semibold rounded-xl focus:ring-brand-blue focus:border-brand-blue block p-3.5"
              >
                <option value="Maidenhead">Maidenhead & Surrounding Area</option>
                <option value="Windsor">Windsor & Eton</option>
                <option value="Reading">Reading & Central Berkshire</option>
              </select>
            </div>

            {/* 3. Slot Selector Cards */}
            <div>
              <label className="block text-sm font-bold text-navy-900 mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-brand-blue" /> 3. Select Time Slot
                </span>
                {isSunday() && (
                  <span className="text-xs text-emerald-600 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    Sunday Extended Slots Available
                  </span>
                )}
              </label>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {slots.map((s) => {
                  const active = selectedSlot === s.id;
                  return (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => setSelectedSlot(s.id)}
                      className={`p-3.5 rounded-xl border text-center transition-all flex flex-col items-center justify-center gap-1 ${
                        active
                          ? 'bg-brand-blue text-white border-brand-blue shadow-md font-bold'
                          : 'bg-white text-slate-800 border-slate-200 hover:border-brand-blue hover:bg-blue-50/40'
                      }`}
                    >
                      <span className="text-sm font-extrabold tracking-tight">{s.label}</span>
                      <span className={`text-[11px] font-medium ${active ? 'text-blue-100' : 'text-slate-500'}`}>
                        {s.period} Visit
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Phone Input */}
            <div>
              <label className="block text-sm font-bold text-navy-900 mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Phone className="w-4 h-4 text-brand-blue" /> 4. Mobile Number
                </span>
                <span className="text-xs text-slate-500">For SMS verification</span>
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+44 7930 167674 or 07930167674"
                required
                className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-sm font-semibold rounded-xl focus:ring-brand-blue focus:border-brand-blue block p-3.5"
              />
              <p className="text-xs text-slate-500 mt-1.5 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                Your contact details are strictly kept confidential for medical appointment coordination.
              </p>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full btn-primary py-4 text-base font-bold shadow-xl flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? (
                  <span>Checking Availability...</span>
                ) : (
                  <>
                    <span>Proceed to Verification</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
            </div>

          </form>

          {/* Direct Help */}
          <div className="mt-8 pt-6 border-t border-slate-100 text-center text-xs text-slate-500">
            Prefer booking over the phone? Call our specialist directly at{' '}
            <a href="tel:+447930167674" className="font-bold text-brand-blue hover:underline">
              +44 07930167674
            </a>
          </div>

        </div>

      </div>
    </div>
  );
}
