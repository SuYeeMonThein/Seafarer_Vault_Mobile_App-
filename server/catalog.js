// Reference data the app picks from. Stand-ins for a real OCR scanner,
// vessel registry and certificate catalog.

export const SCAN_POOL = [
  { name: "Yellow Fever Vaccination", expires: "12 Nov 2027", status: "valid", label: "Valid" },
  { name: "Certificate of Competency", expires: "30 Apr 2028", status: "valid", label: "Valid" },
  { name: "Panama Canal Endorsement", expires: "18 Aug 2026", status: "warning", label: "Expires in 60–90 Days" },
  { name: "Tanker Familiarization (VI/1-1)", expires: "02 Feb 2027", status: "valid", label: "Valid" },
];

export const VESSEL_POOL = [
  { vessel: "M/V Arctic Dawn", type: "Bulk Carrier" },
  { vessel: "M/V Coral Voyager", type: "LNG Carrier" },
  { vessel: "M/V Northern Star", type: "Container" },
  { vessel: "M/V Silver Horizon", type: "Tanker" },
];

export const EXTRA_CERT_POOL = [
  { name: "Ship Security Officer (SSO)", code: "VI/5", status: "valid", expiry: "14 Jul 2027" },
  { name: "Bridge Resource Management", code: "BRM", status: "valid", expiry: "03 Sep 2026" },
  { name: "Dangerous Cargo Endorsement", code: "V/1-1", status: "warning", expiry: "19 Oct 2026" },
];

export const RANKS = [
  "Ordinary Seaman",
  "Able Seaman",
  "Bosun",
  "Officer of the Watch",
  "Second Officer",
  "Chief Mate",
  "Master",
];
