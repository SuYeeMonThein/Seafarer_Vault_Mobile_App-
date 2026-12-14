export type DocStatus = "valid" | "warning" | "expired";

export interface VaultDocument {
  id?: number;
  name: string;
  expires: string | null;
  status: DocStatus | string;
  label: string;
}

export interface Voyage {
  id: number;
  vessel: string;
  type: string;
  embark: string;
  disembark: string;
  rank: string;
  days: number;
  active: boolean;
}

export interface Vessel {
  vessel: string;
  type: string;
}

export interface Certificate {
  id: number;
  name: string;
  code: string;
  status: string;
  expiry: string;
}

export interface Alert {
  id: number;
  type: "critical" | "warning" | "info" | "success";
  title: string;
  body: string;
  time: string;
  read: boolean;
}

export interface Profile {
  fullName: string;
  rank: string;
  seafarerId: string;
  dateOfBirth: string;
  nationality: string;
  homeAddress: string;
  nextOfKin: string;
  cocNumber: string;
  issuingState: string;
  watchkeeping: string;
  email: string;
  phone: string;
  homePort: string;
  language: string;
  pushNotifications: boolean;
  twoFactor: boolean;
  agencyName: string;
  agencyEmail: string;
  avatarUrl: string;
}

export interface User {
  id: number;
  email: string;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// Called when any non-auth request comes back 401 (e.g. the session expired).
let onUnauthorized: () => void = () => {};
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { "X-Requested-With": "SeafarerVault" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`/api${path}`, {
    method,
    headers,
    credentials: "same-origin",
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/auth/")) onUnauthorized();
    throw new ApiError(res.status, data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  authConfig: () => request<{ demo: { email: string; password: string } | null }>("GET", "/auth/config"),
  me: () => request<{ user: User }>("GET", "/auth/me"),
  login: (email: string, password: string) => request<{ user: User }>("POST", "/auth/login", { email, password }),
  signup: (fullName: string, email: string, password: string) =>
    request<{ user: User }>("POST", "/auth/signup", { fullName, email, password }),
  logout: () => request<{ ok: true }>("POST", "/auth/logout"),

  getProfile: () => request<Profile>("GET", "/profile"),
  updateProfile: (patch: Partial<Profile>) => request<Profile>("PATCH", "/profile", patch),

  getDocuments: () => request<VaultDocument[]>("GET", "/documents"),
  scanDocument: () => request<VaultDocument>("POST", "/documents/scan"),
  addDocument: (doc: VaultDocument) => request<VaultDocument>("POST", "/documents", doc),

  getVessels: () => request<Vessel[]>("GET", "/vessels"),
  getVoyages: () => request<Voyage[]>("GET", "/voyages"),
  addVoyage: (vessel: string) => request<Voyage>("POST", "/voyages", { vessel }),

  getCertificates: () => request<{ certificates: Certificate[]; canAddMore: boolean }>("GET", "/certificates"),
  addCertificate: () => request<Certificate>("POST", "/certificates"),

  getAlerts: () => request<Alert[]>("GET", "/alerts"),
  markAlertRead: (id: number) => request<Alert>("PATCH", `/alerts/${id}`, { read: true }),
  markAllAlertsRead: () => request<{ ok: true }>("POST", "/alerts/read-all"),
  dismissAlert: (id: number) => request<{ ok: true }>("DELETE", `/alerts/${id}`),
};
