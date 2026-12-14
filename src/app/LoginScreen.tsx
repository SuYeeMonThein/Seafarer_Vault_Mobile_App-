import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { AlertCircle, Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { AnchorLogo } from "./AnchorLogo";
import { api, type User as AuthUser } from "./api";

type Mode = "login" | "signup";

function Field({
  icon: Icon,
  type,
  placeholder,
  value,
  onChange,
  autoComplete,
  trailing,
}: {
  icon: typeof Mail;
  type: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  trailing?: ReactNode;
}) {
  return (
    <label
      className="flex items-center gap-3 px-4 rounded-2xl transition-all focus-within:ring-2 focus-within:ring-[#4D96FF]"
      style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)" }}
    >
      <Icon className="w-4 h-4 text-white/50 flex-shrink-0" />
      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        required
        className="flex-1 bg-transparent py-3.5 text-sm text-white placeholder:text-white/40 outline-none"
      />
      {trailing}
    </label>
  );
}

export function LoginScreen({ onAuthenticated }: { onAuthenticated: (user: AuthUser) => void }) {
  const [mode, setMode] = useState<Mode>("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [demo, setDemo] = useState<{ email: string; password: string } | null>(null);

  useEffect(() => {
    api.authConfig().then((c) => setDemo(c.demo)).catch(() => {});
  }, []);

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === "signup" && password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    setSubmitting(true);
    try {
      const { user } =
        mode === "login" ? await api.login(email, password) : await api.signup(fullName, email, password);
      onAuthenticated(user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = () => {
    if (!demo) return;
    switchMode("login");
    setEmail(demo.email);
    setPassword(demo.password);
  };

  return (
    <div
      className="absolute inset-0 z-90 flex flex-col overflow-y-auto"
      style={{ background: "linear-gradient(135deg, #0d1b2a 0%, #1a2b3c 50%, #0f2744 100%)", scrollbarWidth: "none" }}
    >
      <div className="flex flex-col items-center pt-20 pb-8 gap-3">
        <AnchorLogo size={72} />
        <div className="text-center">
          <h1 className="text-white text-2xl font-bold tracking-wide">ANCHOR</h1>
          <p className="text-[#7CB9FF] text-xs font-mono mt-1">Journey to The Ocean</p>
        </div>
      </div>

      <div className="px-6 flex-1 flex flex-col">
        {/* Mode toggle */}
        <div className="flex p-1 rounded-2xl mb-6" style={{ background: "rgba(255,255,255,0.06)" }}>
          {(["login", "signup"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => switchMode(m)}
              className="flex-1 py-2.5 rounded-xl text-xs font-semibold font-mono uppercase tracking-wide transition-all"
              style={mode === m ? { background: "#4D96FF", color: "#fff" } : { color: "rgba(255,255,255,0.5)" }}
            >
              {m === "login" ? "Sign In" : "Create Account"}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="flex flex-col gap-3">
          {mode === "signup" && (
            <Field icon={User} type="text" placeholder="Full name" value={fullName} onChange={setFullName} autoComplete="name" />
          )}
          <Field icon={Mail} type="email" placeholder="Email address" value={email} onChange={setEmail} autoComplete="email" />
          <Field
            icon={Lock}
            type={showPassword ? "text" : "password"}
            placeholder={mode === "signup" ? "Password (8+ characters)" : "Password"}
            value={password}
            onChange={setPassword}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            trailing={
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="text-white/50 hover:text-white/80"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
          />

          {error && (
            <div
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl"
              style={{ background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.3)" }}
              role="alert"
            >
              <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
              <span className="text-red-300 text-xs">{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 py-3.5 mt-2 rounded-2xl font-semibold text-sm text-white transition-all active:scale-95 disabled:opacity-60"
            style={{
              background: "linear-gradient(135deg, #4D96FF 0%, #2D6FCC 100%)",
              boxShadow: "0 4px 20px rgba(77,150,255,0.35)",
            }}
          >
            {submitting && <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />}
            {mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>

        {demo && (
          <button
            type="button"
            onClick={fillDemo}
            className="mt-6 mx-auto px-4 py-2 rounded-xl text-[11px] font-mono text-[#7CB9FF] hover:bg-white/5"
          >
            Try the demo account →
          </button>
        )}

        <p className="mt-auto pb-8 pt-6 text-center text-white/30 text-[10px] font-mono">
          Seafarer Vault v2.4.1 · IMO Compliant
        </p>
      </div>
    </div>
  );
}
