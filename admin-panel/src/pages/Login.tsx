import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import logo from '../assets/brand/thozilali-logo-burgundy.svg';

export const Login: React.FC = () => {
  const { login, verifyOtp } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2>(1);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [delivery, setDelivery] = useState<string | null>(null);
  const [maskedEmail, setMaskedEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState<number>(30);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  /** Bare 10-digit Indian number — backend accepts +91 too, but we send canonical. */
  const toCanonicalPhone = (raw: string): string => {
    const digits = raw.replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
    if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
    return digits.slice(-10);
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const canonical = toCanonicalPhone(phoneNumber.trim());
    if (canonical.length !== 10) {
      setError('Please enter a valid 10-digit phone number.');
      setLoading(false);
      return;
    }
    setPhoneNumber(canonical);

    try {
      const data = await login(canonical);
      setDelivery(data.delivery || 'dev');
      setMaskedEmail(data.masked_email || null);
      if (data.delivery !== 'email' && data.otp_code) {
        setDevOtp(data.otp_code);
        setOtpCode(data.otp_code);
      } else {
        setDevOtp(null);
        setOtpCode('');
      }
      setCountdown(30);
      setStep(2);
    } catch (err: any) {
      if (err.response?.status === 503) {
        setError("We couldn't send the code right now. Please try again.");
      } else if (err.response?.status === 429) {
        setError(err.response?.data?.detail || 'Too many attempts. Please try again later.');
      } else {
        setError(
          err.response?.data?.detail || 'Failed to send OTP. Please ensure phone number is registered.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (countdown > 0 || resending) return;
    setError(null);
    setResending(true);

    const canonical = toCanonicalPhone(phoneNumber.trim());

    try {
      const data = await login(canonical);
      setDelivery(data.delivery || 'dev');
      setMaskedEmail(data.masked_email || null);
      if (data.delivery !== 'email' && data.otp_code) {
        setDevOtp(data.otp_code);
        setOtpCode(data.otp_code);
      } else {
        setDevOtp(null);
      }
      setCountdown(30);
    } catch (err: any) {
      if (err.response?.status === 503) {
        setError("We couldn't send the code right now. Please try again.");
      } else if (err.response?.status === 429) {
        setError(err.response?.data?.detail || 'Too many attempts. Please try again later.');
      } else {
        setError(
          err.response?.data?.detail || 'Failed to resend OTP. Please try again.'
        );
      }
    } finally {
      setResending(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const canonical = toCanonicalPhone(phoneNumber.trim());

    try {
      await verifyOtp(canonical, otpCode.trim());
      navigate('/dashboard');
    } catch (err: any) {
      if (err.response?.status === 503) {
        setError("We couldn't verify the code right now. Please try again.");
      } else if (err.response?.status === 429) {
        setError(err.response?.data?.detail || 'Too many attempts. Please try again later.');
      } else {
        setError(
          err.response?.data?.detail || 'Invalid or expired OTP. Please try again.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFCEF] flex items-center justify-center p-4 text-[#1A1412]">
      <div className="w-full max-w-md bg-[#FFF8E7] rounded-2xl shadow-xl border border-[#E8DFD3] p-8 space-y-6">
        {/* Branding Header */}
        <div className="text-center flex flex-col items-center">
          <img
            src={logo}
            alt="Thozilali"
            height={48}
            className="h-12 w-auto mx-auto"
          />
          <p className="text-xs uppercase tracking-widest font-semibold text-[#6B5D56] mt-2">
            Admin Control Panel
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="bg-[#FDE8E8] border border-[#F8B4B4] text-[#9B2C2C] text-sm rounded-xl p-3">
            {error}
          </div>
        )}

        {/* Dev OTP Helper Banner (only if dev delivery and otp present) */}
        {devOtp && delivery !== 'email' && step === 2 && (
          <div className="bg-[#E3F4E8] border border-[#B6E4C4] text-[#145A2D] text-xs rounded-xl p-3 flex justify-between items-center">
            <span>Development Mode OTP:</span>
            <span className="font-mono font-bold text-sm bg-[#C3E6CD] px-2 py-0.5 rounded text-[#0E3D1E]">
              {devOtp}
            </span>
          </div>
        )}

        {/* Email Delivery Notice Banner */}
        {delivery === 'email' && step === 2 && (
          <div className="bg-[#FFFCEF] border border-[#E8DFD3] text-[#554841] text-xs rounded-xl p-3 leading-relaxed">
            We sent a 6-digit verification code to{' '}
            <strong className="text-[#7A1F3D]">{maskedEmail || 'your email'}</strong>.
            Please check your inbox and spam folder.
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
              <span>
                {delivery === 'email' ? (
                  <>Code sent to <strong className="text-[#1A1412]">{maskedEmail || phoneNumber}</strong></>
                ) : (
                  <>OTP sent to <strong className="text-[#1A1412]">{phoneNumber}</strong></>
                )}
              </span>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-[#7A1F3D] font-semibold hover:underline cursor-pointer"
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

            {/* Resend Code Button with Cooldown */}
            <div className="flex items-center justify-between text-xs text-[#6B5D56] pt-2">
              <span>Didn't receive the code?</span>
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={resending || countdown > 0}
                className="text-[#7A1F3D] font-semibold hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer"
              >
                {resending ? 'Sending...' : countdown > 0 ? `Resend in ${countdown}s` : 'Resend Code'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
