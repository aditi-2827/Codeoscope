"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/AuthContext";
import { normalizeEmail, isValidEmailFormat } from "@/lib/authValidation";
import type { AuthErrors } from "@/lib/authValidation";
import styles from "./login.module.css";

export default function LoginPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<AuthErrors>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [notConfirmed, setNotConfirmed] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!authLoading && user) router.replace("/editor");
  }, [user, authLoading, router]);

  const handleResend = async () => {
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail || !isValidEmailFormat(normalizedEmail)) {
      setError("Enter a valid email address first.");
      return;
    }
    setResending(true);
    setError("");
    try {
      await supabase.auth.resend({
        type: "signup",
        email: normalizedEmail,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      setError("A new confirmation link was sent to your inbox.");
      setNotConfirmed(false);
    } catch {
      setError("Could not resend the confirmation link. Please try again.");
    } finally {
      setResending(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotConfirmed(false);

    const fe: AuthErrors = {};
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) {
      fe.email = "Please enter your email address.";
    } else if (!isValidEmailFormat(normalizedEmail)) {
      fe.email = "Enter a valid email address (must contain @ and a domain, e.g. name@domain.com).";
    }
    if (!password) {
      fe.password = "Please enter your password.";
    } else if (password.length < 8) {
      fe.password = "Password must be at least 8 characters.";
    } else if (password.length > 72) {
      fe.password = "Password cannot exceed 72 characters.";
    }
    setFieldErrors(fe);
    if (Object.keys(fe).length > 0) return;

    setLoading(true);
    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (authError) {
        if (authError.message.includes("Invalid login credentials")) {
          setError("Incorrect email or password. Please try again.");
        } else if (authError.message.includes("Email not confirmed")) {
          setError("Please confirm your email first — a link was sent to your inbox.");
          setNotConfirmed(true);
        } else {
          setError(authError.message);
        }
        return;
      }

      if (data.session) router.push("/editor");
    } catch {
      setError("Could not connect to authentication server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) return <div className={styles.page} />;

  return (
    <div className={styles.page}>
      {/* ── Left Panel ─────────────────────────────────────────────────── */}
      <div className={styles.leftPanel}>
        <div className={styles.leftGlow} />
        <div className={styles.leftGlow2} />

        <div className={styles.leftContent}>
          <div className={styles.logo}>
            <div className={styles.logoIcon}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path d="M8 6L3 12L8 18" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M16 6L21 12L16 18" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M12 4L10 20" stroke="rgba(255,255,255,0.5)" strokeWidth="2" strokeLinecap="round"/>
              </svg>
            </div>
            <span className={styles.logoText}>Codeoscope</span>
          </div>

          <h1 className={styles.leftHeading}>Welcome Back</h1>
          <p className={styles.leftSubtext}>
            Sign in to run code, visualize algorithms, and analyse complexity.
          </p>

          <div className={styles.steps}>
            <div className={styles.step}>
              <span className={styles.stepNum}>1</span>
              <span className={styles.stepText}>Sign in to your account</span>
            </div>
            <div className={styles.step}>
              <span className={styles.stepNum}>2</span>
              <span className={styles.stepText}>Write & run your code</span>
            </div>
            <div className={styles.step}>
              <span className={styles.stepNum}>3</span>
              <span className={styles.stepText}>Visualize & analyze</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Right Panel ────────────────────────────────────────────────── */}
      <div className={styles.rightPanel}>
        <div className={styles.formContainer}>
          <h2 className={styles.formTitle}>Sign In</h2>
          <p className={styles.formSubtitle}>Enter your credentials to access your account.</p>

          {error && (
            <div className={styles.errorBox}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10"/>
                <line x1="15" y1="9" x2="9" y2="15"/>
                <line x1="9" y1="9" x2="15" y2="15"/>
              </svg>
              <span>
                {error}
                {notConfirmed && (
                  <button type="button" className={styles.resendBtn} onClick={handleResend} disabled={resending || loading}>
                    {resending ? "Sending…" : "Resend confirmation link"}
                  </button>
                )}
              </span>
            </div>
          )}

          <form onSubmit={handleLogin} className={styles.form}>
            <div className={styles.fieldGroup}>
              <label htmlFor="email" className={styles.fieldLabel}>Email</label>
              <input
                id="email"
                className={`${styles.fieldInput} ${fieldErrors.email ? styles.fieldInputError : ""}`}
                type="email"
                placeholder="eg. john@example.com"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) { const fe = { ...fieldErrors }; delete fe.email; setFieldErrors(fe); }
                }}
                disabled={loading}
              />
              {fieldErrors.email && <span className={styles.fieldError}>{fieldErrors.email}</span>}
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="password" className={styles.fieldLabel}>Password</label>
              <input
                id="password"
                className={`${styles.fieldInput} ${fieldErrors.password ? styles.fieldInputError : ""}`}
                type="password"
                placeholder="Enter your password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) { const fe = { ...fieldErrors }; delete fe.password; setFieldErrors(fe); }
                }}
                disabled={loading}
              />
              {fieldErrors.password && <span className={styles.fieldError}>{fieldErrors.password}</span>}
            </div>

            <button type="submit" className={styles.submitBtn} disabled={loading}>
              {loading ? (
                <><span className={styles.btnSpinner} /> Signing in…</>
              ) : (
                "Sign In"
              )}
            </button>
          </form>

          <p className={styles.footerText}>
            Don&apos;t have an account?{" "}
            <Link href="/register" className={styles.footerLink}>Sign Up</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
