import { useState, useRef, useEffect, type Dispatch, type SetStateAction } from "react";
import {
  User,
  FileText,
  Clock,
  Bell,
  LayoutDashboard,
  Camera,
  ChevronRight,
  Plus,
  Download,
  Ship,
  CheckCircle2,
  AlertCircle,
  Circle,
  Settings,
  TrendingUp,
  AlertTriangle,
  Info,
  X,
  Mail,
  Phone,
  Globe,
  MapPin,
  Award,
  LogOut,
  ChevronDown,
  Shield,
  Star,
  Edit3,
  ArrowUp,
  Check,
} from "lucide-react";
import { AnchorLogo } from "./AnchorLogo";
import { LoginScreen } from "./LoginScreen";
import { api, setUnauthorizedHandler, type Alert, type Certificate, type Profile, type VaultDocument, type Vessel, type Voyage } from "./api";

type Screen = "dashboard" | "seatime" | "resume" | "notifications" | "profile";

function Avatar({ url, name }: { url?: string; name: string }) {
  if (url) return <img src={url} alt={name} className="w-full h-full object-cover" />;
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  return (
    <div className="w-full h-full flex items-center justify-center text-white font-bold text-xl" style={{ background: "#2a5080" }}>
      {initials || "?"}
    </div>
  );
}


function SplashScreen({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 1600);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <div
      className="absolute inset-0 z-100 flex flex-col items-center justify-center gap-4"
      style={{ background: "linear-gradient(135deg, #0d1b2a 0%, #1a2b3c 50%, #0f2744 100%)" }}
    >
      <AnchorLogo size={96} className="animate-pulse" />
      <div className="text-center">
        <h1 className="text-white text-2xl font-bold tracking-wide">ANCHOR</h1>
        <p className="text-[#7CB9FF] text-xs font-mono mt-1">Journey to The Ocean</p>
      </div>
      <div className="mt-4 w-8 h-8 border-2 border-white/20 border-t-[#4D96FF] rounded-full animate-spin" />
    </div>
  );
}

const NAV_ITEMS: { id: Screen; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "seatime", label: "Sea Time", icon: Clock },
  { id: "resume", label: "Resume", icon: FileText },
  { id: "notifications", label: "Alerts", icon: Bell },
  { id: "profile", label: "Profile", icon: User },
];





function StatusDot({ status }: { status: string }) {
  if (status === "valid") {
    return (
      <span className="flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
      </span>
    );
  }
  if (status === "warning") {
    return (
      <span className="flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full bg-amber-400 flex-shrink-0" />
        <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5">
      <span className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />
      <Circle className="w-3.5 h-3.5 text-red-500" />
    </span>
  );
}

function CircularRing({
  value,
  max,
  label,
  sublabel,
  color = "#4D96FF",
  size = 120,
}: {
  value: number;
  max: number;
  label: string;
  sublabel: string;
  color?: string;
  size?: number;
}) {
  const r = 46;
  const cx = 60;
  const cy = 60;
  const circumference = 2 * Math.PI * r;
  const pct = Math.min(value / max, 1);
  const offset = circumference * (1 - pct);

  return (
    <div className="flex flex-col items-center gap-2">
      <svg width={size} height={size} viewBox="0 0 120 120">
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="8"
        />
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 60 60)"
          style={{ transition: "stroke-dashoffset 0.6s ease" }}
        />
        <text
          x={cx}
          y={cy - 6}
          textAnchor="middle"
          fill="white"
          fontSize="18"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
        >
          {value.toLocaleString()}
        </text>
        <text
          x={cx}
          y={cy + 10}
          textAnchor="middle"
          fill="rgba(255,255,255,0.6)"
          fontSize="8"
          fontFamily="Inter, sans-serif"
        >
          days
        </text>
      </svg>
      <div className="text-center">
        <p className="text-white text-xs font-semibold leading-tight">{label}</p>
        <p className="text-white/50 text-[10px] mt-0.5 font-mono">{sublabel}</p>
      </div>
    </div>
  );
}


const ALERT_META = {
  critical: { color: "#EF4444", bg: "#FEF2F2", border: "#FECACA", icon: AlertTriangle, label: "Critical" },
  warning:  { color: "#F59E0B", bg: "#FFFBEB", border: "#FDE68A", icon: AlertCircle,  label: "Warning"  },
  info:     { color: "#4D96FF", bg: "#EFF6FF", border: "#BFDBFE", icon: Info,          label: "Info"     },
  success:  { color: "#10B981", bg: "#ECFDF5", border: "#A7F3D0", icon: CheckCircle2,  label: "Done"     },
};

