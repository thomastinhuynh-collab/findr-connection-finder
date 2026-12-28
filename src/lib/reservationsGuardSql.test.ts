import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
const sql = readFileSync("db/manual-migrations/06_guard_reservations_columns.sql", "utf8");
const ids = ["buyr_id", "findr_id", "search_id", "proposal_id"];
const amounts = ["object_price", "buyr_fee", "findr_fee", "total_buyr_amount", "findr_payout_amount"];
const labels = ["label_provided_at", "label_path", "label_carrier", "label_tracking_number", "label_deadline_at", "label_rejected_at", "label_rejection_count", "label_reminder_24h_at", "label_reminder_48h_at"];
const reviews = ["reviews_opened_at", "reviews_reminded_at", "reviews_closed_at"];
const protectedColumns = [...ids, ...amounts, "stripe_payment_intent_id", "stripe_transfer_id", "accepted_at", "ship_from", ...labels, ...reviews, "dispute_resolution_type", "dispute_resolution_notes", "dispute_resolved_at"];
let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
    CREATE TABLE reservations (id int PRIMARY KEY, ${protectedColumns.map(c => `${c} text`).join(", ")},
    dispute_open boolean DEFAULT false, dispute_status text, dispute_reason text, dispute_description text, dispute_photo_url text, dispute_opened_at text,
    delivery_type text, delivery_address text, delivery_relay_point text, expires_at text, renewal_count int, renewal_requested boolean, approved_duration_days int, status text);
    GRANT ALL ON reservations TO authenticated, anon, service_role;`);
  await db.exec(sql);
}, 120000);
afterAll(async () => { await db?.close(); });
async function update(set: string, role = "authenticated", before = "") {
  await db.exec("RESET ROLE; DELETE FROM reservations; INSERT INTO reservations(id) VALUES (1);" + before);
  await db.exec(`SET ROLE ${role}`);
  try { return await db.query(`UPDATE reservations SET ${set} WHERE id=1 RETURNING id`); }
  finally { await db.exec("RESET ROLE"); }
}
describe("manual reservation column guard", () => {
  it.each(protectedColumns)("protects %s in the actual SQL and at runtime", async column => {
    expect(sql).toContain(`NEW.${column} IS DISTINCT FROM OLD.${column}`);
    await expect(update(`${column}='changed'`)).rejects.toThrow("reservation_server_only");
  });
  it("blocks signed-out changes too", async () => { await expect(update("object_price='1'", "anon")).rejects.toThrow("reservation_server_only"); });
  it("allows server writes", async () => { await expect(update("object_price='1', stripe_transfer_id='tr_test'", "service_role")).resolves.toMatchObject({ rows: [{ id: 1 }] }); });
  it("allows opening a dispute", async () => { await expect(update("dispute_open=true, dispute_status='ouvert', dispute_reason='autre', dispute_description='test', dispute_photo_url='photo', dispute_opened_at='now'" )).resolves.toMatchObject({ rows: [{ id: 1 }] }); });
  it("allows opening from aucun", async () => { await expect(update("dispute_open=true, dispute_status='ouvert'", "authenticated", "UPDATE reservations SET dispute_status='aucun';")).resolves.toMatchObject({ rows: [{ id: 1 }] }); });
  it.each(["dispute_open=false", "dispute_status='clos'", "dispute_status=NULL"])("never lets a browser close or resolve an open dispute: %s", async set => {
    await expect(update(set, "authenticated", "UPDATE reservations SET dispute_open=true, dispute_status='ouvert';")).rejects.toThrow("reservation_server_only");
  });
  it.each(["dispute_status='ouvert'", "dispute_open=true", "dispute_open=true, dispute_status='clos'"])("rejects invalid dispute transitions %s", async set => { await expect(update(set)).rejects.toThrow("reservation_server_only"); });
  it("preserves delivery, renewal and refusal writes", async () => { await expect(update("delivery_type='domicile', delivery_address='address', delivery_relay_point='relay', expires_at='tomorrow', renewal_count=1, renewal_requested=true, approved_duration_days=14, status='rejected'" )).resolves.toMatchObject({ rows: [{ id: 1 }] }); });
  it("allows unchanged sensitive fields", async () => { await expect(update("object_price=object_price, status='approved'")).resolves.toMatchObject({ rows: [{ id: 1 }] }); });
});
