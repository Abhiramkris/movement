import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Phone, Calendar, Menu, X, Shield, Clock, MapPin } from 'lucide-react';

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'Services', path: '/services' },
    { name: 'Conditions', path: '/conditions' },
    { name: 'About', path: '/about' },
    { name: 'FAQ', path: '/faq' },
    { name: 'Free Consultation', path: '/freecall' },
  ];

  const isActive = (path) => location.pathname === path;

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200 transition-all">
      {/* Top Bar for Trust Signals */}
      <div className="bg-navy-900 text-slate-300 text-xs py-2 px-4 sm:px-8 flex justify-between items-center border-b border-navy-800">
        <div className="flex items-center space-x-4">
          <span className="flex items-center gap-1.5 text-sky-400 font-medium">
            <Shield className="w-3.5 h-3.5" /> HCPC & MCSP Registered Specialist
          </span>
          <span className="hidden md:flex items-center gap-1.5 text-slate-300">
            <MapPin className="w-3.5 h-3.5 text-sky-400" /> Serving Maidenhead, Windsor & Reading
          </span>
        </div>
        <div className="flex items-center space-x-4">
          <a
            href="tel:+447930167674"
            className="flex items-center gap-1.5 text-slate-200 hover:text-white transition-colors"
          >
            <Phone className="w-3.5 h-3.5 text-emerald-400" /> +44 07930167674
          </a>
          <span className="hidden sm:inline text-slate-500">|</span>
          <span className="hidden sm:inline text-slate-300 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-sky-400" /> Home Visits 7 Days/Week
          </span>
        </div>
      </div>

      {/* Main Navbar */}
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-3 group">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-navy-800 to-brand-blue flex items-center justify-center p-2 shadow-md group-hover:scale-105 transition-transform">
              <img
                src="/images/logo.png"
                alt="Movement Science Logo"
                className="w-full h-full object-contain filter invert"
                onError={(e) => {
                  e.target.style.display = 'none';
                  e.target.parentNode.innerHTML = '<span class="text-white font-bold text-lg">MS</span>';
                }}
              />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-navy-900 block font-heading">
                MOVEMENT SCIENCE
              </span>
              <span className="text-xs text-brand-blue font-semibold tracking-wider uppercase block">
                Physiotherapy at Home
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <div className="hidden lg:flex items-center space-x-1">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors ${
                  isActive(link.path)
                    ? 'text-brand-blue bg-blue-50/80 font-bold'
                    : 'text-slate-600 hover:text-navy-900 hover:bg-slate-100/70'
                }`}
              >
                {link.name}
              </Link>
            ))}
          </div>

          {/* CTA Button */}
          <div className="hidden md:flex items-center space-x-3">
            <Link
              to="/checkslot"
              className="bg-brand-blue hover:bg-blue-700 text-white font-semibold text-sm px-5 py-2.5 rounded-xl shadow-sm hover:shadow-md transition-all flex items-center gap-2 group"
            >
              <Calendar className="w-4 h-4 group-hover:rotate-12 transition-transform" />
              <span>Book Appointment</span>
            </Link>
          </div>

          {/* Mobile Menu Button */}
          <div className="flex md:hidden">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="p-2 rounded-lg text-slate-600 hover:text-navy-900 hover:bg-slate-100 focus:outline-none"
              aria-label="Toggle Navigation Menu"
            >
              {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {isOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-2 shadow-xl animate-fadeIn">
          {navLinks.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              onClick={() => setIsOpen(false)}
              className={`block px-4 py-2.5 rounded-lg text-base font-semibold ${
                isActive(link.path)
                  ? 'text-brand-blue bg-blue-50'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {link.name}
            </Link>
          ))}
          <div className="pt-3 border-t border-slate-100">
            <Link
              to="/checkslot"
              onClick={() => setIsOpen(false)}
              className="w-full bg-brand-blue hover:bg-blue-700 text-white font-semibold text-center py-3 rounded-xl shadow block flex items-center justify-center gap-2"
            >
              <Calendar className="w-5 h-5" />
              <span>Book Appointment</span>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
