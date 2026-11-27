import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, HelpCircle, Calendar, Phone } from 'lucide-react';

export default function FaqPage() {
  const [openIdx, setOpenIdx] = useState(0);

  const faqs = [
    {
      q: "Do I need a doctor's referral to book a home visit?",
      a: "No GP or consultant referral is required for private physiotherapy. You can self-refer directly by booking an appointment through our site or calling us. If you have post-operative discharge notes or surgical instructions, please have them ready during your first consultation."
    },
    {
      q: "What areas in Berkshire do you cover for home visits?",
      a: "We regularly provide home visits across Maidenhead, Windsor, Eton, Reading, and surrounding Berkshire communities. If you live slightly outside these areas (e.g. Slough, Ascot, Marlow), please contact us directly and we will accommodate based on route availability."
    },
    {
      q: "What should I expect during the initial home session?",
      a: "Your initial appointment lasts approximately 45 to 60 minutes. It begins with a comprehensive clinical history and discussion of your goals, followed by physical assessment (joint mobility, muscle strength, balance, reflexes, and functional movement like walking or stairs). Our physiotherapist will then commence targeted treatment and formulate your tailored recovery plan."
    },
    {
      q: "What equipment do you bring, and what do I need to prepare?",
      a: "Our specialist arrives with all necessary diagnostic and treatment tools, including therapeutic resistance bands, mobilsation tools, balance pads, and gait retraining accessories. All you need is a comfortable, well-lit space in your home (such as a living room or bedroom) and comfortable, loose-fitting clothing."
    },
    {
      q: "Can family members or carers be present during the appointment?",
      a: "Absolutely. In fact, we actively encourage family members and carers to attend, especially for neurological rehab, elderly mobility, or post-surgical recovery. We demonstrate safe transfer techniques and daily exercise assistance to empower your support network."
    },
    {
      q: "How does payment work for private home visits?",
      a: "Appointments can be arranged securely with transparent fee structures. We provide itemized receipts suitable for submitting to private healthcare cash-plan policies where applicable. Please reach out to our team if you have specific insurance questions."
    }
  ];

  return (
    <div className="py-12 bg-slate-50 min-h-[calc(100vh-140px)] space-y-16">
      <section className="max-w-4xl mx-auto px-4 sm:px-6">
        <div className="text-center space-y-3 mb-12">
          <span className="text-xs font-bold text-brand-blue uppercase tracking-widest bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
            Frequently Asked Questions
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-navy-900 font-heading">
            Everything You Need to Know
          </h1>
          <p className="text-slate-600 text-sm sm:text-base">
            Common questions regarding our home-visit physiotherapy service in Berkshire.
          </p>
        </div>

        <div className="space-y-4">
          {faqs.map((faq, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm transition-all"
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="w-full p-5 text-left flex items-center justify-between gap-4 font-bold text-navy-900 hover:text-brand-blue transition-colors font-heading text-base sm:text-lg"
                >
                  <span className="flex items-center gap-3">
                    <HelpCircle className="w-5 h-5 text-brand-blue flex-shrink-0" />
                    {faq.q}
                  </span>
                  <ChevronDown
                    className={`w-5 h-5 text-slate-400 flex-shrink-0 transition-transform ${
                      isOpen ? 'rotate-180 text-brand-blue' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 pt-1 text-slate-600 text-sm leading-relaxed border-t border-slate-100">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Further help */}
        <div className="mt-12 bg-white rounded-3xl p-8 border border-slate-200 shadow-sm text-center space-y-4">
          <h3 className="text-xl font-bold text-navy-900 font-heading">
            Still have questions?
          </h3>
          <p className="text-slate-600 text-sm max-w-md mx-auto">
            Speak directly with our specialist or schedule a free telephone consultation.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
            <Link to="/checkslot" className="btn-primary text-sm px-6 py-3">
              <Calendar className="w-4 h-4" /> Book Appointment
            </Link>
            <a href="tel:+447930167674" className="btn-secondary text-sm px-6 py-3">
              <Phone className="w-4 h-4 text-emerald-600" /> Call +44 07930167674
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
