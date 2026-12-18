'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, Heart, Mail, Lock, ArrowRight, Sparkles, RefreshCw } from 'lucide-react';
import CanvasBackground from '@/components/premium/CanvasBackground';
import ShinyText from '@/components/premium/ShinyText';
import GlassCard from '@/components/premium/GlassCard';
import CinematicReveal from '@/components/premium/CinematicReveal';
import { supabase } from '@/lib/supabase';
import { friendlyAuthError, isRateLimited } from '@/lib/authErrors';
import { trackLogin } from '@/lib/adminApi';

/**
 * "Quick login" auto-retry.
 *
 * Supabase throttles sign-in per IP ("rate limit exceeded"). Instead of
 * making the user wait around, we store their credentials in sessionStorage
 * and retry automatically on an interval until they get in. Credentials live
 * only in this browser's session storage — never sent anywhere or persisted
 * to disk.
 */
const RETRY_KEY = 'lovedove_quick_login';
const RETRY_SECONDS = 15; // stays well under Supabase's 50-attempts/3h budget

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [nextRetry, setNextRetry] = useState(0); // seconds until auto sign-in; 0 = off
  const retryTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const router = useRouter();

  const stopRetry = () => {
    if (retryTimer.current) clearInterval(retryTimer.current);
    retryTimer.current = null;
    setNextRetry(0);
  };

  const startRetry = () => {
    stopRetry();
    setNextRetry(RETRY_SECONDS);
    retryTimer.current = setInterval(() => {
      setNextRetry((prev) => {
        if (prev <= 1) {
          clearInterval(retryTimer.current as ReturnType<typeof setInterval>);
          retryTimer.current = null;
          void trySignIn();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const trySignIn = async (storedEmail?: string, storedPassword?: string) => {
    const e = (storedEmail ?? email).trim();
    const p = storedPassword ?? password;
    if (!e || !p) return;
    setLoading(true);
    setError('');

    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: e,
        password: p,
      });

      if (authError) {
        setLoading(false);
        if (isRateLimited(authError.message)) {
          // Throttled: keep the credentials around and keep auto-retrying.
          try { sessionStorage.setItem(RETRY_KEY, JSON.stringify({ email: e, password: p })); } catch { /* storage full/blocked */ }
          startRetry();
          setError('Too many logins from this device. Auto sign-in is running — you\'ll be in soon.');
        } else {
          stopRetry();
          try { sessionStorage.removeItem(RETRY_KEY); } catch { /* ignore */ }
          setError(friendlyAuthError(authError.message));
        }
        return;
      }

      // Success — clear any saved credentials and hand off.
      stopRetry();
      try { sessionStorage.removeItem(RETRY_KEY); } catch { /* ignore */ }
      setLoading(false);
      if (data.user) {
        // Track login (never block sign-in on telemetry).
        void trackLogin(data.user.id, e).catch(() => {});
      }

      // Always send the user to the add-friends flow after sign-in so they
      // can connect with their partner. They can go elsewhere from there.
      router.push('/add-friends');
    } catch {
      setLoading(false);
      setError('Something went wrong. Please try again.');
    }
  };

  // Resume auto sign-in after a page reload if we were throttled before.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(RETRY_KEY);
      if (raw) {
        const { email: e, password: p } = JSON.parse(raw);
        if (e && p) {
          setEmail(e);
          setPassword(p);
          startRetry();
        }
      }
    } catch { /* ignore */ }
    return () => stopRetry();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void trySignIn();
  };

  return (
    <>
      <div className="min-h-screen flex relative overflow-hidden">
        {/* Left side - Visual */}
        <div className="hidden lg:flex lg:w-1/2 relative bg-gradient-to-br from-pink-500 to-rose-500 items-center justify-center">
          <div className="absolute inset-0 opacity-20">
            <div className="absolute top-20 left-20 w-40 h-40 bg-white/30 rounded-full blur-3xl animate-pulse" />
            <div className="absolute bottom-20 right-20 w-60 h-60 bg-white/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
          </div>

          <div className="relative z-10 text-center px-12">
            <motion.div
              animate={{ scale: [1, 1.1, 1], rotate: [0, 5, -5, 0] }}
              transition={{ duration: 4, repeat: Infinity }}
              className="text-9xl mb-8"
            >
              💕
            </motion.div>
            <h2 className="text-4xl xl:text-5xl font-display font-black text-white mb-4">
              Welcome Back to
              <br />
              <ShinyText text="Love Dove" className="text-5xl xl:text-6xl" />
            </h2>
            <p className="text-white/80 text-lg max-w-md mx-auto leading-relaxed">
              Your love story continues here. Sign in to keep playing and connecting.
            </p>
          </div>
        </div>

        {/* Right side - Form */}
        <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-6 relative">
          <CanvasBackground />
          <GlassCard intensity="light" className="w-full max-w-md p-6 sm:p-10 relative z-10">
            <CinematicReveal direction="up">
              <div className="text-center mb-8 sm:mb-10">
                <Link href="/" className="inline-flex items-center gap-2.5 mb-5 sm:mb-6">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-pink-500 to-rose-500 flex items-center justify-center">
                    <Heart className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="white" />
                  </div>
                </Link>
                <h1 className="text-2xl sm:text-3xl font-display font-black text-gray-900 mb-2">
                  Welcome Back
                </h1>
                <p className="text-sm sm:text-base text-gray-600">Sign in to continue your love journey</p>
              </div>
            </CinematicReveal>

            <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
              <CinematicReveal direction="up" delay={0.1}>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => { setEmail(e.target.value); setError(''); }}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-rose-100/80 bg-white/80 backdrop-blur-sm text-sm focus:outline-none focus:ring-2 focus:ring-pink-500/30 focus:border-pink-300 transition-all"
                      required
                    />
                  </div>
                </div>
              </CinematicReveal>

              <CinematicReveal direction="up" delay={0.15}>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => { setPassword(e.target.value); setError(''); }}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-10 py-3 rounded-xl border border-rose-100/80 bg-white/80 backdrop-blur-sm text-sm focus:outline-none focus:ring-2 focus:ring-pink-500/30 focus:border-pink-300 transition-all"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </CinematicReveal>

              <div className="text-center">
                <Link
                  href="/auth/forgot-password"
                  className="text-xs font-semibold text-pink-600 hover:text-pink-800 hover:underline transition-colors"
                >
                  Forgot your password?
                </Link>
              </div>

              {nextRetry > 0 && (
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 p-2.5 rounded-lg">
                  <RefreshCw className="w-4 h-4 animate-spin flex-shrink-0" />
                  Signing you in automatically in {nextRetry}s… (no need to tap anything)
                </div>
              )}

              {error && nextRetry === 0 && (
                <CinematicReveal direction="up" delay={0}>
                  <p className="text-red-500 text-sm text-center bg-red-50 p-2 rounded-lg">{error}</p>
                </CinematicReveal>
              )}

              <CinematicReveal direction="up" delay={0.2}>
                <motion.button
                  type="submit"
                  disabled={loading || nextRetry > 0}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="w-full bg-gradient-to-r from-pink-500 to-rose-500 text-white py-3.5 rounded-xl font-bold text-base shadow-lg hover:shadow-xl transition-all duration-300 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : nextRetry > 0 ? (
                    <span>Auto sign-in running…</span>
                  ) : (
                    <>
                      Sign In
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </motion.button>
              </CinematicReveal>
            </form>

            <CinematicReveal direction="up" delay={0.3}>
              <p className="text-center text-sm text-gray-600 mt-6 sm:mt-8">
                Don&apos;t have an account?{' '}
                <Link href="/auth/signup" className="text-pink-600 font-bold hover:text-rose-600 transition-colors">
                  Sign Up Free
                </Link>
              </p>
            </CinematicReveal>
          </GlassCard>
        </div>
      </div>
    </>
  );
}
