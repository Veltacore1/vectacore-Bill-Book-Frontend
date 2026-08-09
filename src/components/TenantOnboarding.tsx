import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Building2, Database, LogIn, Phone, ShieldCheck,
  UserPlus, ArrowLeft, ArrowRight, Eye, EyeOff, CheckCircle,
  Sparkles, Zap, Lock
} from "lucide-react";
import { isDemoSessionAvailable, loginWithPassword, registerTextileTenant, startDemoSession } from "../api";

type TenantOnboardingProps = {
  initialMode?: "login" | "register";
  onReady: () => Promise<void>;
  onBackToLanding?: () => void;
};

type Notice = {
  kind: "success" | "error" | "info";
  text: string;
} | null;

const initialForm = {
  businessName: "",
  ownerName: "",
  mobile: "",
  email: "",
  gstin: "",
  state: "Tamil Nadu",
  city: "",
  pincode: "",
  address: "",
  invoicePrefix: "",
  password: ""
};

const REGISTER_STEPS = [
  {
    id: "account",
    title: "Create Your Account",
    subtitle: "Business details and login password — takes under a minute",
    fields: ["businessName", "ownerName", "mobile", "password"],
  },
  {
    id: "optional",
    title: "Business Details",
    subtitle: "Optional GST and location — you can skip and fill these later in Settings",
    fields: ["gstin", "state", "city", "pincode", "invoicePrefix"],
  }
];

// Animated background particles
function Particles() {
  return (
    <div className="auth3-particles" aria-hidden>
      {Array.from({ length: 18 }).map((_, i) => (
        <div key={i} className="auth3-particle" style={{
          left: `${Math.random() * 100}%`,
          animationDelay: `${Math.random() * 8}s`,
          animationDuration: `${6 + Math.random() * 6}s`,
          width: `${3 + Math.random() * 6}px`,
          height: `${3 + Math.random() * 6}px`,
          opacity: 0.15 + Math.random() * 0.25,
        }} />
      ))}
    </div>
  );
}

