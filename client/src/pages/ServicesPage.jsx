import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Activity, HeartPulse, ShieldCheck, Sparkles, UserCheck, 
  ArrowRight, Calendar, CheckCircle2, MapPin, Phone
} from 'lucide-react';

export default function ServicesPage() {
  const clinicalServices = [
    {
      id: "neuro",
      title: "Neurological Physiotherapy",
      tagline: "Motor retraining & neuroplasticity for brain and nerve recovery",
      desc: "Comprehensive rehabilitation for individuals recovering from strokes, living with Parkinson's disease, Multiple Sclerosis (MS), motor neurone disease, and nerve injuries.",
      treatments: [
        "Upper and lower limb motor control retraining",
        "Gait re-education and walking aid selection",
        "Spasticity and muscle tone management",
        "Transfer and bed mobility independence"
      ],
      icon: Activity,
      color: "bg-blue-50 text-brand-blue border-blue-200"
    },
    {
      id: "post-op",
      title: "Post-Operative Orthopedic Rehabilitation",
      tagline: "Restore joint range, prevent stiffness, and rebuild confidence",
      desc: "Structured home rehab following total hip replacements (THR), total knee replacements (TKR), spinal decompression, shoulder rotator cuff repairs, and fracture immobilizations.",
      treatments: [
        "Early stage joint mobilization and swelling control",
        "Progressive quad, glute, and core strengthening",
        "Stair climbing and indoor/outdoor mobility training",
        "Scar tissue mobilization and home exercise prescription"
      ],
      icon: HeartPulse,
      color: "bg-emerald-50 text-emerald-600 border-emerald-200"
    },
    {
      id: "elderly-mobility",
      title: "Elderly Mobility & Falls Prevention",
      tagline: "Preserving independence and confidence in daily home routines",
      desc: "Targeted balance retraining and vestibular conditioning designed to reduce fall risk, improve endurance, and keep older adults safe, active, and independent in their own homes.",
      treatments: [
        "Berg balance and Timed Up & Go (TUG) assessments",
        "Home hazard identification and environmental safety checks",
        "Static and dynamic balance exercise progressions",
        "Confidence restoration after a traumatic fall"
      ],
      icon: ShieldCheck,
      color: "bg-amber-50 text-amber-600 border-amber-200"
    },
    {
      id: "musculoskeletal",
      title: "Musculoskeletal & Spinal Pain Relief",
      tagline: "Relieve acute and chronic back, neck, and joint discomfort",
      desc: "Evidence-based therapy for lower back pain, sciatica, disc herniations, neck tension, shoulder impingements, hip bursitis, and osteoarthritis flare-ups.",
      treatments: [
        "Hands-on joint mobilization and soft-tissue release",
        "Neurodynamic nerve glides for sciatica relief",
        "Posture and ergonomic advice for home desk setups",
        "Long-term core and postural strengthening routines"
      ],
      icon: Sparkles,
      color: "bg-indigo-50 text-indigo-600 border-indigo-200"
    }
  ];

  return (
    <div className="py-12 bg-slate-50 min-h-[calc(100vh-140px)] space-y-16">
      
      {/* Header Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <span className="text-xs font-bold text-brand-blue uppercase tracking-widest bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
            Clinical Care Spectrum
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-navy-900 font-heading">
            Specialized Home-Visit Physiotherapy
          </h1>
          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            Delivering thorough clinical assessments, evidence-based manual therapy, and bespoke exercise programs directly to your living room in Maidenhead, Windsor & Reading.
          </p>
        </div>
      </section>

      {/* Services Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {clinicalServices.map((service) => {
            const Icon = service.icon;
            return (
              <div
                key={service.id}
                className="bg-white rounded-3xl p-8 border border-slate-200 shadow-sm hover:shadow-lg transition-all space-y-6 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex items-center space-x-4">
                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center border ${service.color} shadow-sm`}>
                      <Icon className="w-7 h-7" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-navy-900 font-heading">
                        {service.title}
                      </h3>
                      <p className="text-xs font-semibold text-brand-blue">
                        {service.tagline}
                      </p>
                    </div>
                  </div>

                  <p className="text-slate-600 text-sm leading-relaxed">
                    {service.desc}
                  </p>

                  <div className="pt-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
                      Key Clinical Interventions:
                    </h4>
                    <ul className="space-y-2">
                      {service.treatments.map((t, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                          <span>{t}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs text-slate-500 font-medium">
                    1-on-1 Home Session (45–60 mins)
                  </span>
                  <Link
                    to="/checkslot"
                    className="btn-primary text-xs sm:text-sm px-4 py-2.5"
                  >
                    <span>Book Session</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Service Guarantee Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
        <div className="bg-gradient-to-r from-navy-900 to-navy-800 rounded-3xl p-8 sm:p-10 text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
          <div className="space-y-2">
            <h3 className="text-xl sm:text-2xl font-bold font-heading">
              Unsure which therapy fits your condition?
            </h3>
            <p className="text-slate-300 text-sm max-w-xl">
              Speak directly with our specialist to discuss your symptoms, current mobility level, and the best home rehabilitation pathway.
            </p>
          </div>
          <div className="flex gap-3">
            <Link
              to="/freecall"
              className="bg-brand-blue hover:bg-blue-600 text-white font-semibold px-5 py-3 rounded-xl transition-all shadow text-sm"
            >
              Request Free Callback
            </Link>
            <a
              href="tel:+447930167674"
              className="bg-white/10 hover:bg-white/20 text-white font-semibold px-5 py-3 rounded-xl transition-all border border-white/20 text-sm"
            >
              Call +44 07930167674
            </a>
          </div>
        </div>
      </section>

    </div>
  );
}
