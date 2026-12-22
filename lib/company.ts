/**
 * Legal and statutory details for the company that operates AlloySphere.
 *
 * Single source of truth for the footer, About page, Terms of Service and
 * Privacy Policy. Any field left as an empty string is hidden on the site,
 * so placeholders never render publicly.
 *
 * TODO(owner): fill in the registered office address, CIN, grievance officer
 * and jurisdiction city from the Certificate of Incorporation.
 */
export const COMPANY = {
  /** Registered legal name, as on the Certificate of Incorporation. */
  legalName: "AlloySphere Technologies Private Limited",
  /** Brand / product name. */
  brandName: "AlloySphere",
  /** Corporate Identification Number issued by the MCA, e.g. "U72900KA2026PTC000000". */
  cin: "",
  /** GSTIN, if registered. */
  gstin: "",
  /** Registered office address, one line per entry. */
  registeredAddress: [] as string[],
  /** Country of incorporation. */
  country: "India",
  /** City whose courts have exclusive jurisdiction over disputes, e.g. "Bengaluru". */
  jurisdictionCity: "",
  supportEmail: "support@alloysphere.online",
  securityEmail: "security@alloysphere.online",
  /** Contact for privacy and data-protection requests. */
  privacyEmail: "support@alloysphere.online",
  /** Grievance Officer under the IT Rules, 2011 and the DPDP Act, 2023. */
  grievanceOfficer: {
    name: "",
    email: "support@alloysphere.online",
  },
} as const;

/** Date the current Terms of Service and Privacy Policy took effect. */
export const LEGAL_LAST_UPDATED = "22 December 2026";

export function formatRegisteredAddress(): string {
  return COMPANY.registeredAddress.filter(Boolean).join(", ");
}