export default function TenantOnboarding({ initialMode = "login", onReady, onBackToLanding }: TenantOnboardingProps) {
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [form, setForm] = useState(initialForm);
  const [login, setLogin] = useState({ mobile: "", password: "" });
  const [notice, setNotice] = useState<Notice>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [step, setStep] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const demoStartedRef = useRef(false);
  const canUseDemo = isDemoSessionAvailable();

  const updateField = (field: keyof typeof initialForm, value: string) => {
    setForm(current => ({ ...current, [field]: value }));
  };

  const switchMode = (nextMode: "login" | "register") => {
    setMode(nextMode);
    setNotice(null);
    setStep(0);
  };

  const openDemo = async () => {
    setIsSaving(true);
    setNotice(null);
    try {
      await startDemoSession();
      await onReady();
      window.history.replaceState(null, "", "/app");
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Demo workspace could not be opened." });
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mobile = (params.get("mobile") || "").replace(/\D/g, "").slice(0, 10);
    if (mobile) {
      setLogin(current => ({ ...current, mobile }));
      setForm(current => ({ ...current, mobile }));
    }
    if (params.get("demo") === "1" && canUseDemo && !demoStartedRef.current) {
      demoStartedRef.current = true;
      void openDemo();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canUseDemo]);

  // OTP input handling removed — login uses mobile + password.

  const loginWithPasswordSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    setNotice(null);
    try {
      await loginWithPassword(login);
      await onReady();
      window.history.replaceState(null, "", "/app");
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Login failed. Check mobile and password." });
    } finally {
      setIsSaving(false);
    }
  };

  const canContinueRegisterStep = () => {
    if (step !== 0) return true;
    return Boolean(
      form.businessName.trim()
      && form.ownerName.trim()
      && form.mobile.trim()
      && form.password.length >= 6
    );
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    setNotice(null);
    try {
      await registerTextileTenant(form);
      await onReady();
      window.history.replaceState(null, "", "/app");
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Tenant could not be registered." });
    } finally {
      setIsSaving(false);
    }
  };

  const progress = ((step + 1) / REGISTER_STEPS.length) * 100;

  return (
    <main className="auth3-root">
      {/* Left panel */}
      <div className="auth3-left">
        <Particles />
        <div className="auth3-left-content">
          <button className="auth3-back" onClick={onBackToLanding}>
            <ArrowLeft size={16} /> Back to home
          </button>

          <div className="auth3-brand">
            <div className="auth3-logo-gem"><span>VB</span></div>
            <span className="auth3-brand-name">VastraBook</span>
          </div>

          <div className="auth3-tagline">
            <h2>The smarter way to<br /><em>run your business</em></h2>
            <p>Trusted by 1 Crore+ businesses across India for billing, inventory and payments.</p>
          </div>

          <div className="auth3-mockup-wrap">
            <img 
              src="/dashboard_mockup.png" 
              alt="VastraBook Dashboard Preview" 
              className="auth3-mockup-img" 
            />
          </div>

          <div className="auth3-benefits">
            <div className="auth3-benefit">
              <div className="auth3-benefit-icon"><Zap size={17} /></div>
              <div>
                <strong>Lightning Fast Setup</strong>
                <span>Go live in under 2 minutes</span>
              </div>
            </div>
            <div className="auth3-benefit">
              <div className="auth3-benefit-icon"><Database size={17} /></div>
              <div>
                <strong>Postgres-Backed</strong>
                <span>Real data, isolated per business</span>
              </div>
            </div>
            <div className="auth3-benefit">
              <div className="auth3-benefit-icon"><ShieldCheck size={17} /></div>
              <div>
                <strong>Bank-Grade Security</strong>
                <span>AES-256 encryption, daily backups</span>
              </div>
            </div>
            <div className="auth3-benefit">
              <div className="auth3-benefit-icon"><Building2 size={17} /></div>
              <div>
                <strong>Multi-Branch Ready</strong>
                <span>Manage multiple locations easily</span>
              </div>
            </div>
          </div>

          {canUseDemo && (
            <button className="auth3-demo-btn" onClick={openDemo} disabled={isSaving}>
              <Sparkles size={16} />
              Try the CSM SILKS demo
            </button>
          )}

          {/* Floating testimonial */}
          <div className="auth3-testi">
            <div className="auth3-testi-stars">★★★★★</div>
            <p>"Increased turnover by 40%. Best billing software for Indian businesses."</p>
            <span>— Mohit Jain, Arihanth Enterprises</span>
          </div>
        </div>
      </div>

      {/* Right panel */}
      <div className="auth3-right">
        <div className="auth3-form-container">
          {/* Tab switcher */}
          <div className="auth3-tabs">
            <button
              className={`auth3-tab ${mode === "login" ? "active" : ""}`}
              onClick={() => switchMode("login")}
            >
              <LogIn size={16} /> Login
            </button>
            <button
              className={`auth3-tab ${mode === "register" ? "active" : ""}`}
              onClick={() => switchMode("register")}
            >
              <UserPlus size={16} /> Register
            </button>
            <div className="auth3-tab-slider" style={{ left: mode === "login" ? "4px" : "50%" }} />
          </div>

          {/* LOGIN FORM */}
          {mode === "login" && (
            <form className="auth3-form" onSubmit={loginWithPasswordSubmit}>
              <div className="auth3-form-header">
                <h1>Welcome back</h1>
                <p>Sign in with your mobile number and password</p>
              </div>

              <div className="auth3-field">
                <label>Mobile Number</label>
                <div className="auth3-input-wrap">
                  <span className="auth3-input-prefix"><Phone size={16} /> +91</span>
                  <input
                    type="tel"
                    value={login.mobile}
                    onChange={e => setLogin(l => ({ ...l, mobile: e.target.value.replace(/\D/g, "").slice(0, 10) }))}
                    required
                    inputMode="tel"
                    placeholder="9876543210"
                    className="auth3-input auth3-input--with-prefix"
                  />
                </div>
              </div>

              <div className="auth3-field">
                <label>Password</label>
                <div className="auth3-input-wrap">
                  <span className="auth3-input-prefix"><Lock size={16} /></span>
                  <input
                    type={showLoginPassword ? "text" : "password"}
                    value={login.password}
                    onChange={e => setLogin(l => ({ ...l, password: e.target.value }))}
                    required
                    placeholder="Your account password"
                    className="auth3-input auth3-input--with-prefix auth3-input--with-suffix"
                  />
                  <button type="button" className="auth3-input-eye" onClick={() => setShowLoginPassword(!showLoginPassword)}>
                    {showLoginPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {notice && (
                <div className={`auth3-notice auth3-notice--${notice.kind}`}>
                  {notice.kind === "success" ? <CheckCircle size={15} /> : null}
                  {notice.text}
                </div>
              )}

              <div className="auth3-actions">
                <button
                  className="auth3-submit"
                  disabled={isSaving || !login.mobile || login.password.length < 6}
                  type="submit"
                >
                  {isSaving ? (
                    <span className="auth3-spinner" />
                  ) : (
                    <><LogIn size={17} /> Sign In</>
                  )}
                </button>
              </div>

              <p className="auth3-switch-hint">
                New to VastraBook?{" "}
                <button type="button" onClick={() => switchMode("register")}>Create account →</button>
              </p>
            </form>
          )}

          {/* REGISTER FORM — Stepped */}
          {mode === "register" && (
            <form className="auth3-form" onSubmit={step < REGISTER_STEPS.length - 1 ? e => { e.preventDefault(); if (canContinueRegisterStep()) setStep(s => s + 1); } : submit}>
              <div className="auth3-form-header">
                <h1>{REGISTER_STEPS[step].title}</h1>
                <p>{REGISTER_STEPS[step].subtitle}</p>
              </div>

              {/* Progress bar */}
              <div className="auth3-progress-bar">
                <div className="auth3-progress-fill" style={{ width: `${progress}%` }} />
                <div className="auth3-progress-steps">
                  {REGISTER_STEPS.map((s, i) => (
                    <div key={i} className={`auth3-progress-dot ${i <= step ? "done" : ""}`} />
                  ))}
                </div>
              </div>

              {step === 0 && (
                <>
                  <div className="auth3-field">
                    <label>Business Name *</label>
                    <input className="auth3-input" value={form.businessName} onChange={e => updateField("businessName", e.target.value)} required placeholder="e.g. Arihanth Textiles Pvt Ltd" />
                  </div>
                  <div className="auth3-field">
                    <label>Owner / Manager Name *</label>
                    <input className="auth3-input" value={form.ownerName} onChange={e => updateField("ownerName", e.target.value)} required placeholder="Your full name" />
                  </div>
                  <div className="auth3-field">
                    <label>Mobile Number *</label>
                    <div className="auth3-input-wrap">
                      <span className="auth3-input-prefix"><Phone size={16} /> +91</span>
                      <input className="auth3-input auth3-input--with-prefix" value={form.mobile} onChange={e => updateField("mobile", e.target.value.replace(/\D/g, "").slice(0, 10))} required inputMode="tel" placeholder="9876543210" />
                    </div>
                  </div>
                  <div className="auth3-field">
                    <label>Password *</label>
                    <div className="auth3-input-wrap">
                      <input
                        className="auth3-input auth3-input--with-suffix"
                        type={showPassword ? "text" : "password"}
                        value={form.password}
                        onChange={e => updateField("password", e.target.value)}
                        required
                        minLength={6}
                        placeholder="At least 6 characters"
                      />
                      <button type="button" className="auth3-input-eye" onClick={() => setShowPassword(!showPassword)}>
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    <span className="auth3-hint">Use this password to sign in next time — no OTP needed.</span>
                  </div>
                </>
              )}

              {step === 1 && (
                <>
                  <div className="auth3-field">
                    <label>GSTIN</label>
                    <input className="auth3-input" value={form.gstin} onChange={e => updateField("gstin", e.target.value.toUpperCase())} placeholder="Optional — add later in Settings" maxLength={15} />
                  </div>
                  <div className="auth3-row">
                    <div className="auth3-field">
                      <label>State</label>
                      <input className="auth3-input" value={form.state} onChange={e => updateField("state", e.target.value)} />
                    </div>
                    <div className="auth3-field">
                      <label>City</label>
                      <input className="auth3-input" value={form.city} onChange={e => updateField("city", e.target.value)} placeholder="Your city" />
                    </div>
                  </div>
                  <div className="auth3-field">
                    <label>Pincode</label>
                    <input className="auth3-input" value={form.pincode} onChange={e => updateField("pincode", e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="600001" inputMode="numeric" maxLength={6} />
                  </div>
                  <div className="auth3-field">
                    <label>Invoice Prefix</label>
                    <input className="auth3-input" value={form.invoicePrefix} onChange={e => updateField("invoicePrefix", e.target.value.toUpperCase())} placeholder="INV (optional)" maxLength={6} />
                  </div>

                  <div className="auth3-summary-card">
                    <h4>Ready to start</h4>
                    <div className="auth3-summary-row"><span>Business</span><strong>{form.businessName}</strong></div>
                    <div className="auth3-summary-row"><span>Mobile</span><strong>+91 {form.mobile}</strong></div>
                  </div>
                </>
              )}

              {notice && (
                <div className={`auth3-notice auth3-notice--${notice.kind}`}>
                  {notice.text}
                </div>
              )}

              <div className="auth3-nav-btns">
                {step > 0 && (
                  <button type="button" className="auth3-back-step" onClick={() => setStep(s => s - 1)}>
                    <ArrowLeft size={16} /> Back
                  </button>
                )}
                <button className="auth3-submit" disabled={isSaving || (step === 0 && !canContinueRegisterStep())} type="submit">
                  {isSaving ? (
                    <span className="auth3-spinner" />
                  ) : step < REGISTER_STEPS.length - 1 ? (
                    <>Continue <ArrowRight size={17} /></>
                  ) : (
                    <><Sparkles size={17} /> Start Using VastraBook</>
                  )}
                </button>
              </div>

              <p className="auth3-switch-hint">
                Already have an account?{" "}
                <button type="button" onClick={() => switchMode("login")}>Login →</button>
              </p>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
