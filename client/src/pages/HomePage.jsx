import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Calendar, Phone, ShieldCheck, CheckCircle2, Star, ArrowRight, 
  MapPin, Activity, HeartPulse, Sparkles, UserCheck, Home, Clock
} from 'lucide-react';

export default function HomePage() {
  const specializations = [
    {
      title: "Neurological Physiotherapy",
      desc: "Specialized recovery for stroke rehabilitation, Parkinson's disease, MS, and motor pathway retraining.",
      icon: Activity,
      color: "bg-blue-50 text-brand-blue border-blue-100",
      link: "/services"
    },
    {
      title: "Post-Surgical Rehabilitation",
      desc: "Structured home rehab following hip/knee replacements, spinal surgeries, and orthopedic procedures.",
      icon: HeartPulse,
      color: "bg-emerald-50 text-emerald-600 border-emerald-100",
      link: "/services"
    },
    {
      title: "Elderly Mobility & Falls Prevention",
      desc: "Personalized balance, gait analysis, and strength exercises to preserve independence and prevent falls.",
      icon: ShieldCheck,
      color: "bg-amber-50 text-amber-600 border-amber-100",
      link: "/services"
    },
    {
      title: "Musculoskeletal & Joint Relief",
      desc: "Targeted hands-on therapy and exercise prescription for back pain, sciatica, arthritis, and neck stiffness.",
      icon: Sparkles,
      color: "bg-indigo-50 text-indigo-600 border-indigo-100",
      link: "/services"
    }
  ];

  const benefits = [
    {
      title: "Zero Travel Stress",
      desc: "No parking hassles, waiting rooms, or uncomfortable travel when you are in pain or recovering."
    },
    {
      title: "Home Environment Retraining",
      desc: "We assess your real stairs, chairs, and bedroom layout to ensure exercises translate to daily life."
    },
    {
      title: "Dedicated 1-on-1 Attention",
      desc: "Comprehensive 45-60 minute clinical sessions focused 100% on your personal milestones."
    },
    {
      title: "HCPC & MCSP Certified",
      desc: "Fully licensed UK physiotherapist adhering to strict professional clinical guidelines."
    }
  ];

  const testimonials = [
    {
      name: "Margaret T., Maidenhead",
      condition: "Total Knee Replacement",
      quote: "After my knee replacement, traveling to a clinic was painful and exhausting. The physiotherapist came to my home, guided my exercises with immense patience, and within 4 weeks I was walking comfortably again."
    },
    {
      name: "David R., Windsor",
      condition: "Post-Stroke Rehabilitation",
      quote: "The personalized neurological care the physiotherapist gave my father in his own living room made all the difference. His balance, confidence, and grip strength have improved dramatically."
    },
    {
      name: "Sarah K., Reading",
      condition: "Severe Sciatica & Disc Bulge",
      quote: "Thorough assessment, clear explanations, and targeted exercises. I went from being unable to sit for 10 minutes to being completely pain-free. Outstanding home physio service."
    }
  ];

  return (
    <div className="space-y-20 pb-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-blue-50/60 via-white to-slate-50 pt-12 pb-20 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Left Column: Headline & Action */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-100/80 text-brand-blue text-xs sm:text-sm font-semibold border border-blue-200 shadow-sm">
                <MapPin className="w-4 h-4 text-brand-blue" />
                <span>Private Home Physiotherapy in Maidenhead, Windsor & Reading</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-navy-900 tracking-tight leading-[1.15] font-heading">
                Expert Physiotherapy in the Comfort of <span className="text-brand-blue">Your Home</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                Recover faster, regain your independence, and relieve chronic pain without the hassle of traveling to a clinic. Clinical assessment and rehabilitation tailored to your living environment.
              </p>

              {/* Trust Badges */}
              <div className="flex flex-wrap items-center gap-y-2 gap-x-6 text-xs sm:text-sm text-slate-700 font-medium pt-1">
                <span className="flex items-center gap-1.5 text-navy-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" /> HCPC Registered
                </span>
                <span className="flex items-center gap-1.5 text-navy-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" /> MCSP Certified Specialist
                </span>
                <span className="flex items-center gap-1.5 text-navy-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" /> 7 Days a Week Availability
                </span>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-4 pt-4">
                <Link
                  to="/checkslot"
                  className="btn-primary text-base px-6 py-3.5 shadow-lg shadow-blue-500/20"
                >
                  <Calendar className="w-5 h-5" />
                  <span>Book Free Consultation</span>
                </Link>
                <a
                  href="tel:+447930167674"
                  className="btn-secondary text-base px-6 py-3.5"
                >
                  <Phone className="w-5 h-5 text-emerald-600" />
                  <span>Call +44 07930167674</span>
                </a>
              </div>
            </div>

            {/* Right Column: Hero Visual Card */}
            <div className="lg:col-span-5">
              <div className="relative">
                <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-cyan-500 rounded-3xl blur-xl opacity-20 transform -rotate-1"></div>
                <div className="relative bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-100 space-y-6">
                  
                  <div className="flex items-center space-x-4 border-b border-slate-100 pb-5">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-navy-800 to-brand-blue flex items-center justify-center text-white text-xl font-bold font-heading shadow-md">
                      MS
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-navy-900 font-heading">Lead Specialist</h3>
                      <p className="text-xs font-semibold text-brand-blue">Lead Physiotherapy Specialist</p>
                      <p className="text-xs text-slate-500">HCPC & Chartered Physiotherapist</p>
                    </div>
                  </div>

                  <div className="space-y-3.5 text-sm">
                    <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <Home className="w-5 h-5 text-brand-blue flex-shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-navy-900 block">We Come to You</span>
                        <span className="text-slate-500 text-xs">All assessment equipment and treatment tools brought directly to your home.</span>
                      </div>
                    </div>
                    <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <Clock className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-navy-900 block">Flexible Appointments</span>
                        <span className="text-slate-500 text-xs">Morning, afternoon, and Sunday slots available to fit your schedule.</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-blue-50/70 p-4 rounded-2xl border border-blue-100 text-center">
                    <p className="text-xs text-slate-600 mb-2">Check availability for your area today:</p>
                    <div className="flex justify-center gap-2 font-bold text-xs text-navy-900">
                      <span className="px-2.5 py-1 bg-white rounded-md shadow-sm border border-slate-200">Maidenhead</span>
                      <span className="px-2.5 py-1 bg-white rounded-md shadow-sm border border-slate-200">Windsor</span>
                      <span className="px-2.5 py-1 bg-white rounded-md shadow-sm border border-slate-200">Reading</span>
                    </div>
                  </div>

                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* Specializations Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-12 space-y-3">
          <span className="text-xs font-bold text-brand-blue uppercase tracking-widest bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
            Clinical Scope
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900 font-heading">
            Specialized Home Rehabilitation Services
          </h2>
          <p className="text-slate-600 text-sm sm:text-base">
            Every patient receives an individual rehabilitation plan structured around their living space, daily goals, and medical history.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {specializations.map((spec, idx) => {
            const Icon = spec.icon;
            return (
              <div
                key={idx}
                className="bg-white rounded-2xl p-6 border border-slate-200 card-hover flex flex-col justify-between shadow-sm"
              >
                <div className="space-y-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center border ${spec.color}`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-navy-900 font-heading">
                    {spec.title}
                  </h3>
                  <p className="text-slate-600 text-sm leading-relaxed">
                    {spec.desc}
                  </p>
                </div>
                <div className="pt-6">
                  <Link
                    to={spec.link}
                    className="text-brand-blue font-semibold text-sm inline-flex items-center gap-1 hover:gap-2 transition-all"
                  >
                    <span>Learn More</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Why Choose Home Visits */}
      <section className="bg-navy-900 text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 space-y-4">
              <span className="text-xs font-bold text-sky-400 uppercase tracking-widest">
                The Home Advantage
              </span>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold font-heading text-white">
                Why Home Physiotherapy Accelerates Recovery
              </h2>
              <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                Traditional clinic visits often mean sitting in traffic, waiting rooms, and rushing through standardized exercises. Our home-based approach ensures functional recovery in the exact environment where you live.
              </p>
              <div className="pt-4">
                <Link
                  to="/checkslot"
                  className="bg-brand-blue hover:bg-blue-600 text-white font-semibold px-6 py-3 rounded-xl transition-all inline-flex items-center gap-2"
                >
                  <Calendar className="w-4 h-4" /> Check Available Slots
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
              {benefits.map((b, i) => (
                <div key={i} className="bg-navy-800/80 border border-navy-700 p-5 rounded-2xl space-y-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-sky-400 flex items-center justify-center font-bold text-sm">
                    {i + 1}
                  </div>
                  <h4 className="font-bold text-base text-white font-heading">{b.title}</h4>
                  <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">{b.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Patient Reviews */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12 space-y-2">
          <div className="flex justify-center items-center gap-1 text-amber-400">
            {[...Array(5)].map((_, i) => (
              <Star key={i} className="w-5 h-5 fill-current" />
            ))}
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900 font-heading">
            Trusted by Patients Across Berkshire
          </h2>
          <p className="text-slate-600 text-sm sm:text-base">
            Real feedback from individuals and families we have helped on their recovery journey.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {testimonials.map((t, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between space-y-4"
            >
              <p className="text-slate-700 text-sm italic leading-relaxed">
                "{t.quote}"
              </p>
              <div className="border-t border-slate-100 pt-3">
                <span className="font-bold text-navy-900 text-sm block">{t.name}</span>
                <span className="text-xs text-brand-blue font-medium block">{t.condition}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Final Booking Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-r from-navy-900 via-navy-800 to-brand-blue rounded-3xl p-8 sm:p-12 text-center text-white space-y-6 shadow-xl">
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold font-heading">
            Ready to Begin Your Rehabilitation?
          </h2>
          <p className="text-slate-200 max-w-2xl mx-auto text-sm sm:text-base">
            Book an initial home consultation in Maidenhead, Windsor, or Reading today. No GP referral required.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-4 pt-2">
            <Link
              to="/checkslot"
              className="bg-white text-navy-900 hover:bg-slate-100 font-bold px-8 py-3.5 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2"
            >
              <Calendar className="w-5 h-5 text-brand-blue" />
              <span>Book Appointment Now</span>
            </Link>
            <Link
              to="/freecall"
              className="bg-white/10 hover:bg-white/20 text-white border border-white/20 font-semibold px-8 py-3.5 rounded-xl transition-all flex items-center justify-center gap-2"
            >
              <Phone className="w-5 h-5 text-emerald-400" />
              <span>Request Free Callback</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
