/**
 * Legal and statutory details for the company that operates AlloySphere.
 *
 * Single source of truth for the footer, About page, Terms of Service and
 * Privacy Policy. Any field left as an empty string is hidden on the site,
 * so placeholders never render publicly.
 */
export const COMPANY = {
  /** Registered legal name, as on the Certificate of Incorporation. */
  legalName: "AlloySphere Technologies Private Limited",
  /** Brand / product name. */
  brandName: "AlloySphere",
  /** Corporate Identification Number issued by the MCA, e.g. "U72900KA2026PTC000000". */
  cin: "U63120AP2026PTC126328",
  /** GSTIN, if registered. */
  gstin: "",
  /** Registered office address, one line per entry. */
  registeredAddress: [
    "Flat No. 001, Siva Green Valley",
    "Gorantla, Guntur",
    "Andhra Pradesh 522034",
  ] as string[],
  /** Country of incorporation. */
  country: "India",
  /** City whose courts have exclusive jurisdiction over disputes, e.g. "Bengaluru". */
  jurisdictionCity: "Guntur",
  supportEmail: "alloyspheretechnologies@gmail.com",
  securityEmail: "alloyspheretechnologies@gmail.com",
  /** Contact for privacy and data-protection requests. */
  privacyEmail: "alloyspheretechnologies@gmail.com",
  /** Grievance Officer under the IT Rules, 2011 and the DPDP Act, 2023. */
  grievanceOfficer: {
    name: "Bhavya Mahali",
    email: "alloyspheretechnologies@gmail.com",
  },
} as const;

/** Date the current Terms of Service and Privacy Policy took effect. */
export const LEGAL_LAST_UPDATED = "28 December 2026";

export function formatRegisteredAddress(): string {
  return COMPANY.registeredAddress.filter(Boolean).join(", ");
}
