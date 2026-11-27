import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Award, HeartPulse, UserCheck, Calendar, CheckCircle2, Phone, MapPin } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="py-12 bg-slate-50 min-h-[calc(100vh-140px)] space-y-16">
      
      {/* Intro Header */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          
          <div className="lg:col-span-7 space-y-6">
            <span className="text-xs font-bold text-brand-blue uppercase tracking-widest bg-blue-50 px-3 py-1 rounded-full border border-blue-100">
              Clinical Leadership & Practice Values
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-navy-900 font-heading leading-tight">
              About Movement Science
            </h1>
            <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
              Founded on the belief that meaningful physical rehabilitation happens in the space where patients spend their lives. We deliver hospital-grade clinical assessments and personalized physiotherapy directly to private residences throughout Maidenhead, Windsor, Reading, and the wider Berkshire region.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-1 shadow-sm">
                <div className="flex items-center gap-2 font-bold text-navy-900">
                  <ShieldCheck className="w-5 h-5 text-brand-blue" />
                  <span>HCPC Registered</span>
                </div>
                <p className="text-xs text-slate-500">
                  Fully regulated by the Health and Care Professions Council.
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-1 shadow-sm">
                <div className="flex items-center gap-2 font-bold text-navy-900">
                  <Award className="w-5 h-5 text-emerald-600" />
                  <span>MCSP Certified</span>
                </div>
                <p className="text-xs text-slate-500">
                  Member of the Chartered Society of Physiotherapy.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white rounded-3xl p-8 border border-slate-200 shadow-xl space-y-6 text-center">
              <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-navy-800 to-brand-blue flex items-center justify-center text-white text-3xl font-extrabold mx-auto shadow-lg font-heading">
                A
              </div>
              <div className="space-y-1">
                <h3 className="text-2xl font-bold text-navy-900 font-heading">Lead Specialist</h3>
                <p className="text-sm font-semibold text-brand-blue">Lead Physiotherapist & Founder</p>
                <p className="text-xs text-slate-500">Specialist in Neurological & Post-Operative Rehabilitation</p>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed text-left bg-slate-50 p-4 rounded-2xl border border-slate-100">
                "My mission is simple: eliminate the friction of traveling to clinical appointments and help patients reclaim their physical freedom, strength, and confidence right in their homes."
              </p>
              <div className="pt-2">
                <Link
                  to="/checkslot"
                  className="btn-primary w-full py-3.5 flex items-center justify-center gap-2 text-sm"
                >
                  <Calendar className="w-4 h-4" /> Book Consultation with Specialist
                </Link>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* Philosophy Pillars */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12 space-y-2">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-navy-900 font-heading">
            Our Clinical Philosophy
          </h2>
          <p className="text-slate-600 text-sm">
            What sets our home physiotherapy service apart.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="bg-white rounded-2xl p-7 border border-slate-200 shadow-sm space-y-3">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-brand-blue flex items-center justify-center font-bold text-xl">
              01
            </div>
            <h3 className="text-lg font-bold text-navy-900 font-heading">
              Evidence-Based Assessment
            </h3>
            <p className="text-slate-600 text-sm leading-relaxed">
              We never guess. Every first visit involves objective joint angle measurement, neural tension tests, gait analysis, and functional muscle strength testing.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-7 border border-slate-200 shadow-sm space-y-3">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-xl">
              02
            </div>
            <h3 className="text-lg font-bold text-navy-900 font-heading">
              Real-World Translation
            </h3>
            <p className="text-slate-600 text-sm leading-relaxed">
              Standard clinic beds don't match your actual sofa, steps, or bathroom transfers. We train your body directly on the surfaces and challenges you navigate every day.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-7 border border-slate-200 shadow-sm space-y-3">
            <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-xl">
              03
            </div>
            <h3 className="text-lg font-bold text-navy-900 font-heading">
              Family & Carer Education
            </h3>
            <p className="text-slate-600 text-sm leading-relaxed">
              We equip family members and caregivers with safe transfer techniques, fall prevention strategies, and encouragement techniques to sustain progress between visits.
            </p>
          </div>
        </div>
      </section>

      {/* Areas Covered Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
        <div className="bg-navy-900 text-white rounded-3xl p-8 sm:p-12 text-center space-y-4 shadow-xl">
          <MapPin className="w-8 h-8 text-sky-400 mx-auto" />
          <h2 className="text-2xl sm:text-3xl font-extrabold font-heading">
            Proudly Serving Berkshire Communities
          </h2>
          <p className="text-slate-300 max-w-xl mx-auto text-sm">
            Active regular routes across Maidenhead, Windsor, Eton, Reading, Slough, and surrounding Berkshire villages.
          </p>
          <div className="pt-2">
            <Link to="/checkslot" className="btn-primary px-8 py-3.5 text-base">
              Check Next Available Slot
            </Link>
          </div>
        </div>
      </section>

    </div>
  );
}
