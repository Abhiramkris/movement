import React from 'react';
import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, ShieldCheck, HeartPulse, ExternalLink, Calendar } from 'lucide-react';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-navy-900 text-slate-300 pt-16 pb-12 border-t border-navy-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Highlight Banner */}
        <div className="bg-gradient-to-r from-navy-800 to-navy-700 rounded-2xl p-6 sm:p-8 mb-12 border border-navy-600 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
          <div>
            <h3 className="text-xl sm:text-2xl font-bold text-white mb-2 font-heading">
              Need Expert Physiotherapy at Home?
            </h3>
            <p className="text-slate-300 text-sm sm:text-base max-w-xl">
              We bring clinical-grade rehabilitation directly to your doorstep in Maidenhead, Windsor & Reading.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/checkslot"
              className="bg-brand-blue hover:bg-blue-600 text-white font-semibold px-5 py-3 rounded-xl transition-all shadow-md flex items-center gap-2"
            >
              <Calendar className="w-4 h-4" /> Book Home Visit
            </Link>
            <a
              href="tel:+447930167674"
              className="bg-white/10 hover:bg-white/20 text-white font-semibold px-5 py-3 rounded-xl transition-all border border-white/20 flex items-center gap-2"
            >
              <Phone className="w-4 h-4 text-emerald-400" /> Call Directly
            </a>
          </div>
        </div>

        {/* Main Footer Columns */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 mb-12">
          {/* Brand Info */}
          <div>
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-9 h-9 rounded-lg bg-brand-blue flex items-center justify-center p-1.5">
                <img
                  src="/images/logo.png"
                  alt="Movement Science"
                  className="w-full h-full object-contain filter invert"
                  onError={(e) => {
                    e.target.style.display = 'none';
                    e.target.parentNode.innerHTML = '<span class="text-white font-bold">MS</span>';
                  }}
                />
              </div>
              <span className="text-lg font-bold text-white font-heading tracking-tight">
                MOVEMENT SCIENCE
              </span>
            </div>
            <p className="text-slate-400 text-sm leading-relaxed mb-4">
              Dedicated private home-visit physiotherapy practice providing personalized rehabilitation, neurological recovery, and post-surgical care.
            </p>
            <div className="flex items-center gap-2 text-xs text-sky-400 font-semibold bg-navy-800 py-2 px-3 rounded-lg border border-navy-700 w-fit">
              <ShieldCheck className="w-4 h-4" /> HCPC & MCSP Accredited
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-white font-semibold text-base mb-4 font-heading border-b border-navy-800 pb-2">
              Explore Services
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li>
                <Link to="/services" className="hover:text-white transition-colors">
                  All Clinical Services
                </Link>
              </li>
              <li>
                <Link to="/services" className="hover:text-white transition-colors">
                  Neurological Rehabilitation
                </Link>
              </li>
              <li>
                <Link to="/services" className="hover:text-white transition-colors">
                  Post-Surgical Joint Recovery
                </Link>
              </li>
              <li>
                <Link to="/services" className="hover:text-white transition-colors">
                  Elderly Mobility & Balance
                </Link>
              </li>
              <li>
                <Link to="/services" className="hover:text-white transition-colors">
                  Musculoskeletal Pain Relief
                </Link>
              </li>
              <li>
                <Link to="/conditions" className="hover:text-white transition-colors">
                  Conditions We Treat
                </Link>
              </li>
            </ul>
          </div>

          {/* Locations Covered */}
          <div>
            <h4 className="text-white font-semibold text-base mb-4 font-heading border-b border-navy-800 pb-2">
              Areas We Cover
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-sky-400" />
                <span>Maidenhead & Surrounding Areas</span>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-sky-400" />
                <span>Windsor & Eton</span>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-sky-400" />
                <span>Reading & Berkshire</span>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-sky-400" />
                <span>Slough & Ascot (On Request)</span>
              </li>
            </ul>
            <div className="mt-4 pt-3 border-t border-navy-800">
              <span className="text-xs text-slate-400 block mb-1">Clinic Practitioner:</span>
              <span className="text-sm font-semibold text-white">Chartered Lead Specialist</span>
            </div>
          </div>

          {/* Contact Details (NAP Consistency) */}
          <div>
            <h4 className="text-white font-semibold text-base mb-4 font-heading border-b border-navy-800 pb-2">
              Get in Touch
            </h4>
            <ul className="space-y-3 text-sm text-slate-300">
              <li className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-emerald-400 mt-0.5 flex-shrink-0" />
                <div>
                  <a href="tel:+447930167674" className="hover:text-white font-medium block">
                    +44 07930167674
                  </a>
                  <span className="text-xs text-slate-400">Phone & WhatsApp consultation</span>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-sky-400 mt-0.5 flex-shrink-0" />
                <div>
                  <a href="mailto:info@movement-science.com" className="hover:text-white block">
                    info@movement-science.com
                  </a>
                  <span className="text-xs text-slate-400">Direct clinic inquiry</span>
                </div>
              </li>
              <li>
                <Link
                  to="/freecall"
                  className="text-xs text-sky-400 hover:underline flex items-center gap-1 font-semibold"
                >
                  Request a Free Callback <ExternalLink className="w-3 h-3" />
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-navy-800 pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-4">
          <p>
            &copy; {currentYear} Movement Science. All Rights Reserved. Professional Home Physiotherapy Practice.
          </p>
          <div className="flex items-center space-x-6">
            <Link to="/about" className="hover:text-slate-300">About Practice</Link>
            <Link to="/faq" className="hover:text-slate-300">FAQs</Link>
            <Link to="/admin/login" className="hover:text-slate-300 text-slate-500">Staff Portal</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
