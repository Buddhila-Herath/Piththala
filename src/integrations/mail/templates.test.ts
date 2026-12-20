import { describe, expect, it } from "vitest";
import { escapeHtml, isMailTemplate, MAIL_TEMPLATES, renderMail } from "./templates";

const URL_OK = "http://localhost:3000/en/verify-email?token=abc";

describe("ADR-018 / requirement 8 localized email", () => {
  it("renders every template in English, Sinhala and Tamil with no missing keys", () => {
    for (const template of Object.keys(MAIL_TEMPLATES) as (keyof typeof MAIL_TEMPLATES)[]) {
      const subjects = new Set<string>();
      for (const locale of ["en", "si", "ta"]) {
        const mail = renderMail(template, locale, {
          name: "Amara",
          url: URL_OK,
          hours: 24,
          minutes: 60,
          days: 7,
          shop: "Kandy Brass",
        });
        expect(mail.subject, `${template}/${locale}`).not.toMatch(/mail\.|\{|\}/);
        expect(mail.text).not.toMatch(/\{[a-z]+\}/);
        expect(mail.html).toContain(`lang="${locale}"`);
        subjects.add(mail.subject);
      }
      expect(subjects.size, template).toBe(3);
    }
  });

  it("falls back to English for an unknown locale and fills placeholders", () => {
    const mail = renderMail("verifyEmail", "fr", { name: "Amara", url: URL_OK, hours: 24 });
    expect(mail.subject).toBe("Confirm your Piththala email address");
    expect(mail.text).toContain("Hello Amara,");
    expect(mail.text).toContain("24 hours");
    expect(mail.text).toContain(URL_OK);
  });

  it("escapes interpolated values and refuses non-http links (03 I04)", () => {
    const mail = renderMail("invitation", "en", { name: "<b>x</b>", shop: '<script>"', url: URL_OK, days: 7 });
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(() => renderMail("verifyEmail", "en", { url: "javascript:alert(1)" })).toThrow(/http/);
    expect(() => renderMail("verifyEmail", "en", {})).toThrow(/url/);
    expect(escapeHtml(`&<>"'`)).toBe("&amp;&lt;&gt;&quot;&#39;");
  });

  it("omits the greeting without a name and recognizes only known templates", () => {
    expect(renderMail("passwordChanged", "ta").text).not.toContain("{name}");
    expect(isMailTemplate("verifyEmail")).toBe(true);
    expect(isMailTemplate("toString")).toBe(false);
    expect(isMailTemplate(42)).toBe(false);
  });
});
