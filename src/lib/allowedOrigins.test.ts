import { describe, expect, it } from "vitest";
import { allowedOrigin, FALLBACK_ORIGIN } from "../../supabase/functions/_shared/allowedOrigins";
describe("Stripe return origins", () => {
  it.each(["https://findrapp.fr", "https://www.findrapp.fr", "https://findr-connection-finder.lovable.app"])("allows published origin %s", value => {
    expect(allowedOrigin(value)).toBe(value);
  });
  it.each(["https://id-preview--example.lovable.app", "http://localhost:8080"])("allows %s only with development explicitly enabled", value => {
    expect(allowedOrigin(value)).toBe(FALLBACK_ORIGIN);
    expect(allowedOrigin(value, true)).toBe(value);
  });
  it.each([undefined, "", "https://evil.test", "https://findrapp.fr.evil.test", "https://evil-lovable.app", "https://preview.lovable.app.evil.test", "https://user:secret@findrapp.fr", "https://findrapp.fr/path", "https://findrapp.fr?next=evil", "https://findrapp.fr#evil", "//findrapp.fr", "http://findrapp.fr", "https://preview.lovable.app:8443", "http://localhost.evil.test:8080", "http://127.0.0.1:8080", "javascript:alert(1)"])("rejects unsafe origin %s", value => {
    expect(allowedOrigin(value, true)).toBe(FALLBACK_ORIGIN);
  });
});
