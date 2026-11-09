import { describe, expect, it } from "vitest";
import {
  DONATION_INFO,
  extractContactContent,
  formatDonationAccount,
  formatPhoneForDisplay,
  getPhoneHref,
} from "./contact";

describe("formatPhoneForDisplay", () => {
  it("formats a Taiwanese mobile number", () => {
    expect(formatPhoneForDisplay("0912142352")).toBe("0912-142-352");
  });

  it("leaves non-mobile numbers untouched", () => {
    expect(formatPhoneForDisplay("02-1234-5678")).toBe("02-1234-5678");
  });
});

describe("getPhoneHref", () => {
  it("builds a tel: href from digits only", () => {
    expect(getPhoneHref("0912-142-352")).toBe("tel:0912142352");
  });
});

describe("donation account", () => {
  it("formats the donated account string in one place", () => {
    expect(formatDonationAccount(DONATION_INFO)).toBe(
      "帳戶 台北富邦銀行 帳號 82120000204387"
    );
  });
});

describe("extractContactContent", () => {
  it.each([
    "## 捐款管道\n\n（待建立金流）",
    "## 捐款管道\n\n(待建立金流）",
    "## 捐款管道\n\n（待建立金流)",
    "## 捐款管道\n\n(待建立金流)",
  ])("detects the donation placeholder and drops the section (%#)", (content) => {
    const result = extractContactContent(content);
    expect(result.donationPending).toBe(true);
    expect(result.content).not.toContain("待建立金流");
    expect(result.content).not.toContain("捐款管道");
  });

  it("passes real content through untouched", () => {
    const content = "## 捐款管道\n\n請匯款至本會帳戶。";
    const result = extractContactContent(content);
    expect(result.donationPending).toBe(false);
    expect(result.content).toBe(content);
  });
});
