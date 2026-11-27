import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Home, Calendar, Phone, ArrowRight, ShieldCheck, Mail } from 'lucide-react';

export default function AppointmentAddedPage() {
  return (
    <div className="py-16 bg-slate-50 min-h-[calc(100vh-140px)] flex items-center justify-center">
      <div className="max-w-xl w-full px-4 sm:px-6">
        
        <div className="bg-white rounded-3xl p-8 sm:p-12 shadow-xl border border-slate-200 text-center space-y-6">
          
          <div className="w-20 h-20 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto border-4 border-emerald-100 shadow-sm animate-bounce">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div className="space-y-2">
            <span className="text-xs font-bold text-emerald-600 uppercase tracking-widest bg-emerald-50 px-3 py-1 rounded-full border border-emerald-100">
              Booking Received
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900 font-heading">
              Appointment Successfully Booked!
            </h1>
            <p className="text-slate-600 text-sm leading-relaxed max-w-md mx-auto">
              Thank you for choosing Movement Science. Our specialist will review your requested time and visit your address as scheduled.
            </p>
          </div>

          {/* Instructions card */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 text-left space-y-3 text-xs sm:text-sm text-slate-700">
            <h4 className="font-bold text-navy-900 font-heading text-sm flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-brand-blue" /> What happens next:
            </h4>
            <ul className="space-y-2 list-disc list-inside text-slate-600">
              <li>A booking confirmation email has been dispatched to your inbox.</li>
              <li>Our specialist will bring all clinical assessment tools and treatment gear directly to your home.</li>
              <li>Please wear loose, comfortable clothing suitable for joint and movement assessment.</li>
            </ul>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-4">
            <Link
              to="/"
              className="btn-primary w-full py-3.5 flex items-center justify-center gap-2"
            >
              <Home className="w-4 h-4" /> Return to Homepage
            </Link>
            <a
              href="tel:+447930167674"
              className="btn-secondary w-full py-3.5 flex items-center justify-center gap-2"
            >
              <Phone className="w-4 h-4 text-emerald-600" /> Need Immediate Assistance?
            </a>
          </div>

        </div>

      </div>
    </div>
  );
}
