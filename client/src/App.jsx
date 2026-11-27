import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';

// Pages
import HomePage from './pages/HomePage';
import ServicesPage from './pages/ServicesPage';
import ConditionsPage from './pages/ConditionsPage';
import AboutPage from './pages/AboutPage';
import FaqPage from './pages/FaqPage';
import CheckSlotPage from './pages/CheckSlotPage';
import VerifyOtpPage from './pages/VerifyOtpPage';
import AddAppointmentPage from './pages/AddAppointmentPage';
import AppointmentAddedPage from './pages/AppointmentAddedPage';
import FreeCallPage from './pages/FreeCallPage';
import ReschedulePage from './pages/ReschedulePage';

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex flex-col min-h-screen">
        <Navbar />
        <main className="flex-grow">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/conditions" element={<ConditionsPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/faq" element={<FaqPage />} />
            <Route path="/checkslot" element={<CheckSlotPage />} />
            <Route path="/verify-otp" element={<VerifyOtpPage />} />
            <Route path="/add-appointment" element={<AddAppointmentPage />} />
            <Route path="/added" element={<AppointmentAddedPage />} />
            <Route path="/freecall" element={<FreeCallPage />} />
            <Route path="/callus" element={<FreeCallPage />} />
            <Route path="/contactus" element={<FreeCallPage />} />
            <Route path="/reschedule" element={<ReschedulePage />} />
            <Route path="*" element={<HomePage />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </BrowserRouter>
  );
}
