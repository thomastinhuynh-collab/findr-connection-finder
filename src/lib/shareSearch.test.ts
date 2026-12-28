import { describe, expect, it, vi } from "vitest";
import { descriptionText, escapeHtml, shareSearchResponse, type ShareSearch } from "../../supabase/functions/share-search/page";

const id = "11111111-1111-4111-8111-111111111111";
const search: ShareSearch = { id, title: 'Sac <script>alert("x")</script> & vintage', description: '<p>Objet "rare" & joli</p>', status: "active", image_urls: ['https://images.example/photo.jpg?x=1&y=2'], image_url: null };
const request = (value = id) => new Request(`https://example.test/share-search?id=${value}`);

describe("public search sharing", () => {
  it("escapes every HTML special character", () => {
    expect(escapeHtml('<>&"\'')).toBe("&lt;&gt;&amp;&quot;&#39;");
  });
  it("returns escaped metadata, first photo and fixed destination without private fields", async () => {
    const response = await shareSearchResponse(request(), async () => ({ ...search, budget_min: 12345, user_id: "private-owner" }));
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
    expect(html).toContain('Sac &lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; vintage — findr');
    expect(html).toContain('content="Objet &quot;rare&quot; &amp; joli"');
    expect(html).toContain('content="https://images.example/photo.jpg?x=1&amp;y=2"');
    expect(html).toContain(`location.replace("https://findrapp.fr/recherche/${id}")`);
    expect(html).toContain('http-equiv="refresh"');
    expect(html).not.toContain('12345');
    expect(html).not.toContain('private-owner');
    expect(html).not.toContain('<script>alert');
  });
  it("strips HTML and limits descriptions to 160 characters", () => {
    expect(descriptionText('<script>secret()</script><p>' + 'é'.repeat(200) + '</p>')).toBe('é'.repeat(160));
    expect(descriptionText(null)).toBe("");
  });
  it.each(["reserved", "completed", "closed", "private", null])("returns the same generic 404 for non-public listing status %s", async (status) => {
    const unavailable = await shareSearchResponse(request(), async () => ({ ...search, status }));
    const absent = await shareSearchResponse(request(), async () => null);
    expect(unavailable.status).toBe(404);
    expect(await unavailable.text()).toBe(await absent.text());
  });
  it.each(["", "invalid", '<script>'])("rejects invalid UUID %s without looking up data", async (value) => {
    const load = vi.fn();
    expect((await shareSearchResponse(request(value), load)).status).toBe(404);
    expect(load).not.toHaveBeenCalled();
  });
  it.each([null, "javascript:alert(1)", "https://user:password@images.example/a.jpg"])('uses the fallback for a missing or unsafe photo %s', async (photo) => {
    const response = await shareSearchResponse(request(), async () => ({ ...search, image_urls: photo ? [photo] : null }));
    expect(await response.text()).toContain('content="https://findrapp.fr/social_share_1200x630.png"');
  });
  it("supports a legacy first photo", async () => {
    const response = await shareSearchResponse(request(), async () => ({ ...search, image_urls: [], image_url: "https://images.example/legacy.jpg" }));
    expect(await response.text()).toContain('content="https://images.example/legacy.jpg"');
  });
  it("does not expose lookup errors", async () => {
    const response = await shareSearchResponse(request(), async () => { throw new Error("private data"); });
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("private data");
  });
});