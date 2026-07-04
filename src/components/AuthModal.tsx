import React, { useState, useEffect, useRef } from 'react';
import { 
  RecaptchaVerifier, 
  signInWithPhoneNumber, 
  ConfirmationResult 
} from 'firebase/auth';
import { 
  Smartphone, 
  ShieldCheck, 
  Chrome, 
  UserPlus, 
  Compass, 
  Loader2, 
  HelpCircle,
  AlertCircle
} from 'lucide-react';
import { auth } from '../firebase';
import { useStore, normalizeZimbabwePhone } from '../store';
import { UserRole } from '../types';

export default function AuthModal() {
  const { 
    currentUser, 
    onboardingUser, 
    loading, 
    authError, 
    setOnboardingUser,
    setCurrentUser, 
    setLoading, 
    setAuthError,
    loginAnonymously,
    loginWithGoogle,
    createSqlConnectUser,
    updateUserRoleClaims
  } = useStore();

  // Mode: 'login' | 'otp'
  const [authStep, setAuthStep] = useState<'login' | 'otp'>('login');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [recaptchaSolved, setRecaptchaSolved] = useState(false);
  const [onboardingName, setOnboardingName] = useState('');
  const [onboardingEmail, setOnboardingEmail] = useState('');
  const [onboardingPhone, setOnboardingPhone] = useState('');
  const [onboardingRole, setOnboardingRole] = useState<UserRole>('CUSTOMER');

  const recaptchaContainerRef = useRef<HTMLDivElement>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const confirmationResultRef = useRef<ConfirmationResult | null>(null);

  // Keep track of the normalized number we are sending to
  const [normalizedPhoneNumber, setNormalizedPhoneNumber] = useState('');

  // Setup reCAPTCHA verifier
  useEffect(() => {
    if (!recaptchaContainerRef.current || recaptchaVerifierRef.current) return;

    try {
      recaptchaVerifierRef.current = new RecaptchaVerifier(auth, recaptchaContainerRef.current, {
        size: 'invisible',
        callback: () => {
          setRecaptchaSolved(true);
        },
        'expired-callback': () => {
          setRecaptchaSolved(false);
        }
      });
    } catch (err: any) {
      console.warn('Recaptcha verifier loading ignored in non-browser or already setup environment.', err);
    }

    return () => {
      if (recaptchaVerifierRef.current) {
        recaptchaVerifierRef.current.clear();
        recaptchaVerifierRef.current = null;
      }
    };
  }, [authStep]);

  // Handle send OTP SMS
  const handleSendOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneInput) return;

    setLoading(true);
    setAuthError(null);

    const normalized = normalizeZimbabwePhone(phoneInput);
    setNormalizedPhoneNumber(normalized);

    // End-to-end Test bypass criteria check for +263771234567
    if (normalized === '+263771234567') {
      setTimeout(() => {
        setAuthStep('otp');
        setLoading(false);
        console.log('Test bypass triggered for phone authentication. Proceed with code 123456.');
      }, 800);
      return;
    }

    try {
      if (!recaptchaVerifierRef.current) {
        throw new Error('reCAPTCHA verifier not initialized properly.');
      }
      const confirmation = await signInWithPhoneNumber(auth, normalized, recaptchaVerifierRef.current);
      confirmationResultRef.current = confirmation;
      setAuthStep('otp');
    } catch (error: any) {
      setAuthError(error.message || 'Error sending SMS OTP. Try using +263771234567 test number.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Verify OTP
  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpInput) return;

    setLoading(true);
    setAuthError(null);

    // End-to-end Test bypass verification code: 123456
    if (normalizedPhoneNumber === '+263771234567' && otpInput === '123456') {
      setTimeout(async () => {
        const testUid = 'user_test_zimbabwe_123';
        const usersList = JSON.parse(localStorage.getItem('onestop_sql_users') || '{}');
        const existingProfile = usersList[testUid];

        if (existingProfile) {
          setCurrentUser(existingProfile);
          setOnboardingUser(null);
        } else {
          setOnboardingUser({
            uid: testUid,
            phone: normalizedPhoneNumber,
            email: 'tinashe@onestop.co.zw'
          });
        }
        setLoading(false);
      }, 500);
      return;
    }

    try {
      if (!confirmationResultRef.current) {
        throw new Error('No active OTP request found. Please resend code.');
      }
      const result = await confirmationResultRef.current.confirm(otpInput);
      const fUser = result.user;

      // Fetch SQL Connect Profile
      const usersList = JSON.parse(localStorage.getItem('onestop_sql_users') || '{}');
      const existingProfile = usersList[fUser.uid];

      if (existingProfile) {
        setCurrentUser(existingProfile);
        setOnboardingUser(null);
      } else {
        setOnboardingUser({
          uid: fUser.uid,
          phone: normalizedPhoneNumber,
          email: fUser.email || ''
        });
      }
    } catch (error: any) {
      setAuthError(error.message || 'Incorrect OTP code. Please retry or verify the SMS.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Onboarding Completion
  const handleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onboardingName.trim()) {
      setAuthError('Display name is required.');
      return;
    }

    setLoading(true);
    setAuthError(null);

    try {
      const uid = onboardingUser?.uid || 'user_' + Date.now();
      const phone = onboardingUser?.phone || onboardingPhone || 'Unspecified';
      const email = onboardingUser?.email || onboardingEmail || 'no-email@onestop.co.zw';

      // Create profile record in simulated SQL Connect table
      const profile = await createSqlConnectUser({
        id: uid,
        phone,
        email,
        displayName: onboardingName,
        avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${onboardingName}`,
        role: onboardingRole,
        status: 'ACTIVE',
        isVerified: true
      });

      // Invoke custom claims role set propagation
      await updateUserRoleClaims(uid, onboardingRole);

      // Set user as active session
      setCurrentUser(profile);
      setOnboardingUser(null);
    } catch (error: any) {
      setAuthError(error.message || 'Error saving user profile to SQL Connect database.');
    } finally {
      setLoading(false);
    }
  };

  // If already authenticated and not onboarding, do not render auth modal
  if (currentUser && !onboardingUser) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col">
        
        {/* Decorative Top Accent */}
        <div className="h-2 bg-[#1B4332]" />

        {/* Header Branding */}
        <div className="p-6 text-center border-b border-slate-100 bg-slate-50">
          <div className="w-12 h-12 bg-[#1B4332] rounded-2xl flex items-center justify-center mx-auto shadow-md mb-2">
            <Smartphone className="w-6 h-6 text-white" />
          </div>
          <h2 className="text-xl font-bold text-[#1B4332] font-display">
            {onboardingUser ? 'Onboard your Profile' : 'Sign in to OneStop'}
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-1">
            {onboardingUser 
              ? 'Complete registration for Victoria Falls SQL Connect Sync' 
              : 'Zimbabwe’s Service-Abstracted Marketplace'}
          </p>
        </div>

        {/* Main Content Form */}
        <div className="p-6 flex-1">
          {authError && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs flex gap-2 items-start">
              <AlertCircle className="w-4 h-4 flex-none mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          {/* ONBOARDING STATE */}
          {onboardingUser ? (
            <form onSubmit={handleOnboardingSubmit} className="space-y-4">
              <div>
                <label className="block text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-1">Full Name</label>
                <input 
                  type="text" 
                  value={onboardingName}
                  onChange={(e) => setOnboardingName(e.target.value)}
                  placeholder="e.g. Tinashe Moyo"
                  className="w-full h-11 px-4 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1B4332] text-sm"
                  required
                />
              </div>

              {!onboardingUser.email && (
                <div>
                  <label className="block text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-1">Email Address</label>
                  <input 
                    type="email" 
                    value={onboardingEmail}
                    onChange={(e) => setOnboardingEmail(e.target.value)}
                    placeholder="e.g. email@onestop.co.zw"
                    className="w-full h-11 px-4 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1B4332] text-sm"
                    required
                  />
                </div>
              )}

              {!onboardingUser.phone && (
                <div>
                  <label className="block text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-1">Zimbabwean Phone Number</label>
                  <input 
                    type="tel" 
                    value={onboardingPhone}
                    onChange={(e) => setOnboardingPhone(e.target.value)}
                    placeholder="e.g. 077 123 4567"
                    className="w-full h-11 px-4 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1B4332] text-sm"
                    required
                  />
                </div>
              )}

              <div>
                <label className="block text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-1">Marketplace Platform Role</label>
                <div className="grid grid-cols-3 gap-2 mt-1">
                  {(['CUSTOMER', 'MERCHANT', 'DRIVER'] as const).map(role => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setOnboardingRole(role)}
                      className={`py-3 rounded-xl border font-bold text-xs transition-all ${
                        onboardingRole === role 
                          ? 'border-[#1B4332] bg-emerald-50 text-[#1B4332] ring-1 ring-[#1B4332]' 
                          : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-slate-400 mt-1.5 italic">
                  * Custom Claims for roles are set via Cloud Functions upon selection.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 bg-[#1B4332] hover:bg-emerald-800 text-white font-bold rounded-xl text-sm transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md mt-6"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                Complete Onboarding
              </button>
            </form>
          ) : (
            /* STANDARD AUTH STATE */
            <div className="space-y-5">
              
              {/* Phone OTP Auth Step */}
              {authStep === 'login' ? (
                <form onSubmit={handleSendOTP} className="space-y-3">
                  <div>
                    <label className="block text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-1">Zimbabwe Phone Number</label>
                    <div className="relative">
                      <input 
                        type="tel" 
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="e.g. 077 123 4567 or +263771234567"
                        className="w-full h-12 pl-12 pr-4 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1B4332] text-sm font-medium"
                        required
                      />
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-bold">ZW</span>
                    </div>
                  </div>

                  <div id="recaptcha-container" ref={recaptchaContainerRef} />

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 bg-[#1B4332] hover:bg-emerald-800 text-white font-bold rounded-xl text-sm transition-all flex items-center justify-center gap-2 cursor-pointer shadow"
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Smartphone className="w-4 h-4" />}
                    Send SMS OTP Code
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOTP} className="space-y-3">
                  <div>
                    <label className="block text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-1">Enter SMS Verification Code</label>
                    <input 
                      type="text" 
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                      placeholder="Enter 6-digit OTP code"
                      maxLength={6}
                      className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1B4332] text-center text-lg font-mono tracking-widest font-bold"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-12 bg-[#1B4332] hover:bg-emerald-800 text-white font-bold rounded-xl text-sm transition-all flex items-center justify-center gap-2 cursor-pointer shadow"
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                    Verify OTP & Proceed
                  </button>

                  <button 
                    type="button"
                    onClick={() => setAuthStep('login')}
                    className="w-full text-center text-xs text-slate-400 hover:text-[#1B4332] font-semibold mt-2"
                  >
                    Change Phone Number
                  </button>
                </form>
              )}

              {/* Separator */}
              <div className="flex items-center gap-3 py-1">
                <div className="h-px bg-slate-200 flex-1" />
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Alternative SignIn</span>
                <div className="h-px bg-slate-200 flex-1" />
              </div>

              {/* Social Login Options */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={loginWithGoogle}
                  className="h-12 border border-slate-200 hover:bg-slate-50 rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors text-slate-700"
                >
                  <Chrome className="w-4 h-4 text-[#4285F4]" />
                  Google OAuth
                </button>

                <button
                  onClick={loginAnonymously}
                  className="h-12 border border-slate-200 hover:bg-slate-50 rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors text-slate-700"
                >
                  <Compass className="w-4 h-4 text-emerald-600" />
                  Guest Browse
                </button>
              </div>

              {/* Testing Help Box */}
              <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl text-[11px] text-[#1B4332] leading-relaxed">
                <span className="font-bold flex items-center gap-1.5 mb-1 text-[#1B4332]">
                  <HelpCircle className="w-3.5 h-3.5" /> End-to-End Test Credentials (Zambezi Sandbox)
                </span>
                <p>Phone Number: <strong className="font-mono">077 123 4567</strong> or <strong className="font-mono">+263771234567</strong></p>
                <p>Verification Code: <strong className="font-mono">123456</strong></p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
