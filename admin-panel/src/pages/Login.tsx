import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const Login: React.FC = () => {
  const { login, verifyOtp } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2>(1);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const data = await login(phoneNumber.trim());
      if (data.otp_code) {
        setDevOtp(data.otp_code);
      }
      setStep(2);
    } catch (err: any) {
      setError(
        err.response?.data?.detail || 'Failed to send OTP. Please ensure phone number is registered.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await verifyOtp(phoneNumber.trim(), otpCode.trim());
      navigate('/dashboard');
    } catch (err: any) {
      setError(
        err.response?.data?.detail || 'Invalid or expired OTP. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFCEF] flex items-center justify-center p-4 text-[#1A1412]">
      <div className="w-full max-w-md bg-[#FFF8E7] rounded-2xl shadow-xl border border-[#E8DFD3] p-8 space-y-6">
        {/* Branding Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#7A1F3D] text-white font-bold text-xl shadow-md shadow-[#7A1F3D]/20">
            T
          </div>
          <h1 className="text-3xl font-serif font-bold tracking-tight text-[#1A1412]">
            Thozhilali
          </h1>
          <p className="text-xs uppercase tracking-widest font-semibold text-[#6B5D56]">
            Admin Control Panel
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="bg-[#FDE8E8] border border-[#F8B4B4] text-[#9B2C2C] text-sm rounded-xl p-3">
            {error}
          </div>
        )}

        {/* Dev OTP Helper Banner */}
        {devOtp && step === 2 && (
          <div className="bg-[#E3F4E8] border border-[#B6E4C4] text-[#145A2D] text-xs rounded-xl p-3 flex justify-between items-center">
            <span>Development Mode OTP:</span>
            <span className="font-mono font-bold text-sm bg-[#C3E6CD] px-2 py-0.5 rounded text-[#0E3D1E]">
              {devOtp}
            </span>
          </div>
        )}

        {/* Step 1: Enter Phone Number */}
        {step === 1 && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#6B5D56] uppercase tracking-wider mb-2">
                Phone Number
              </label>
              <input
                type="tel"
                required
                placeholder="9876543210"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="w-full bg-[#FFFCEF] border border-[#E8DFD3] rounded-xl px-4 py-3 text-[#1A1412] placeholder-[#A0938C] focus:outline-none focus:ring-2 focus:ring-[#7A1F3D] focus:border-transparent transition"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !phoneNumber.trim()}
              className="w-full bg-[#7A1F3D] hover:bg-[#5E1730] text-white font-semibold py-3 rounded-xl shadow-md shadow-[#7A1F3D]/20 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
            >
              {loading ? 'Sending OTP...' : 'Continue with OTP'}
            </button>
          </form>
        )}

        {/* Step 2: Enter OTP */}
        {step === 2 && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="flex items-center justify-between text-xs text-[#6B5D56] mb-1">
              <span>OTP sent to <strong className="text-[#1A1412]">{phoneNumber}</strong></span>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-[#7A1F3D] font-semibold hover:underline"
              >
                Change
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6B5D56] uppercase tracking-wider mb-2">
                6-Digit Verification Code
              </label>
              <input
                type="text"
                required
                maxLength={6}
                placeholder="123456"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                className="w-full bg-[#FFFCEF] border border-[#E8DFD3] rounded-xl px-4 py-3 text-center text-2xl tracking-widest font-mono text-[#1A1412] placeholder-[#A0938C] focus:outline-none focus:ring-2 focus:ring-[#7A1F3D] focus:border-transparent transition"
              />
            </div>
            <button
              type="submit"
              disabled={loading || otpCode.length < 6}
              className="w-full bg-[#7A1F3D] hover:bg-[#5E1730] text-white font-semibold py-3 rounded-xl shadow-md shadow-[#7A1F3D]/20 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
            >
              {loading ? 'Verifying...' : 'Verify & Sign In'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
