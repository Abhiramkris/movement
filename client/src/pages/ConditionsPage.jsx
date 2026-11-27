import React from 'react';
import { Link } from 'react-router-dom';
import { Activity, ShieldAlert, HeartPulse, UserCheck, Calendar, ArrowRight, CheckCircle2 } from 'lucide-react';

export default function ConditionsPage() {
  const conditions = [
    {
      category: "Neurological Conditions",
      items: [
        { name: "Stroke Rehabilitation", desc: "Regaining hemiparetic limb function, walking pattern retraining, and daily task independence." },
        { name: "Parkinson's Disease", desc: "Big movement strategies, postural stability exercises, and freezing of gait management." },
        { name: "Multiple Sclerosis (MS)", desc: "Energy conservation, strength maintenance, and balance training during remission phases." },
        { name: "Peripheral Neuropathy & Nerve Compression", desc: "Sensation retraining, balance compensation, and neurodynamic stretching." }
      ]
    },
    {
      category: "Orthopedic & Post-Surgical",
      items: [
        { name: "Total Knee Replacement (TKR)", desc: "Extension and flexion range recovery, swelling reduction, and quad reactivation." },
        { name: "Total Hip Replacement (THR)", desc: "Hip abductor strengthening, safe hip precautions, and normal gait restoration." },
        { name: "Spinal Decompression & Fusion", desc: "Gentle core activation, neural mobilization, and safe spinal mechanics." },
        { name: "Fracture Recovery & Post-Casting", desc: "Joint stiffness resolution, bone loading conditioning, and muscle rebuild." }
      ]
    },
    {
      category: "Musculoskeletal & Pain",
      items: [
        { name: "Sciatica & Disc Protrusion", desc: "Radicular pain decompression, nerve glides, and anti-inflammatory movement." },
        { name: "Lower Back Pain (Acute & Chronic)", desc: "Mechanical spinal mobilization, core retraining, and ergonomic modification." },
        { name: "Frozen Shoulder & Rotator Cuff", desc: "Glenohumeral joint mobilization, scapular stabilization, and pain-free reach." },
        { name: "Knee & Hip Osteoarthritis", desc: "Low-impact joint loading, surrounding muscle strengthening, and joint preservation." }
      ]
    },
    {
      category: "Elderly Care & General Mobility",
      items: [
        { name: "Recurrent Falls & Balance Deficits", desc: "Vestibular adaptation, dynamic balance challenges, and protective step retraining." },
        { name: "Reduced Mobility After Hospitalization", desc: "Deconditioning reversal, endurance building, and safe transfer training." },
        { name: "Post-COVID & Chronic Fatigue", desc: "Paced cardiovascular conditioning and gradual physical reconditioning." }
      ]
    }
  ];

  return (
    <div className="py-12 bg-slate-50 min-h-[calc(100vh-140px)] space-y-16">
      
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <span className="text-xs font-bold text-brand-blue uppercase tracking-widest bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
            Conditions We Treat
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-navy-900 font-heading">
            Specialized Care for Every Condition
          </h1>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            Our private home physiotherapy service addresses a wide array of neurological, orthopedic, musculoskeletal, and age-related physical limitations.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {conditions.map((grp, idx) => (
          <div key={idx} className="space-y-6">
            <h2 className="text-xl sm:text-2xl font-bold text-navy-900 font-heading border-b border-slate-200 pb-3 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-brand-blue"></span>
              {grp.category}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {grp.items.map((item, i) => (
                <div
                  key={i}
                  className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:border-brand-blue transition-all flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <h3 className="font-bold text-navy-900 text-base font-heading">
                      {item.name}
                    </h3>
                    <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                  <div className="pt-4 border-t border-slate-100 mt-4">
                    <Link
                      to="/checkslot"
                      className="text-brand-blue hover:text-blue-700 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <span>Book Assessment</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Booking CTA Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
        <div className="bg-navy-900 text-white rounded-3xl p-8 sm:p-12 text-center space-y-6 shadow-xl">
          <h2 className="text-2xl sm:text-3xl font-extrabold font-heading">
            Take the First Step Toward Functional Recovery
          </h2>
          <p className="text-slate-300 max-w-xl mx-auto text-sm">
            Contact us today to schedule your comprehensive home evaluation in Maidenhead, Windsor, or Reading.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-4">
            <Link
              to="/checkslot"
              className="btn-primary px-8 py-3.5 text-base"
            >
              <Calendar className="w-5 h-5" /> Book Consultation
            </Link>
            <Link
              to="/freecall"
              className="btn-secondary px-8 py-3.5 text-base text-navy-900"
            >
              Request Callback
            </Link>
          </div>
        </div>
      </section>

    </div>
  );
}
