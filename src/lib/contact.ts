import type { OrganizationProfile } from "./types";

/** The association's registered Chinese name: page titles, schema.org, fallbacks. */
export const ORGANIZATION_NAME = "台灣尤塞氏症暨視聽弱協會";

/** The association's community groups. */
export const LINE_GROUP_URL = "https://line.me/ti/g2/53ghCyQ0KSgYg4vKqt3GT19pWRe0PKydKIrGUQ";
/** The LINE invite as copied from the app; shown only in the footer and on /contact. */
export const LINE_GROUP_INVITE_URL = `${LINE_GROUP_URL}?utm_source=invitation&utm_medium=link_copy&utm_campaign=default`;
export const FACEBOOK_GROUP_URL = "https://www.facebook.com/groups/ushersyndrometw";

export const FALLBACK_ORGANIZATION_PROFILE: OrganizationProfile = {
  name: ORGANIZATION_NAME,
  address: "台北市中正區忠孝西路一段50號14樓之20、22號",
  tax_id: "00577231",
  email: "president@usher.org.tw",
  phone: "0912142352",
};

export function formatPhoneForDisplay(phone: string): string {
  const digits = phone.replace(/\D/g, "");

  if (digits.length === 10 && digits.startsWith("09")) {
    return `${digits.slice(0, 4)}-${digits.slice(4, 7)}-${digits.slice(7)}`;
  }

  return phone;
}

export function getPhoneHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/**
 * Donation channel shown on /contact until the CMS copy carries real
 * donation instructions (it currently only has a “待建立金流” placeholder).
 * Public bank details: safe to keep in source, but they must stay in one place.
 */
export const DONATION_INFO = {
  bank: "台北富邦銀行",
  accountNumber: "82120000204387",
} as const;

export function formatDonationAccount(info: typeof DONATION_INFO): string {
  return `帳戶 ${info.bank} 帳號 ${info.accountNumber}`;
}

const DONATION_PLACEHOLDER_PATTERN = /待建立金流/;

/**
 * The CMS contact copy carries a “（待建立金流）” placeholder until real
 * donation information is authored. When the placeholder is present, drop the
 * placeholder markdown section so the page can render a structured donation
 * card instead of patching the account number into the copy.
 */
export function extractContactContent(content: string): {
  content: string;
  donationPending: boolean;
} {
  const donationPending = DONATION_PLACEHOLDER_PATTERN.test(content);
  if (!donationPending) {
    return { content, donationPending: false };
  }

  const withoutDonationSection = content
    .split(/^#{1,6}\s*捐款管道/m)[0]
    .trim();
  return { content: withoutDonationSection, donationPending: true };
}
