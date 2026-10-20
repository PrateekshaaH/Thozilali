import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Phone,
  PhoneCall,
  CheckCircle2,
  AlertCircle,
  Clock,
  RefreshCw,
  Search,
  Info,
  ShieldCheck,
  Check,
  X,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { TableSkeleton } from '../components/TableSkeleton';
import { EmptyState } from '../components/EmptyState';

interface VerifiedNumberItem {
  sid: string;
  phone_number: string;
  friendly_name: string | null;
  date_created: string | null;
}

interface UserSearchResult {
  user_id: string;
  full_name: string;
  phone_number: string;
  user_type: string;
}

export const CallNumbers: React.FC = () => {
  const [numbers, setNumbers] = useState<VerifiedNumberItem[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Form input state
  const [phoneInput, setPhoneInput] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  // User search picker state
  const [userSearchTerm, setUserSearchTerm] = useState<string>('');
  const [userSearchResults, setUserSearchResults] = useState<UserSearchResult[]>([]);
  const [userSearchLoading, setUserSearchLoading] = useState<boolean>(false);
  const [showUserDropdown, setShowUserDropdown] = useState<boolean>(false);

  // Active Verification Modal & Polling state
  const [activeVerification, setActiveVerification] = useState<{
    phoneNumber: string;
    validationCode: string;
    status: 'pending' | 'verified' | 'timeout';
    message: string;
  } | null>(null);
  const [pollSecondsRemaining, setPollSecondsRemaining] = useState<number>(120);

  const pollIntervalRef = useRef<any>(null);
  const countdownIntervalRef = useRef<any>(null);

  const fetchVerifiedNumbers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await axiosClient.get('/admin/twilio-numbers');
      setNumbers(response.data.items || []);
      setTotal(response.data.total || 0);
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
          'Failed to fetch verified phone numbers from Twilio. Ensure Twilio credentials and CALLS_ENABLED are set.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchVerifiedNumbers();
  }, [fetchVerifiedNumbers]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    };
  }, []);

  // Search users by name or phone
  useEffect(() => {
    if (!userSearchTerm.trim() || userSearchTerm.trim().length < 2) {
      setUserSearchResults([]);
      setShowUserDropdown(false);
      return;
    }

    const timer = setTimeout(async () => {
      setUserSearchLoading(true);
      try {
        const res = await axiosClient.get('/admin/users', {
          params: { search: userSearchTerm.trim(), limit: 5 },
        });
        setUserSearchResults(res.data.users || []);
        setShowUserDropdown(true);
      } catch (err) {
        console.error('Failed to search users:', err);
      } finally {
        setUserSearchLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [userSearchTerm]);

  const handleSelectUser = (user: UserSearchResult) => {
    setPhoneInput(user.phone_number);
    setUserSearchTerm(`${user.full_name} (${user.phone_number})`);
    setShowUserDropdown(false);
  };

  // Start verification submit
  const handleStartVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phoneInput.trim();
    if (!cleanPhone) {
      setFormError('Please enter a phone number to verify.');
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      const response = await axiosClient.post('/admin/twilio-numbers', {
        phone_number: cleanPhone,
      });

      const data = response.data;
      if (data.status === 'already_verified') {
        alert('This phone number is already verified in Twilio!');
        fetchVerifiedNumbers();
        setPhoneInput('');
        setUserSearchTerm('');
        return;
      }

      // Verification initiated
      const code = data.validation_code || '------';
      setActiveVerification({
        phoneNumber: cleanPhone,
        validationCode: code,
        status: 'pending',
        message: data.message || 'Twilio is calling this number now. Whoever answers must enter this code on the phone keypad.',
      });
      setPollSecondsRemaining(120);

      // Start polling status every 5 seconds for up to 2 minutes
      startPolling(cleanPhone);
    } catch (err: any) {
      setFormError(
        err.response?.data?.detail || 'Failed to start verification request. Please check Twilio configuration.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const startPolling = (targetPhone: string) => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);

    let remaining = 120;

    countdownIntervalRef.current = setInterval(() => {
      remaining -= 1;
      setPollSecondsRemaining(remaining);
      if (remaining <= 0) {
        clearInterval(countdownIntervalRef.current);
        clearInterval(pollIntervalRef.current);
        setActiveVerification((prev) =>
          prev ? { ...prev, status: 'timeout' } : null
        );
      }
    }, 1000);

    pollIntervalRef.current = setInterval(async () => {
      try {
        const res = await axiosClient.get('/admin/twilio-numbers/status', {
          params: { phone_number: targetPhone },
        });

        if (res.data?.verified) {
          clearInterval(pollIntervalRef.current);
          clearInterval(countdownIntervalRef.current);
          setActiveVerification((prev) =>
            prev ? { ...prev, status: 'verified' } : null
          );
          fetchVerifiedNumbers();
        }
      } catch (err) {
        console.error('Polling Twilio status error:', err);
      }
    }, 5000);
  };

  const handleCloseModal = () => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    setActiveVerification(null);
    setPhoneInput('');
    setUserSearchTerm('');
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '—';
    try {
      return new Date(dateString).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateString;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-[#E8DFD3]">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-2xl font-serif font-bold text-[#1A1412]">Call Numbers</h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#FEF3D6] text-[#8C6200] border border-[#F5E2B3]">
              <PhoneCall className="w-3 h-3 mr-1" />
              Twilio Caller ID Verification
            </span>
          </div>
          <p className="text-sm text-[#6B5D56] mt-1">
            Manage and verify registered phone numbers for live trial testing without opening the Twilio Console.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => fetchVerifiedNumbers()}
            disabled={loading}
            className="flex items-center px-4 py-2 bg-[#FFF8E7] hover:bg-[#F5EFE0] border border-[#E8DFD3] text-[#7A1F3D] rounded-xl text-xs font-semibold shadow-sm transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Numbers
          </button>
        </div>
      </div>

      {/* Trial Account Information Callout */}
      <div className="bg-[#FFF8E7] border border-[#E8DFD3] rounded-2xl p-4 flex items-start space-x-3 text-xs text-[#6B5D56]">
        <Info className="w-5 h-5 text-[#7A1F3D] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold text-[#1A1412]">Twilio Trial Account Note</p>
          <p>
            Only needed while the Twilio account is on a trial. Upgraded accounts can call any number. On trial accounts, Twilio only allows outgoing calls to verified numbers.
          </p>
        </div>
      </div>

      {/* Main Grid: Verify Form & Verified Numbers Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Verification Form */}
        <div className="lg:col-span-1 bg-[#FFF8E7] border border-[#E8DFD3] rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 pb-3 border-b border-[#E8DFD3]">
            <ShieldCheck className="w-5 h-5 text-[#7A1F3D]" />
            <h2 className="text-base font-serif font-bold text-[#1A1412]">Verify a Number</h2>
          </div>

          <p className="text-xs text-[#6B5D56] leading-relaxed">
            Twilio will place an automated phone call to this number and ask the recipient to enter a 6-digit confirmation code on their phone keypad.
          </p>

          <form onSubmit={handleStartVerification} className="space-y-4">
            {/* Pick from registered users */}
            <div className="space-y-1 relative">
              <label className="text-xs font-semibold text-[#1A1412] flex items-center">
                <Search className="w-3.5 h-3.5 mr-1 text-[#6B5D56]" />
                Select Registered User (Optional)
              </label>
              <input
                type="text"
                value={userSearchTerm}
                onChange={(e) => setUserSearchTerm(e.target.value)}
                placeholder="Type name or phone to pick user..."
                className="w-full bg-[#FFFCEF] border border-[#E8DFD3] text-xs text-[#1A1412] rounded-xl px-3 py-2 outline-none focus:border-[#7A1F3D] transition"
              />

              {userSearchLoading && (
                <div className="absolute right-3 top-8 text-[11px] text-[#6B5D56]">
                  Searching...
                </div>
              )}

              {/* User search dropdown */}
              {showUserDropdown && userSearchResults.length > 0 && (
                <div className="absolute z-20 left-0 right-0 top-full mt-1 bg-[#FFFCEF] border border-[#E8DFD3] rounded-xl shadow-lg max-h-48 overflow-y-auto divide-y divide-[#E8DFD3]">
                  {userSearchResults.map((u) => (
                    <div
                      key={u.user_id}
                      onClick={() => handleSelectUser(u)}
                      className="p-2.5 hover:bg-[#FFF8E7] cursor-pointer text-xs flex justify-between items-center transition"
                    >
                      <div>
                        <div className="font-semibold text-[#1A1412]">{u.full_name}</div>
                        <div className="text-[11px] font-mono text-[#6B5D56]">{u.phone_number}</div>
                      </div>
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-[#F9EBEF] text-[#7A1F3D]">
                        {u.user_type}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Direct Phone Input */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#1A1412] flex items-center">
                <Phone className="w-3.5 h-3.5 mr-1 text-[#6B5D56]" />
                Phone Number (E.164 or 10-digit) <span className="text-red-500 ml-0.5">*</span>
              </label>
              <input
                type="text"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="e.g. 9876543210 or +919876543210"
                className="w-full bg-[#FFFCEF] border border-[#E8DFD3] text-xs font-mono text-[#1A1412] rounded-xl px-3 py-2 outline-none focus:border-[#7A1F3D] transition"
              />
              <span className="text-[10px] text-[#6B5D56] block">
                Standard 10-digit numbers default to India (+91).
              </span>
            </div>

            {/* Error Message */}
            {formError && (
              <div className="p-3 bg-[#FDE8E8] border border-[#F8B4B4] text-[#9B2C2C] text-xs rounded-xl flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={submitting || !phoneInput.trim()}
              className="w-full py-2.5 px-4 bg-[#7A1F3D] hover:bg-[#601830] text-white text-xs font-bold rounded-xl shadow-md transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center space-x-2"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin mr-1.5" />
                  <span>Initiating Call...</span>
                </>
              ) : (
                <>
                  <PhoneCall className="w-4 h-4 mr-1.5" />
                  <span>Start Verification Call</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Right Column: Verified Numbers List */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-[#FFF8E7] border border-[#E8DFD3] rounded-2xl overflow-hidden shadow-sm">
            <div className="p-4 border-b border-[#E8DFD3] flex justify-between items-center bg-[#F5EFE0]">
              <div className="flex items-center space-x-2">
                <h3 className="text-sm font-serif font-bold text-[#1A1412]">Verified Caller IDs</h3>
                <span className="text-xs px-2 py-0.5 rounded-full bg-[#E6F4EA] text-[#137333] font-semibold border border-[#CEEAD6]">
                  {total} Active
                </span>
              </div>
              <span className="text-xs text-[#6B5D56]">Read directly from Twilio API</span>
            </div>

            {/* Error Banner */}
            {error && (
              <div className="p-4 bg-[#FDE8E8] border-b border-[#F8B4B4] text-[#9B2C2C] text-xs flex justify-between items-center">
                <span>{error}</span>
                <button
                  onClick={() => fetchVerifiedNumbers()}
                  className="px-2.5 py-1 bg-[#9B2C2C] hover:bg-[#782323] text-white rounded-lg font-medium transition cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Numbers Table */}
            {loading ? (
              <TableSkeleton rows={5} cols={4} />
            ) : numbers.length === 0 ? (
              <EmptyState
                title="No verified numbers yet"
                message="No caller IDs have been verified on your Twilio account yet. Use the form on the left to verify your first test number."
                icon={Phone}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-[#1A1412]">
                  <thead className="bg-[#FFFCEF] text-xs uppercase tracking-wider text-[#6B5D56] border-b border-[#E8DFD3]">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Phone Number</th>
                      <th className="px-6 py-3 font-semibold">Label / Name</th>
                      <th className="px-6 py-3 font-semibold">Date Verified</th>
                      <th className="px-6 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8DFD3]/60">
                    {numbers.map((num) => (
                      <tr key={num.sid} className="hover:bg-[#FFFCEF] transition">
                        <td className="px-6 py-3.5 font-mono text-xs font-semibold text-[#1A1412]">
                          {num.phone_number}
                        </td>
                        <td className="px-6 py-3.5 text-xs text-[#6B5D56]">
                          {num.friendly_name || 'Thozilali Verified'}
                        </td>
                        <td className="px-6 py-3.5 text-xs text-[#6B5D56]">
                          {formatDate(num.date_created)}
                        </td>
                        <td className="px-6 py-3.5 whitespace-nowrap">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6]">
                            <CheckCircle2 className="w-3 h-3 mr-1" />
                            Verified
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Prominent Verification Modal */}
      {activeVerification && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="bg-[#FFF8E7] border border-[#E8DFD3] rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-6 relative animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex justify-between items-start">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-[#F9EBEF] flex items-center justify-center border border-[#E8C4D0]">
                  <PhoneCall className="w-5 h-5 text-[#7A1F3D]" />
                </div>
                <div>
                  <h3 className="text-lg font-serif font-bold text-[#1A1412]">Enter Validation Code</h3>
                  <p className="text-xs text-[#6B5D56]">Calling: {activeVerification.phoneNumber}</p>
                </div>
              </div>

              <button
                onClick={handleCloseModal}
                className="text-[#6B5D56] hover:text-[#1A1412] p-1 rounded-lg hover:bg-[#E8DFD3]/40 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            {activeVerification.status === 'pending' && (
              <div className="space-y-5 text-center">
                {/* 6-digit Validation Code Display */}
                <div className="bg-[#FFFCEF] border-2 border-dashed border-[#7A1F3D] rounded-2xl p-5 shadow-inner">
                  <div className="text-xs uppercase tracking-widest text-[#7A1F3D] font-bold mb-1">
                    Phone Keypad Code
                  </div>
                  <div className="text-4xl font-mono font-extrabold text-[#7A1F3D] tracking-widest">
                    {activeVerification.validationCode}
                  </div>
                </div>

                {/* Explanation text */}
                <p className="text-xs text-[#6B5D56] leading-relaxed px-2">
                  Twilio is calling this number now. Whoever answers must enter this code on the phone keypad.
                </p>

                {/* Polling Timer indicator */}
                <div className="p-3 bg-[#FEF3D6] border border-[#F5E2B3] rounded-xl flex items-center justify-between text-xs text-[#8C6200]">
                  <div className="flex items-center space-x-2">
                    <Clock className="w-4 h-4 animate-spin text-[#8C6200]" />
                    <span>Listening for keypad response...</span>
                  </div>
                  <span className="font-mono font-bold">{pollSecondsRemaining}s</span>
                </div>
              </div>
            )}

            {/* Verified Success State */}
            {activeVerification.status === 'verified' && (
              <div className="space-y-4 text-center py-2">
                <div className="w-14 h-14 bg-[#E6F4EA] border border-[#CEEAD6] rounded-full flex items-center justify-center mx-auto text-[#137333]">
                  <Check className="w-8 h-8 stroke-[3]" />
                </div>
                <h4 className="text-lg font-serif font-bold text-[#137333]">Verified Successfully!</h4>
                <p className="text-xs text-[#6B5D56]">
                  The phone number <span className="font-semibold text-[#1A1412]">{activeVerification.phoneNumber}</span> has been confirmed by Twilio and can now make and receive trial calls.
                </p>
                <button
                  onClick={handleCloseModal}
                  className="w-full py-2.5 bg-[#137333] hover:bg-[#0e5826] text-white text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Done
                </button>
              </div>
            )}

            {/* Timeout State */}
            {activeVerification.status === 'timeout' && (
              <div className="space-y-4 text-center py-2">
                <div className="w-14 h-14 bg-[#FDE8E8] border border-[#F8B4B4] rounded-full flex items-center justify-center mx-auto text-[#9B2C2C]">
                  <AlertCircle className="w-8 h-8" />
                </div>
                <h4 className="text-lg font-serif font-bold text-[#9B2C2C]">Not verified yet. Try again.</h4>
                <p className="text-xs text-[#6B5D56]">
                  The 2-minute verification window expired before the keypad code was confirmed.
                </p>
                <div className="flex space-x-3">
                  <button
                    onClick={handleCloseModal}
                    className="flex-1 py-2.5 bg-[#FFFCEF] border border-[#E8DFD3] text-xs font-bold text-[#1A1412] rounded-xl hover:bg-[#FFF8E7] transition cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    onClick={() => {
                      setActiveVerification(null);
                      setPhoneInput(activeVerification.phoneNumber);
                    }}
                    className="flex-1 py-2.5 bg-[#7A1F3D] hover:bg-[#601830] text-white text-xs font-bold rounded-xl transition cursor-pointer"
                  >
                    Try Again
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