function NotificationsScreen({
  alerts,
  setAlerts,
}: {
  alerts: Alert[];
  setAlerts: Dispatch<SetStateAction<Alert[]>>;
}) {
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const unreadCount = alerts.filter((a) => !a.read).length;
  const visible = filter === "unread" ? alerts.filter((a) => !a.read) : alerts;

  // Optimistic updates; the server is the source of truth and is re-read on failure.
  const resync = () => api.getAlerts().then(setAlerts).catch(console.error);
  const markAllRead = () => {
    setAlerts((prev) => prev.map((a) => ({ ...a, read: true })));
    api.markAllAlertsRead().catch(resync);
  };
  const dismiss = (id: number) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
    api.dismissAlert(id).catch(resync);
  };
  const markRead = (id: number) => {
    const alert = alerts.find((a) => a.id === id);
    if (!alert || alert.read) return;
    setAlerts((prev) => prev.map((a) => a.id === id ? { ...a, read: true } : a));
    api.markAlertRead(id).catch(resync);
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto" style={{ scrollbarWidth: "none" }}>
      {/* Summary Banner */}
      <div
        className="mx-4 mt-4 rounded-2xl p-4 flex items-center justify-between"
        style={{ background: "linear-gradient(135deg, #1A2B3C 0%, #1e3a5a 100%)" }}
      >
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center relative">
            <Bell className="w-5 h-5 text-white" />
            {unreadCount > 0 && (
              <span
                className="absolute -top-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white font-mono"
                style={{ background: "#EF4444" }}
              >
                {unreadCount}
              </span>
            )}
          </div>
          <div>
            <p className="text-white font-bold text-sm">{unreadCount} Unread Alerts</p>
            <p className="text-white/50 text-[11px] font-mono">
              {alerts.filter((a) => a.type === "critical" || a.type === "warning").length} require action
            </p>
          </div>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllRead}
            className="text-[#4D96FF] text-xs font-semibold"
          >
            Mark all read
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 px-4 mt-4">
        {(["all", "unread"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className="px-4 py-1.5 rounded-full text-xs font-semibold font-mono uppercase tracking-wide transition-all"
            style={
              filter === tab
                ? { background: "#1A2B3C", color: "#fff" }
                : { background: "#E8EDF2", color: "#6B7A8D" }
            }
          >
            {tab === "all" ? `All (${alerts.length})` : `Unread (${unreadCount})`}
          </button>
        ))}
      </div>

      {/* Alert Cards */}
      <div className="px-4 pt-4 flex flex-col gap-2.5">
        {visible.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <div className="w-14 h-14 rounded-2xl bg-[#E8EDF2] flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7 text-emerald-500" />
            </div>
            <p className="text-[#6B7A8D] text-sm font-semibold">All caught up!</p>
            <p className="text-[#6B7A8D] text-xs font-mono">No unread alerts.</p>
          </div>
        )}
        {visible.map((alert) => {
          const meta = ALERT_META[alert.type as keyof typeof ALERT_META];
          const Icon = meta.icon;
          return (
            <div
              key={alert.id}
              onClick={() => markRead(alert.id)}
              className="rounded-2xl overflow-hidden transition-all active:scale-98 cursor-pointer"
              style={{
                background: "#fff",
                boxShadow: "0 2px 12px rgba(26,43,60,0.07)",
                border: alert.read ? "1px solid rgba(26,43,60,0.08)" : `1px solid ${meta.border}`,
              }}
            >
              <div
                className="px-4 py-3 flex items-start gap-3"
                style={{ background: alert.read ? "transparent" : meta.bg }}
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5"
                  style={{ background: meta.color + "20" }}
                >
                  <Icon className="w-4.5 h-4.5" style={{ color: meta.color, width: 18, height: 18 }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <p className="text-[#2C3E50] text-sm font-bold leading-tight truncate">{alert.title}</p>
                    <button
                      onClick={(e) => { e.stopPropagation(); dismiss(alert.id); }}
                      className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center hover:bg-black/10"
                    >
                      <X className="w-3 h-3 text-[#6B7A8D]" />
                    </button>
                  </div>
                  <p className="text-[#6B7A8D] text-xs leading-relaxed">{alert.body}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wide"
                      style={{ background: meta.color + "18", color: meta.color }}
                    >
                      {meta.label}
                    </span>
                    <span className="text-[#6B7A8D] text-[10px] font-mono">{alert.time}</span>
                    {!alert.read && (
                      <span className="ml-auto w-2 h-2 rounded-full flex-shrink-0" style={{ background: meta.color }} />
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="h-6" />
    </div>
  );
}

const MARITIME_RANKS = [
  { title: "Ordinary Seaman",   code: "OS",  stcw: "—",       tier: 1 },
  { title: "Able Seaman",       code: "AB",  stcw: "II/4",    tier: 1 },
  { title: "Bosun",             code: "BSN", stcw: "II/4",    tier: 2 },
  { title: "Officer of the Watch", code: "OOW", stcw: "II/1", tier: 2 },
  { title: "Second Officer",    code: "2/O", stcw: "II/1",    tier: 3 },
  { title: "Chief Mate",        code: "C/M", stcw: "II/2",    tier: 3 },
  { title: "Master",            code: "MST", stcw: "II/2",    tier: 4 },
];

const RANK_REQS: Record<string, string[]> = {
  "Master": [
    "36 months sea service as deck officer",
    "12 months as Chief Mate",
    "Master STCW Certificate (II/2)",
    "Valid medical certificate",
    "GMDSS GOC endorsement",
  ],
  "Chief Mate": [
    "12 months approved seagoing service",
    "Chief Mate STCW Certificate (II/2)",
    "Valid medical certificate",
    "BRM / Leadership course",
  ],
  "Second Officer": [
    "12 months seagoing service as OOW",
    "STCW II/1 endorsement",
    "ARPA / ECDIS certification",
  ],
};

function RankUpModal({
  currentRank,
  onClose,
  onConfirm,
}: {
  currentRank: string;
  onClose: () => void;
  onConfirm: (rank: string) => void;
}) {
  const currentIdx = MARITIME_RANKS.findIndex((r) => r.title === currentRank);
  const [selected, setSelected] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const handleConfirm = () => {
    if (!selected) return;
    setConfirmed(true);
    setTimeout(() => {
      onConfirm(selected);
      onClose();
    }, 1200);
  };

  const reqs = selected ? RANK_REQS[selected] : null;

  return (
    <div
      className="absolute inset-0 z-50 flex flex-col justify-end"
      style={{ background: "rgba(10,18,28,0.72)", backdropFilter: "blur(4px)" }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="rounded-t-3xl overflow-hidden flex flex-col"
        style={{ background: "#F5F7FA", maxHeight: "82%" }}
      >
        {/* Handle */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-[#CBD5E0]" />
        </div>

        {/* Header */}
        <div className="px-5 py-3 flex items-center justify-between border-b border-[#E8EDF2]">
          <div>
            <h3 className="text-[#2C3E50] font-bold text-base">Rank Up</h3>
            <p className="text-[#6B7A8D] text-xs font-mono mt-0.5">Current: {currentRank}</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#E8EDF2] flex items-center justify-center"
          >
            <X className="w-4 h-4 text-[#6B7A8D]" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 flex flex-col gap-3" style={{ scrollbarWidth: "none" }}>
          {/* Rank Ladder */}
          <p className="text-[#6B7A8D] text-[10px] font-mono uppercase tracking-widest">Select Your New Rank</p>
          <div className="flex flex-col gap-2">
            {MARITIME_RANKS.map((rank, idx) => {
              const isCurrent = rank.title === currentRank;
              const isBelow = idx < currentIdx;
              const isAbove = idx > currentIdx;
              const isSelected = selected === rank.title;
              const isNextUp = idx === currentIdx + 1;

              return (
                <button
                  key={rank.title}
                  disabled={isCurrent || isBelow}
                  onClick={() => !isCurrent && !isBelow && setSelected(rank.title)}
                  className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-left transition-all"
                  style={{
                    background: isSelected
                      ? "#1A2B3C"
                      : isCurrent
                      ? "#EFF6FF"
                      : isBelow
                      ? "#F9FAFB"
                      : "#fff",
                    border: isSelected
                      ? "2px solid #4D96FF"
                      : isCurrent
                      ? "2px solid #4D96FF"
                      : "2px solid transparent",
                    opacity: isBelow ? 0.45 : 1,
                    boxShadow: isSelected ? "0 4px 16px rgba(77,150,255,0.25)" : "0 1px 6px rgba(26,43,60,0.07)",
                  }}
                >
                  {/* Tier pip */}
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{
                      background: isSelected
                        ? "rgba(77,150,255,0.25)"
                        : isCurrent
                        ? "#DBEAFE"
                        : isBelow
                        ? "#F0F5FA"
                        : "#F0F5FF",
                    }}
                  >
                    {Array.from({ length: rank.tier }).map((_, i) => (
                      <span
                        key={i}
                        className="absolute"
                        style={{
                          width: 5,
                          height: 5,
                          borderRadius: 99,
                          background: isSelected ? "#4D96FF" : isCurrent ? "#4D96FF" : "#CBD5E0",
                          transform: `translateY(${(i - (rank.tier - 1) / 2) * 7}px)`,
                          position: "relative",
                          margin: "0 1px",
                          display: "inline-block",
                        }}
                      />
                    ))}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="text-sm font-bold"
                        style={{ color: isSelected ? "#fff" : isCurrent ? "#4D96FF" : "#2C3E50" }}
                      >
                        {rank.title}
                      </span>
                      {isCurrent && (
                        <span className="px-1.5 py-0.5 rounded-md text-[9px] font-mono font-bold uppercase tracking-wide text-[#4D96FF]" style={{ background: "#DBEAFE" }}>
                          Current
                        </span>
                      )}
                      {isNextUp && !isCurrent && (
                        <span className="px-1.5 py-0.5 rounded-md text-[9px] font-mono font-bold uppercase tracking-wide text-emerald-700" style={{ background: "#D1FAE5" }}>
                          Next
                        </span>
                      )}
                    </div>
                    <span
                      className="text-[10px] font-mono"
                      style={{ color: isSelected ? "rgba(255,255,255,0.55)" : "#6B7A8D" }}
                    >
                      STCW {rank.stcw} · {rank.code}
                    </span>
                  </div>

                  {isAbove && !isCurrent && (
                    <ArrowUp
                      className="w-4 h-4 flex-shrink-0"
                      style={{ color: isSelected ? "#4D96FF" : "#CBD5E0" }}
                    />
                  )}
                  {isSelected && (
                    <div className="w-5 h-5 rounded-full bg-[#4D96FF] flex items-center justify-center flex-shrink-0">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Requirements */}
          {reqs && (
            <div
              className="rounded-xl p-3.5 mt-1"
              style={{ background: "#EFF6FF", border: "1px solid #BFDBFE" }}
            >
              <p className="text-[#4D96FF] text-[10px] font-mono font-bold uppercase tracking-widest mb-2">
                Requirements for {selected}
              </p>
              <div className="flex flex-col gap-1.5">
                {reqs.map((req) => (
                  <div key={req} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#4D96FF] flex-shrink-0 mt-0.5" />
                    <span className="text-[#2C3E50] text-xs">{req}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Confirm Button */}
          <button
            onClick={handleConfirm}
            disabled={!selected || confirmed}
            className="w-full flex items-center justify-center gap-2.5 py-4 rounded-2xl font-semibold text-sm text-white transition-all active:scale-95 disabled:opacity-50 mt-1"
            style={{
              background: confirmed
                ? "#10B981"
                : "linear-gradient(135deg, #4D96FF 0%, #2D6FCC 100%)",
              boxShadow: selected ? "0 4px 20px rgba(77,150,255,0.35)" : "none",
            }}
          >
            {confirmed ? (
              <>
                <Check className="w-5 h-5" />
                Rank Updated!
              </>
            ) : (
              <>
                <TrendingUp className="w-5 h-5" />
                {selected ? `Confirm Rank: ${selected}` : "Select a rank above"}
              </>
            )}
          </button>
          <div className="h-2" />
        </div>
      </div>
    </div>
  );
}



const settingsGroups = (p: Profile) => [
  {
    label: "Account",
    items: [
      { icon: Mail, label: "Email Address", value: p.email },
      { icon: Phone, label: "Phone Number", value: p.phone },
      { icon: MapPin, label: "Home Port", value: p.homePort },
      { icon: Globe, label: "Nationality", value: p.nationality },
    ],
  },
  {
    label: "Preferences",
    items: [
      { icon: Bell, label: "Push Notifications", value: p.pushNotifications ? "Enabled" : "Disabled" },
      { icon: Shield, label: "Two-Factor Auth", value: p.twoFactor ? "Active" : "Off" },
      { icon: Globe, label: "Language", value: p.language },
    ],
  },
];

function ProfileScreen({
  initialTab = "overview",
  onSignOut,
  profile,
  onProfileChange,
}: {
  initialTab?: "overview" | "certs" | "settings";
  onSignOut: () => void;
  profile: Profile;
  onProfileChange: (p: Profile) => void;
}) {
  const [tab, setTab] = useState<"overview" | "certs" | "settings">(initialTab);
  const [certs, setCerts] = useState<Certificate[]>([]);
  const [canAddCert, setCanAddCert] = useState(false);
  const [showRankModal, setShowRankModal] = useState(false);
  const [justUpdated, setJustUpdated] = useState(false);
  const rank = profile.rank;

  useEffect(() => {
    api.getCertificates()
      .then((r) => { setCerts(r.certificates); setCanAddCert(r.canAddMore); })
      .catch(console.error);
  }, []);

  const handleRankConfirm = async (newRank: string) => {
    try {
      onProfileChange(await api.updateProfile({ rank: newRank }));
      setJustUpdated(true);
      setTimeout(() => setJustUpdated(false), 3000);
    } catch (e) {
      window.alert((e as Error).message);
    }
  };

  const addCert = async () => {
    try {
      await api.addCertificate();
      const r = await api.getCertificates();
      setCerts(r.certificates);
      setCanAddCert(r.canAddMore);
    } catch (e) {
      window.alert((e as Error).message);
    }
  };

  const handleSignOut = () => {
    if (window.confirm("Sign out of Seafarer Vault?")) onSignOut();
  };

  return (
    <div className="flex flex-col h-full overflow-hidden relative">
      <div className="flex flex-col flex-1 overflow-y-auto" style={{ scrollbarWidth: "none" }}>
      {/* Hero */}
      <div
        className="mx-4 mt-4 rounded-2xl overflow-hidden"
        style={{ background: "linear-gradient(135deg, #1A2B3C 0%, #1e3a5a 60%, #243f60 100%)" }}
      >
        <div className="px-5 pt-5 pb-4 flex items-center gap-4">
          <div className="relative flex-shrink-0">
            <div className="w-20 h-20 rounded-2xl overflow-hidden ring-2 ring-white/20">
              <Avatar url={profile.avatarUrl} name={profile.fullName} />
            </div>
            <button
              className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full flex items-center justify-center"
              style={{ background: "#4D96FF", boxShadow: "0 2px 8px rgba(77,150,255,0.5)" }}
            >
              <Edit3 className="w-3 h-3 text-white" />
            </button>
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-white text-xl font-bold">{profile.fullName}</h2>

            {/* Tappable rank badge */}
            <button
              onClick={() => setShowRankModal(true)}
              className="flex items-center gap-1.5 mt-1 group"
            >
              <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              <span className="text-amber-300 text-xs font-semibold">{rank}</span>
              <div
                className="ml-1 px-1.5 py-0.5 rounded-md flex items-center gap-1"
                style={{ background: "rgba(77,150,255,0.25)" }}
              >
                <ArrowUp className="w-2.5 h-2.5 text-[#4D96FF]" />
                <span className="text-[#4D96FF] text-[9px] font-mono font-bold uppercase tracking-wide">Rank Up</span>
              </div>
            </button>

            <p className="text-white/50 text-xs font-mono mt-1">Seafarer ID: {profile.seafarerId}</p>
            {justUpdated && (
              <div className="flex items-center gap-1 mt-1">
                <Check className="w-3 h-3 text-emerald-400" />
                <span className="text-emerald-400 text-[10px] font-mono">Rank updated successfully</span>
              </div>
            )}
          </div>
        </div>

        {/* Stats strip */}
        <div className="border-t border-white/10 grid grid-cols-4">
          {[
            { label: "Sea Days", value: "1,240" },
            { label: "Voyages", value: "8" },
            { label: "Certs", value: "12" },
            { label: "Rating", value: "4.9★" },
          ].map((s) => (
            <div key={s.label} className="py-3 flex flex-col items-center">
              <span className="text-white font-bold text-sm font-mono">{s.value}</span>
              <span className="text-white/40 text-[9px] font-mono mt-0.5 uppercase tracking-wide">{s.label}</span>
            </div>
          ))}
        </div>

        {/* Current vessel badge */}
        <div className="mx-4 mb-4 rounded-xl px-3 py-2 flex items-center gap-2.5" style={{ background: "rgba(77,150,255,0.15)", border: "1px solid rgba(77,150,255,0.25)" }}>
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse flex-shrink-0" />
          <Ship className="w-4 h-4 text-[#4D96FF] flex-shrink-0" />
          <span className="text-white/80 text-xs font-mono flex-1">Currently aboard M/V Morning Star</span>
          <span className="text-[#4D96FF] text-[10px] font-mono font-bold">180d</span>
        </div>
      </div>

      {/* Tab Pills */}
      <div className="flex gap-2 px-4 mt-4">
        {(["overview", "certs", "settings"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className="flex-1 py-2 rounded-xl text-xs font-semibold font-mono uppercase tracking-wide transition-all"
            style={
              tab === t
                ? { background: "#1A2B3C", color: "#fff" }
                : { background: "#E8EDF2", color: "#6B7A8D" }
            }
          >
            {t === "overview" ? "Overview" : t === "certs" ? "Certs" : "Settings"}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="px-4 pt-4">
        {tab === "overview" && (
          <div className="flex flex-col gap-3">
            {/* Personal Info */}
            <div className="bg-white rounded-2xl p-4" style={{ boxShadow: "0 2px 12px rgba(26,43,60,0.07)" }}>
              <p className="text-[#6B7A8D] text-[10px] font-mono uppercase tracking-widest mb-3">Personal Information</p>
              {[
                { label: "Full Name", value: profile.fullName },
                { label: "Date of Birth", value: profile.dateOfBirth },
                { label: "Nationality", value: profile.nationality },
                { label: "Home Address", value: profile.homeAddress },
                { label: "Next of Kin", value: profile.nextOfKin },
              ].map((row) => (
                <div key={row.label} className="flex justify-between py-2 border-b border-[#F0F5FA] last:border-0">
                  <span className="text-[#6B7A8D] text-xs font-mono">{row.label}</span>
                  <span className="text-[#2C3E50] text-xs font-semibold text-right ml-4">{row.value}</span>
                </div>
              ))}
            </div>

            {/* Rank & Training */}
            <div className="bg-white rounded-2xl p-4" style={{ boxShadow: "0 2px 12px rgba(26,43,60,0.07)" }}>
              <p className="text-[#6B7A8D] text-[10px] font-mono uppercase tracking-widest mb-3">Rank & Qualifications</p>
              {[
                { label: "Current Rank", value: rank },
                { label: "COC Number", value: profile.cocNumber },
                { label: "Issuing State", value: profile.issuingState },
                { label: "Watchkeeping", value: profile.watchkeeping },
              ].map((row) => (
                <div key={row.label} className="flex justify-between py-2 border-b border-[#F0F5FA] last:border-0">
                  <span className="text-[#6B7A8D] text-xs font-mono">{row.label}</span>
                  <span className="text-[#2C3E50] text-xs font-semibold text-right ml-4">{row.value}</span>
                </div>
              ))}
            </div>

            {/* Manning Agency */}
            <div className="bg-white rounded-2xl p-4" style={{ boxShadow: "0 2px 12px rgba(26,43,60,0.07)" }}>
              <p className="text-[#6B7A8D] text-[10px] font-mono uppercase tracking-widest mb-3">Manning Agency</p>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F0F5FF] flex items-center justify-center flex-shrink-0">
                  <Award className="w-5 h-5 text-[#4D96FF]" />
                </div>
                <div>
                  <p className="text-[#2C3E50] text-sm font-bold">{profile.agencyName}</p>
                  <p className="text-[#6B7A8D] text-xs font-mono">{profile.agencyEmail}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#6B7A8D] ml-auto" />
              </div>
            </div>
          </div>
        )}

        {tab === "certs" && (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between mb-1">
              <p className="text-[#6B7A8D] text-[10px] font-mono uppercase tracking-widest">{certs.length} Certificates on File</p>
              <button
                onClick={addCert}
                disabled={!canAddCert}
                className="text-[#4D96FF] text-xs font-semibold disabled:opacity-40"
              >
                + Add
              </button>
            </div>
            {certs.map((cert) => {
              const isWarning = cert.status === "warning";
              return (
                <div
                  key={cert.id}
                  className="bg-white rounded-2xl px-4 py-3.5 flex items-center gap-3"
                  style={{
                    boxShadow: "0 2px 12px rgba(26,43,60,0.07)",
                    border: isWarning ? "1px solid #FDE68A" : "1px solid rgba(26,43,60,0.06)",
                  }}
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: isWarning ? "#FFFBEB" : "#F0F5FF" }}
                  >
                    <FileText className="w-5 h-5" style={{ color: isWarning ? "#F59E0B" : "#4D96FF" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[#2C3E50] text-sm font-semibold truncate">{cert.name}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[#6B7A8D] text-[10px] font-mono">{cert.code}</span>
                      <span className="text-[#6B7A8D] text-[10px] font-mono">·</span>
                      <span className="text-[#6B7A8D] text-[10px] font-mono">Exp: {cert.expiry}</span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ background: isWarning ? "#F59E0B" : "#10B981" }}
                    />
                    <span className="text-[10px] font-mono" style={{ color: isWarning ? "#F59E0B" : "#10B981" }}>
                      {isWarning ? "Soon" : "Valid"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === "settings" && (
          <div className="flex flex-col gap-4">
            {settingsGroups(profile).map((group) => (
              <div key={group.label}>
                <p className="text-[#6B7A8D] text-[10px] font-mono uppercase tracking-widest mb-2">{group.label}</p>
                <div className="bg-white rounded-2xl overflow-hidden" style={{ boxShadow: "0 2px 12px rgba(26,43,60,0.07)" }}>
                  {group.items.map((item, i) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.label}
                        className="flex items-center gap-3 px-4 py-3.5"
                        style={{ borderBottom: i < group.items.length - 1 ? "1px solid #F0F5FA" : "none" }}
                      >
                        <div className="w-8 h-8 rounded-xl bg-[#F0F5FF] flex items-center justify-center flex-shrink-0">
                          <Icon className="w-4 h-4 text-[#4D96FF]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[#2C3E50] text-sm font-semibold">{item.label}</p>
                          <p className="text-[#6B7A8D] text-xs font-mono truncate">{item.value}</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#6B7A8D] flex-shrink-0" />
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Sign Out */}
            <button
              onClick={handleSignOut}
              className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-2xl border transition-all active:scale-95"
              style={{ borderColor: "#FECACA", background: "#FEF2F2" }}
            >
              <LogOut className="w-4 h-4 text-red-500" />
              <span className="text-red-500 text-sm font-semibold">Sign Out</span>
            </button>
            <p className="text-center text-[#6B7A8D] text-[10px] font-mono pb-2">Seafarer Vault v2.4.1 · IMO Compliant</p>
          </div>
        )}
      </div>
      <div className="h-6" />
      </div>

      {/* Rank Up Modal */}
      {showRankModal && (
        <RankUpModal
          currentRank={rank}
          onClose={() => setShowRankModal(false)}
          onConfirm={handleRankConfirm}
        />
      )}
    </div>
  );
}

function DashboardScreen({ onSeeAllCerts }: { onSeeAllCerts: () => void }) {
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [scanning, setScanning] = useState(false);
  const [showScanModal, setShowScanModal] = useState(false);
  const [scanned, setScanned] = useState<VaultDocument | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  useEffect(() => {
    api.getDocuments().then(setDocuments).catch(console.error);
  }, []);

  const expiringCount = documents.filter((d) => d.status === "warning").length;

  const startScan = () => {
    setShowScanModal(true);
    setScanning(true);
    setScanned(null);
    setScanError(null);
    // Keep the scanning animation visible for at least 1.6s.
    Promise.all([api.scanDocument(), new Promise((r) => setTimeout(r, 1600))])
      .then(([pick]) => setScanned(pick))
      .catch((e) => setScanError((e as Error).message))
      .finally(() => setScanning(false));
  };

  const addScannedDocument = async () => {
    if (!scanned) return;
    try {
      const saved = await api.addDocument(scanned);
      setDocuments((prev) => [saved, ...prev]);
      setShowScanModal(false);
      setScanned(null);
    } catch (e) {
      setScanError((e as Error).message);
      setScanned(null);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto relative" style={{ scrollbarWidth: "none" }}>
      {/* Quick Check Card */}
      <div className="mx-4 mt-4 rounded-2xl overflow-hidden" style={{ background: "linear-gradient(135deg, #1A2B3C 0%, #1e3a5a 50%, #2a5080 100%)" }}>
        <div className="p-5">
          <div className="flex items-start justify-between mb-4">
            <div>
              <p className="text-white/60 text-xs font-mono uppercase tracking-widest mb-1">Document Status</p>
              <h2 className="text-white text-xl font-bold leading-tight">{documents.length} Documents</h2>
              <p className={expiringCount > 0 ? "text-amber-300 text-sm font-semibold" : "text-emerald-300 text-sm font-semibold"}>
                {expiringCount > 0 ? `${expiringCount} Expiring Soon` : "All Up To Date"}
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center">
              <FileText className="w-6 h-6 text-white" />
            </div>
          </div>

          {/* Sea Time Progress */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-white/70 text-xs font-mono">Total Sea Time</span>
              <span className="text-white text-sm font-bold font-mono">1,240 Days</span>
            </div>
            <div className="h-2.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: "62%",
                  background: "linear-gradient(90deg, #4D96FF, #7CB9FF)",
                }}
              />
            </div>
            <div className="flex justify-between mt-1">
              <span className="text-white/40 text-[10px] font-mono">0</span>
              <span className="text-white/40 text-[10px] font-mono">2,000 days goal</span>
            </div>
          </div>

          {/* New Scan Button */}
          <button
            onClick={startScan}
            className="w-full flex items-center justify-center gap-2.5 py-3 rounded-xl font-semibold text-sm transition-all active:scale-95"
            style={{ background: "#4D96FF" }}
          >
            <Camera className="w-4.5 h-4.5 text-white" style={{ width: 18, height: 18 }} />
            <span className="text-white">New Scan</span>
          </button>
        </div>
      </div>

      {/* Documents List */}
      <div className="px-4 pt-5 pb-2">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[#2C3E50] text-sm font-bold uppercase tracking-widest">Certificates</h3>
          <button onClick={onSeeAllCerts} className="text-[#4D96FF] text-xs font-semibold">See All</button>
        </div>
        <div className="flex flex-col gap-2.5">
          {documents.map((doc) => (
            <div
              key={doc.id ?? doc.name}
              className="bg-white rounded-2xl px-4 py-3.5 flex items-center justify-between"
              style={{ boxShadow: "0 2px 12px rgba(26,43,60,0.07)" }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: "#F0F5FF" }}
                >
                  <FileText className="w-5 h-5" style={{ color: "#4D96FF" }} />
                </div>
                <div className="min-w-0">
                  <p className="text-[#2C3E50] text-sm font-semibold truncate">{doc.name}</p>
                  {doc.expires ? (
                    <p className="text-[#6B7A8D] text-[11px] font-mono mt-0.5">
                      Expires: {doc.expires}
                    </p>
                  ) : (
                    <p className="text-[#6B7A8D] text-[11px] font-mono mt-0.5">No expiry</p>
                  )}
                </div>
              </div>
              <div className="flex flex-col items-end gap-1 flex-shrink-0 ml-2">
                <StatusDot status={doc.status} />
                <span
                  className={`text-[10px] font-mono font-medium ${
                    doc.status === "valid" ? "text-emerald-600" : "text-amber-500"
                  }`}
                >
                  {doc.label}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="h-4" />

      {/* New Scan Modal */}
      {showScanModal && (
        <div
          className="absolute inset-0 z-50 flex flex-col justify-end"
          style={{ background: "rgba(10,18,28,0.72)", backdropFilter: "blur(4px)" }}
          onClick={(e) => e.target === e.currentTarget && !scanning && setShowScanModal(false)}
        >
          <div className="rounded-t-3xl overflow-hidden flex flex-col" style={{ background: "#F5F7FA" }}>
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-[#CBD5E0]" />
            </div>
            <div className="px-5 py-4 flex flex-col items-center gap-4">
              {scanning ? (
                <>
                  <div className="w-16 h-16 rounded-2xl bg-[#EFF6FF] flex items-center justify-center">
                    <Camera className="w-7 h-7 text-[#4D96FF]" />
                  </div>
                  <p className="text-[#2C3E50] text-sm font-semibold">Scanning document...</p>
                  <div className="w-full h-1.5 bg-[#E8EDF2] rounded-full overflow-hidden">
                    <div className="h-full bg-[#4D96FF] animate-pulse" style={{ width: "70%" }} />
                  </div>
                </>
              ) : scanned ? (
                <>
                  <div className="w-16 h-16 rounded-2xl bg-[#ECFDF5] flex items-center justify-center">
                    <CheckCircle2 className="w-7 h-7 text-emerald-500" />
                  </div>
                  <div className="text-center">
                    <p className="text-[#2C3E50] text-sm font-bold">{scanned.name}</p>
                    <p className="text-[#6B7A8D] text-xs font-mono mt-1">
                      {scanned.expires ? `Expires: ${scanned.expires}` : "No expiry"}
                    </p>
                  </div>
                  <button
                    onClick={addScannedDocument}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm text-white active:scale-95 transition-all"
                    style={{ background: "#4D96FF" }}
                  >
                    <Plus className="w-4 h-4" />
                    Add to Certificates
                  </button>
                </>
              ) : scanError ? (
                <>
                  <div className="w-16 h-16 rounded-2xl bg-[#FFFBEB] flex items-center justify-center">
                    <AlertCircle className="w-7 h-7 text-amber-500" />
                  </div>
                  <p className="text-[#2C3E50] text-sm font-semibold text-center">{scanError}</p>
                  <button
                    onClick={() => setShowScanModal(false)}
                    className="w-full py-3 rounded-xl font-semibold text-sm text-[#2C3E50] bg-[#E8EDF2] active:scale-95 transition-all"
                  >
                    Close
                  </button>
                </>
              ) : null}
              <div className="h-2" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SeaTimeScreen() {
  const [voyages, setVoyages] = useState<Voyage[]>([]);
  const [vessels, setVessels] = useState<Vessel[]>([]);

  useEffect(() => {
    api.getVoyages().then(setVoyages).catch(console.error);
    api.getVessels().then(setVessels).catch(console.error);
  }, []);
  const [showAddModal, setShowAddModal] = useState(false);
  const [pickedVessel, setPickedVessel] = useState<Vessel | null>(null);

  const addVoyage = async () => {
    if (!pickedVessel) return;
    try {
      const saved = await api.addVoyage(pickedVessel.vessel);
      setVoyages((prev) => [saved, ...prev]);
      setShowAddModal(false);
      setPickedVessel(null);
    } catch (e) {
      window.alert((e as Error).message);
    }
  };

  return (
    <div className="flex flex-col h-full relative">
    <div className="flex flex-col h-full overflow-y-auto" style={{ scrollbarWidth: "none" }}>
      {/* Gauges Panel */}
      <div
        className="mx-4 mt-4 rounded-2xl p-5"
        style={{ background: "linear-gradient(135deg, #1A2B3C 0%, #1e3a5a 60%, #243f60 100%)" }}
      >
        <p className="text-white/50 text-[10px] font-mono uppercase tracking-widest mb-4">
          Career Overview
        </p>
        <div className="flex items-start justify-around">
          <CircularRing
            value={1240}
            max={2000}
            label="Total Days at Sea"
            sublabel="All vessels"
            color="#4D96FF"
          />
          <div className="w-px self-stretch bg-white/10 mx-2" />
          <CircularRing
            value={180}
            max={365}
            label="Active Contract"
            sublabel="M/V Morning Star"
            color="#34D399"
          />
        </div>

        <div className="mt-4 pt-4 border-t border-white/10 flex items-center justify-between">
          <div className="text-center">
            <p className="text-white font-bold text-lg font-mono">8</p>
            <p className="text-white/50 text-[10px] font-mono">Voyages</p>
          </div>
          <div className="text-center">
            <p className="text-white font-bold text-lg font-mono">3</p>
            <p className="text-white/50 text-[10px] font-mono">Vessels</p>
          </div>
          <div className="text-center">
            <p className="text-white font-bold text-lg font-mono">5</p>
            <p className="text-white/50 text-[10px] font-mono">Years</p>
          </div>
          <div className="text-center">
            <p className="text-white font-bold text-lg font-mono">Chief</p>
            <p className="text-white/50 text-[10px] font-mono">Current Rank</p>
          </div>
        </div>
      </div>

      {/* Voyage List */}
      <div className="px-4 pt-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[#2C3E50] text-sm font-bold uppercase tracking-widest">Voyage History</h3>
          <TrendingUp className="w-4 h-4 text-[#4D96FF]" />
        </div>
        <div className="flex flex-col gap-3">
          {voyages.map((v) => (
            <div
              key={v.id}
              className="bg-white rounded-2xl overflow-hidden"
              style={{ boxShadow: "0 2px 12px rgba(26,43,60,0.07)" }}
            >
              {v.active && (
                <div className="bg-[#4D96FF] px-4 py-1 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  <span className="text-white text-[10px] font-mono font-semibold uppercase tracking-widest">
                    Active Contract
                  </span>
                </div>
              )}
              <div className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ background: v.active ? "#EFF6FF" : "#F5F7FA" }}
                    >
                      <Ship className="w-5 h-5" style={{ color: v.active ? "#4D96FF" : "#6B7A8D" }} />
                    </div>
                    <div>
                      <p className="text-[#2C3E50] font-bold text-sm">{v.vessel}</p>
                      <p className="text-[#6B7A8D] text-xs font-mono mt-0.5">{v.type}</p>
                    </div>
                  </div>
                  <div
                    className="px-2.5 py-1 rounded-lg"
                    style={{ background: "#F0F5FF" }}
                  >
                    <span className="text-[#4D96FF] text-xs font-mono font-bold">{v.days}d</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-[#6B7A8D] text-[10px] font-mono uppercase tracking-wide">Embark</p>
                    <p className="text-[#2C3E50] text-xs font-semibold font-mono mt-0.5">{v.embark}</p>
                  </div>
                  <div>
                    <p className="text-[#6B7A8D] text-[10px] font-mono uppercase tracking-wide">Disembark</p>
                    <p className="text-[#2C3E50] text-xs font-semibold font-mono mt-0.5">{v.disembark}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-[#6B7A8D] text-[10px] font-mono uppercase tracking-wide">Rank</p>
                    <p className="text-[#2C3E50] text-xs font-semibold mt-0.5">{v.rank}</p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="h-24" />
    </div>

      {/* FAB */}
      <button
        onClick={() => setShowAddModal(true)}
        className="absolute bottom-6 right-5 w-14 h-14 rounded-full flex items-center justify-center transition-all active:scale-90"
        style={{
          background: "linear-gradient(135deg, #4D96FF, #2D6FCC)",
          boxShadow: "0 6px 20px rgba(77,150,255,0.5)",
        }}
      >
        <Plus className="w-6 h-6 text-white" />
      </button>

      {/* Add Voyage Modal */}
      {showAddModal && (
        <div
          className="absolute inset-0 z-50 flex flex-col justify-end"
          style={{ background: "rgba(10,18,28,0.72)", backdropFilter: "blur(4px)" }}
          onClick={(e) => e.target === e.currentTarget && setShowAddModal(false)}
        >
          <div className="rounded-t-3xl overflow-hidden flex flex-col" style={{ background: "#F5F7FA", maxHeight: "70%" }}>
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-[#CBD5E0]" />
            </div>
            <div className="px-5 py-3 flex items-center justify-between border-b border-[#E8EDF2]">
              <h3 className="text-[#2C3E50] font-bold text-base">Add Voyage</h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="w-8 h-8 rounded-full bg-[#E8EDF2] flex items-center justify-center"
              >
                <X className="w-4 h-4 text-[#6B7A8D]" />
              </button>
            </div>
            <div className="px-5 py-4 flex flex-col gap-3 overflow-y-auto" style={{ scrollbarWidth: "none" }}>
              <p className="text-[#6B7A8D] text-[10px] font-mono uppercase tracking-widest">Select Vessel</p>
              <div className="flex flex-col gap-2">
                {vessels.map((v) => {
                  const isSelected = pickedVessel?.vessel === v.vessel;
                  return (
                    <button
                      key={v.vessel}
                      onClick={() => setPickedVessel(v)}
                      className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-left transition-all"
                      style={{
                        background: isSelected ? "#1A2B3C" : "#fff",
                        border: isSelected ? "2px solid #4D96FF" : "2px solid transparent",
                        boxShadow: "0 1px 6px rgba(26,43,60,0.07)",
                      }}
                    >
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={{ background: isSelected ? "rgba(77,150,255,0.25)" : "#F0F5FF" }}
                      >
                        <Ship className="w-4.5 h-4.5" style={{ color: isSelected ? "#4D96FF" : "#4D96FF", width: 18, height: 18 }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold" style={{ color: isSelected ? "#fff" : "#2C3E50" }}>{v.vessel}</p>
                        <p className="text-[10px] font-mono" style={{ color: isSelected ? "rgba(255,255,255,0.55)" : "#6B7A8D" }}>{v.type}</p>
                      </div>
                      {isSelected && (
                        <div className="w-5 h-5 rounded-full bg-[#4D96FF] flex items-center justify-center flex-shrink-0">
                          <Check className="w-3 h-3 text-white" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
              <button
                onClick={addVoyage}
                disabled={!pickedVessel}
                className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-2xl font-semibold text-sm text-white transition-all active:scale-95 disabled:opacity-50 mt-1"
                style={{
                  background: "linear-gradient(135deg, #4D96FF 0%, #2D6FCC 100%)",
                  boxShadow: pickedVessel ? "0 4px 20px rgba(77,150,255,0.35)" : "none",
                }}
              >
                <Plus className="w-4.5 h-4.5" style={{ width: 18, height: 18 }} />
                {pickedVessel ? `Add ${pickedVessel.vessel}` : "Select a vessel above"}
              </button>
              <div className="h-2" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ResumeScreen({ profile }: { profile: Profile | null }) {
  const [generating, setGenerating] = useState(false);
  const [generated, setGenerated] = useState(false);

  const handleGenerate = () => {
    setGenerating(true);
    setTimeout(() => {
      setGenerating(false);
      setGenerated(true);
    }, 2000);
  };

  return (
    <div className="flex flex-col h-full overflow-y-auto" style={{ scrollbarWidth: "none" }}>
      {/* Profile Card */}
      <div
        className="mx-4 mt-4 rounded-2xl overflow-hidden"
        style={{ background: "linear-gradient(135deg, #1A2B3C 0%, #1e3a5a 60%, #243f60 100%)" }}
      >
        <div className="p-5 flex items-center gap-4">
          <div className="relative flex-shrink-0">
            <div
              className="w-16 h-16 rounded-2xl overflow-hidden"
              style={{ background: "#2a5080" }}
            >
              <Avatar url={profile?.avatarUrl} name={profile?.fullName ?? ""} />
            </div>
            <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-400 border-2 border-[#1A2B3C]" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-white text-lg font-bold">{profile?.fullName}</h2>
            <p className="text-[#4D96FF] text-sm font-semibold mt-0.5">Rank: {profile?.rank}</p>
            <p className="text-white/50 text-xs font-mono mt-1 truncate">
              Last Signed On: M/V Morning Star (180 days)
            </p>
          </div>
          <button className="flex-shrink-0 w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center">
            <Settings className="w-4 h-4 text-white/70" />
          </button>
        </div>
        <div className="border-t border-white/10 grid grid-cols-3">
          {[
            { label: "Sea Time", value: "1,240d" },
            { label: "Certs", value: "12" },
            { label: "Voyages", value: "8" },
          ].map((stat) => (
            <div key={stat.label} className="py-3 flex flex-col items-center">
              <span className="text-white font-bold text-base font-mono">{stat.value}</span>
              <span className="text-white/40 text-[10px] font-mono mt-0.5">{stat.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* CTA Card */}
      <div
        className="mx-4 mt-4 rounded-2xl p-4 flex items-center gap-3"
        style={{ background: "linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)", border: "1px solid #BFDBFE" }}
      >
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: "#4D96FF" }}
        >
          <FileText className="w-5 h-5 text-white" />
        </div>
        <div className="min-w-0">
          <p className="text-[#1A2B3C] text-sm font-bold">Ready for your next contract?</p>
          <p className="text-[#4D96FF] text-xs mt-0.5">Generate your standardized maritime CV.</p>
        </div>
      </div>

      {/* Generate Button */}
      <div className="px-4 mt-4">
        <button
          onClick={handleGenerate}
          disabled={generating}
          className="w-full flex items-center justify-center gap-3 py-4 rounded-2xl font-semibold text-base text-white transition-all active:scale-95 disabled:opacity-80"
          style={{
            background: generating
              ? "#3a7de8"
              : "linear-gradient(135deg, #4D96FF 0%, #2D6FCC 100%)",
            boxShadow: "0 4px 20px rgba(77,150,255,0.35)",
          }}
        >
          {generating ? (
            <>
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>Generating PDF...</span>
            </>
          ) : (
            <>
              <Download className="w-5 h-5" />
              <span>One-Click Resume Generator (PDF)</span>
            </>
          )}
        </button>

        {generated && (
          <div
            className="mt-2 flex items-center gap-2 justify-center py-2 rounded-xl"
            style={{ background: "#ECFDF5" }}
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span className="text-emerald-700 text-sm font-semibold">CV_{(profile?.fullName ?? "").replace(/\s+/g, "")}_{(profile?.rank ?? "").replace(/\s+/g, "")}.pdf ready</span>
          </div>
        )}
      </div>

      {/* CV Preview Grid */}
      <div className="px-4 mt-5 mb-4">
        <p className="text-[#6B7A8D] text-[10px] font-mono uppercase tracking-widest mb-3">CV Preview — Standard Maritime Format</p>
        <div className="grid grid-cols-2 gap-2.5">
          {/* Page 1 */}
          <div
            className="rounded-xl overflow-hidden"
            style={{ background: "#fff", boxShadow: "0 2px 12px rgba(26,43,60,0.09)", border: "1px solid rgba(26,43,60,0.08)" }}
          >
            <div className="h-5" style={{ background: "#1A2B3C" }} />
            <div className="p-2.5 flex flex-col gap-1.5">
              <div className="h-2 bg-[#E8EDF2] rounded-sm w-3/4" />
              <div className="h-1.5 bg-[#F0F5FF] rounded-sm w-1/2" />
              <div className="h-px bg-[#E8EDF2] my-1" />
              <p className="text-[#4D96FF] text-[8px] font-mono font-bold uppercase tracking-wide">Personal Data</p>
              <div className="flex flex-col gap-1">
                <div className="h-1.5 bg-[#E8EDF2] rounded-sm" />
                <div className="h-1.5 bg-[#E8EDF2] rounded-sm w-4/5" />
                <div className="h-1.5 bg-[#E8EDF2] rounded-sm w-3/5" />
              </div>
              <div className="h-px bg-[#E8EDF2] my-1" />
              <p className="text-[#4D96FF] text-[8px] font-mono font-bold uppercase tracking-wide">Certifications</p>
              <div className="flex flex-col gap-1">
                <div className="flex gap-1 items-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0" />
                  <div className="h-1.5 bg-[#E8EDF2] rounded-sm flex-1" />
                </div>
                <div className="flex gap-1 items-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 flex-shrink-0" />
                  <div className="h-1.5 bg-[#E8EDF2] rounded-sm flex-1 w-4/5" />
                </div>
                <div className="flex gap-1 items-center">
                  <div className="w-1.5 h-1.5 rounded-full bg-amber-400 flex-shrink-0" />
                  <div className="h-1.5 bg-[#E8EDF2] rounded-sm flex-1 w-3/4" />
                </div>
              </div>
            </div>
          </div>

          {/* Page 2 */}
          <div
            className="rounded-xl overflow-hidden"
            style={{ background: "#fff", boxShadow: "0 2px 12px rgba(26,43,60,0.09)", border: "1px solid rgba(26,43,60,0.08)" }}
          >
            <div className="h-5" style={{ background: "#1A2B3C" }} />
            <div className="p-2.5 flex flex-col gap-1.5">
              <p className="text-[#4D96FF] text-[8px] font-mono font-bold uppercase tracking-wide">Sea Experience</p>
              {[1, 2, 3].map((i) => (
                <div key={i} className="rounded-lg p-1.5" style={{ background: "#F5F7FA" }}>
                  <div className="h-1.5 bg-[#1A2B3C]/20 rounded-sm w-4/5 mb-1" />
                  <div className="h-1 bg-[#E8EDF2] rounded-sm w-3/5" />
                </div>
              ))}
              <div className="h-px bg-[#E8EDF2] my-1" />
              <p className="text-[#4D96FF] text-[8px] font-mono font-bold uppercase tracking-wide">References</p>
              <div className="flex flex-col gap-1">
                <div className="h-1.5 bg-[#E8EDF2] rounded-sm" />
                <div className="h-1.5 bg-[#E8EDF2] rounded-sm w-4/5" />
              </div>
            </div>
          </div>
        </div>
        <p className="text-center text-[#6B7A8D] text-[10px] font-mono mt-2">2-Page Standard Format · IMO Compliant</p>
      </div>
    </div>
  );
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [auth, setAuth] = useState<"checking" | "signedOut" | "signedIn">("checking");
  const [activeScreen, setActiveScreen] = useState<Screen>("dashboard");
  const [profileInitialTab, setProfileInitialTab] = useState<"overview" | "certs" | "settings">("overview");
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const signedIn = auth === "signedIn";

  const resetSession = () => {
    setAuth("signedOut");
    setProfile(null);
    setAlerts([]);
    setActiveScreen("dashboard");
    setProfileInitialTab("overview");
  };

  // Restore an existing session; any 401 later (e.g. expired session) drops back to the login screen.
  useEffect(() => {
    setUnauthorizedHandler(resetSession);
    api.me().then(() => setAuth("signedIn")).catch(() => setAuth("signedOut"));
  }, []);

  useEffect(() => {
    if (signedIn) api.getProfile().then(setProfile).catch(console.error);
  }, [signedIn]);

  // Refresh alerts on sign-in and whenever the user switches screens (e.g. a rank change adds one).
  useEffect(() => {
    if (signedIn) api.getAlerts().then(setAlerts).catch(console.error);
  }, [activeScreen, signedIn]);

  const unreadCount = alerts.filter((a) => !a.read).length;

  const goToScreen = (screen: Screen) => {
    if (screen === "profile") setProfileInitialTab("overview");
    setActiveScreen(screen);
  };

  const handleSeeAllCerts = () => {
    setProfileInitialTab("certs");
    setActiveScreen("profile");
  };

  const handleSignOut = async () => {
    await api.logout().catch(console.error);
    resetSession();
  };

  const screenTitles: Record<Screen, string> = {
    dashboard: "Seafarer Vault",
    seatime: "My Sea Time",
    resume: "Profile & Resume",
    notifications: "Notifications",
    profile: "My Profile",
  };

  return (
    <div
      className="flex items-center justify-center min-h-screen w-full"
      style={{
        background: "linear-gradient(135deg, #0d1b2a 0%, #1a2b3c 50%, #0f2744 100%)",
        fontFamily: "Inter, sans-serif",
      }}
    >
      {/* Phone Frame */}
      <div
        className="relative flex flex-col overflow-hidden"
        style={{
          width: 390,
          height: 844,
          borderRadius: 44,
          background: "#F5F7FA",
          boxShadow: "0 40px 80px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.08), inset 0 0 0 1px rgba(255,255,255,0.04)",
        }}
      >
        {(showSplash || auth === "checking") && <SplashScreen onDone={() => setShowSplash(false)} />}
        {!showSplash && auth === "signedOut" && <LoginScreen onAuthenticated={() => setAuth("signedIn")} />}

        {/* Status Bar */}
        <div
          className="flex items-center justify-between px-6 pt-3 pb-2 flex-shrink-0"
          style={{ background: "#1A2B3C" }}
        >
          <span className="text-white text-xs font-mono font-semibold">9:41</span>
          <div
            className="w-28 h-6 rounded-full flex-shrink-0"
            style={{ background: "rgba(0,0,0,0.4)" }}
          />
          <div className="flex items-center gap-1.5">
            <div className="flex gap-0.5 items-end">
              {[3, 5, 7, 9].map((h, i) => (
                <div key={i} className="w-1 rounded-sm" style={{ height: h, background: i < 3 ? "white" : "rgba(255,255,255,0.3)" }} />
              ))}
            </div>
            <span className="text-white text-xs">●</span>
            <span className="text-white text-xs font-mono">100%</span>
          </div>
        </div>

        {/* Top Bar */}
        <div
          className="flex items-center justify-between px-5 py-3 flex-shrink-0"
          style={{ background: "#1A2B3C" }}
        >
          <button
            onClick={() => goToScreen("dashboard")}
            className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center overflow-hidden"
          >
            <AnchorLogo size={22} />
          </button>
          <h1 className="text-white font-bold text-base tracking-wide">
            {screenTitles[activeScreen]}
          </h1>
          <button
            onClick={() => goToScreen("profile")}
            className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center relative"
          >
            <User className="w-5 h-5 text-white" />
            <span
              className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full border border-[#1A2B3C]"
              style={{ background: "#4D96FF" }}
            />
          </button>
        </div>

        {/* Screen Content */}
        <div className="flex-1 overflow-hidden relative">
          {signedIn && activeScreen === "dashboard" && <DashboardScreen onSeeAllCerts={handleSeeAllCerts} />}
          {signedIn && activeScreen === "seatime" && <SeaTimeScreen />}
          {signedIn && activeScreen === "resume" && <ResumeScreen profile={profile} />}
          {signedIn && activeScreen === "notifications" && <NotificationsScreen alerts={alerts} setAlerts={setAlerts} />}
          {signedIn && activeScreen === "profile" && profile && (
            <ProfileScreen
              initialTab={profileInitialTab}
              onSignOut={handleSignOut}
              profile={profile}
              onProfileChange={setProfile}
            />
          )}
        </div>

        {/* Bottom Navigation */}
        <div
          className="flex-shrink-0"
          style={{
            background: "#1A2B3C",
            borderTop: "1px solid rgba(255,255,255,0.06)",
          }}
        >
          <div className="flex items-center justify-around px-2 pt-2 pb-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeScreen === item.id;
              const Icon = item.icon;
              const showBadge = item.id === "notifications" && unreadCount > 0;
              return (
                <button
                  key={item.id}
                  onClick={() => goToScreen(item.id)}
                  className="flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl transition-all"
                  style={{ minWidth: 56 }}
                >
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center transition-all relative"
                    style={{ background: isActive ? "rgba(77,150,255,0.2)" : "transparent" }}
                  >
                    <Icon
                      className="w-5 h-5 transition-colors"
                      style={{ color: isActive ? "#4D96FF" : "rgba(255,255,255,0.4)" }}
                    />
                    {showBadge && (
                      <span
                        className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full"
                        style={{ background: "#EF4444" }}
                      />
                    )}
                  </div>
                  <span
                    className="text-[10px] font-mono transition-colors"
                    style={{ color: isActive ? "#4D96FF" : "rgba(255,255,255,0.4)" }}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
          {/* Home indicator */}
          <div className="flex justify-center pb-2 pt-1">
            <div className="w-28 h-1 rounded-full bg-white/20" />
          </div>
        </div>
      </div>
    </div>
  );
}
