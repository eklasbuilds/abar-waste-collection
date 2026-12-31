/** Drives the real app over HTTP against a real MongoDB. Only SSLCommerz and Gemini are replaced by local stand-ins. */
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { MongoMemoryServer } from "mongodb-memory-server";

const CLIENT = "http://localhost:3000";
const PASSWORD = "Passw0rdTest";
let mongo: MongoMemoryServer;
let api: Server;
let external: Server;
let base = "";

/** What the stand-in gateway believes happened, keyed by tran_id. */
const gateway = new Map<string, Record<string, string>>();
let geminiRequest: any;
let geminiStatus = 200;

type Res = { status: number; body: any; headers: Headers };
async function http(method: string, path: string, token?: string, body?: unknown): Promise<Res> {
  const res = await fetch(base + path, {
    method,
    headers: { ...(body !== undefined && { "content-type": "application/json" }), ...(token && { authorization: `Bearer ${token}` }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => null), headers: res.headers };
}
const authPost = (path: string, body: unknown, cookie = "") =>
  fetch(`${base}/api/auth${path}`, { method: "POST", headers: { "content-type": "application/json", origin: CLIENT, cookie }, body: JSON.stringify(body) });
const cookieOf = (res: Response) => res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
async function login(email: string, password = PASSWORD) {
  const res = await authPost("/sign-in/email", { email, password });
  assert.equal(res.status, 200, await res.clone().text());
  const cookie = cookieOf(res);
  const token = (await (await fetch(`${base}/api/auth/token`, { headers: { cookie } })).json()).token as string;
  return { cookie, token };
}
const callback = (kind: string, body: Record<string, string>) =>
  fetch(`${base}/api/payments/callback/${kind}`, { method: "POST", body: new URLSearchParams(body), redirect: "manual" });
const pay = (tranId: string, over: Record<string, string> = {}) => {
  const session = gateway.get(tranId)!;
  gateway.set(tranId, { ...session, status: "VALID", val_id: `VAL${tranId}`, bank_tran_id: `BANK${tranId}`, card_type: "BKASH-BKash", risk_level: "0", ...over });
};

const t: Record<string, string> = {};
const cookies: Record<string, string> = {};
const ids: Record<string, string> = {};

before(async () => {
  mongo = await MongoMemoryServer.create();
  external = createServer(async (req, res) => {
    const url = new URL(req.url!, "http://x");
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const json = (data: unknown, status = 200) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(data));
    if (url.pathname === "/gwprocess/v4/api.php") {
      const f = Object.fromEntries(new URLSearchParams(raw));
      gateway.set(f.tran_id!, { tran_id: f.tran_id!, currency_type: f.currency!, currency_amount: f.total_amount!, amount: f.total_amount!, status: "PENDING", val_id: "" });
      return json({ status: "SUCCESS", GatewayPageURL: `https://gateway.test/${f.tran_id}` });
    }
    if (url.pathname.endsWith("validationserverAPI.php")) {
      return json([...gateway.values()].find((g) => g.val_id === url.searchParams.get("val_id")) ?? { status: "INVALID_TRANSACTION" });
    }
    if (url.pathname.endsWith("merchantTransIDvalidationAPI.php")) {
      const g = gateway.get(url.searchParams.get("tran_id")!);
      return json({ APIConnect: "DONE", no_of_trans_found: g ? 1 : 0, element: g ? [g] : [] });
    }
    geminiRequest = { url: req.url, key: req.headers["x-goog-api-key"], body: JSON.parse(raw) };
    json(geminiStatus === 200 ? { candidates: [{ content: { parts: [{ text: "Rinse it first." }] }, finishReason: "STOP" }] } : { error: { message: "nope" } }, geminiStatus);
  }).listen(0);
  const externalUrl = `http://127.0.0.1:${(external.address() as AddressInfo).port}`;

  Object.assign(process.env, {
    NODE_ENV: "test",
    MONGODB_URI: mongo.getUri("test"),
    CLIENT_URL: CLIENT,
    SERVER_URL: "http://localhost:4000",
    BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-1",
    SSLCZ_STORE_ID: "store",
    SSLCZ_STORE_PASSWORD: "pass",
    SSLCZ_BASE_URL: externalUrl,
    GEMINI_API_KEY: "test-key",
    GEMINI_BASE_URL: externalUrl,
  });
  const { app } = await import("../src/app.js");
  const { createStaffAccount } = await import("../src/auth.js");
  const mongoose = (await import("mongoose")).default;
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  await createStaffAccount({ name: "Admin", email: "admin@test.dev", password: PASSWORD, role: "admin" });
  api = app.listen(0);
  base = `http://127.0.0.1:${(api.address() as AddressInfo).port}`;
  t.admin = (await login("admin@test.dev")).token;
});

after(async () => {
  api?.close();
  external?.close();
  await (await import("mongoose")).default.disconnect();
  await mongo?.stop();
});

test("registration creates customers only and validates input", async () => {
  const person = { name: "Rafi Ahmed", email: "rafi@test.dev", password: PASSWORD, phone: "01712345678" };
  assert.equal((await authPost("/sign-up/email", { ...person, phone: "123" })).status, 400);
  assert.equal((await authPost("/sign-up/email", { ...person, phone: undefined })).status, 400);
  assert.equal((await authPost("/sign-up/email", { ...person, password: "alllowercase1" })).status, 400);
  assert.equal((await authPost("/sign-up/email", { ...person, role: "admin", isActive: false })).status, 200);
  assert.ok((await authPost("/sign-up/email", person)).status >= 400, "email must be unique");
  assert.equal((await authPost("/sign-up/email", { ...person, name: "Mitu Khan", email: "mitu@test.dev" })).status, 200);
  ({ token: t.rafi, cookie: cookies.rafi } = (await login("rafi@test.dev")) as any);
  t.mitu = (await login("mitu@test.dev")).token;
  const me = await http("GET", "/api/me", t.rafi);
  assert.equal(me.body.role, "customer", "a role sent at sign-up is ignored");
  assert.equal(me.body.phone, "01712345678");
  assert.equal((await authPost("/sign-in/email", { email: "rafi@test.dev", password: "WrongPass1" })).status, 401);
});

test("nobody can change their own role", async () => {
  const update = await authPost("/update-user", { role: "admin" }, cookies.rafi);
  assert.ok(update.status >= 400);
  const patched = await http("PATCH", "/api/me", t.rafi, { name: "Rafi A", phone: "01712345678", role: "admin", isActive: false });
  assert.equal(patched.status, 200);
  assert.equal(patched.body.role, "customer");
  assert.equal(patched.body.isActive, true);
});

test("tokens are verified", async () => {
  assert.equal((await http("GET", "/api/me")).status, 401);
  assert.equal((await http("GET", "/api/me", "junk")).status, 401);
  const [h, p, s] = t.rafi!.split(".");
  const payload = JSON.parse(Buffer.from(p!, "base64url").toString());
  const forged = `${h}.${Buffer.from(JSON.stringify({ ...payload, role: "admin", sub: "0".repeat(24) })).toString("base64url")}.${s}`;
  assert.equal((await http("GET", "/api/me", forged)).status, 401);
  const none = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${p}.`;
  assert.equal((await http("GET", "/api/me", none)).status, 401);
});

test("admin manages the catalog and operators", async () => {
  const category = { name: "Plastic", description: "Bottles and containers.", image: "/categories/plastic.svg", examples: ["PET bottles"], pricePerKg: 12.5 };
  assert.equal((await http("POST", "/api/admin/categories", t.rafi, category)).status, 403);
  assert.equal((await http("POST", "/api/admin/categories", t.admin, { ...category, pricePerKg: -1 })).status, 400);
  assert.equal((await http("POST", "/api/admin/categories", t.admin, { ...category, image: "https://evil.example/x.png" })).status, 400);
  const plastic = await http("POST", "/api/admin/categories", t.admin, category);
  assert.equal(plastic.status, 201, JSON.stringify(plastic.body));
  ids.plastic = plastic.body._id;
  assert.equal((await http("POST", "/api/admin/categories", t.admin, { ...category, name: "PLASTIC" })).status, 409);
  ids.paper = (await http("POST", "/api/admin/categories", t.admin, { ...category, name: "Paper", pricePerKg: 8 })).body._id;
  ids.hidden = (await http("POST", "/api/admin/categories", t.admin, { ...category, name: "Hidden", isActive: false })).body._id;
  assert.deepEqual((await http("GET", "/api/categories")).body.map((c: any) => c.name), ["Paper", "Plastic"]);

  const area = { name: "Dhanmondi", city: "Dhaka", description: "Roads 1 to 32." };
  ids.area = (await http("POST", "/api/admin/areas", t.admin, area)).body._id;
  ids.closedArea = (await http("POST", "/api/admin/areas", t.admin, { ...area, name: "Closed", isActive: false })).body._id;
  ids.center = (await http("POST", "/api/admin/recycling-centers", t.admin, { name: "Matuail", address: "Matuail, Dhaka" })).body._id;

  for (const key of ["op1", "op2"]) {
    const created = await http("POST", "/api/admin/operators", t.admin, { name: `Operator ${key}`, email: `${key}@test.dev`, phone: "01812345678", password: PASSWORD });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    assert.equal(created.body.mustChangePassword, true);
    ids[key] = created.body._id;
    t[key] = (await login(`${key}@test.dev`)).token;
  }
  assert.equal((await http("GET", "/api/admin/stats", t.op1)).status, 403);
  assert.equal((await http("GET", "/api/operator/stats", t.rafi)).status, 403);
  assert.equal((await http("GET", "/api/requests", t.op1)).status, 403);
});

const booking = async () => {
  const { addDays } = await import("../src/lib/dates.js");
  return {
    items: [
      { categoryId: ids.plastic, estimatedWeight: 10, unitPrice: 0.01 },
      { categoryId: ids.paper, estimatedWeight: 5 },
    ],
    phone: "01712345678",
    address: "House 12, Road 5",
    areaId: ids.area,
    preferredDate: addDays(2),
    timeSlot: "10:00-12:00",
  };
};
const newRequest = async (token = t.rafi) => {
  const res = await http("POST", "/api/requests", token, await booking());
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body;
};

test("requests are validated and priced by the server", async () => {
  const b = await booking();
  assert.equal((await http("POST", "/api/requests", t.rafi, { ...b, areaId: ids.closedArea })).status, 400);
  assert.equal((await http("POST", "/api/requests", t.rafi, { ...b, items: [{ categoryId: ids.hidden, estimatedWeight: 5 }] })).status, 400);
  assert.equal((await http("POST", "/api/requests", t.rafi, { ...b, preferredDate: "2020-01-01" })).status, 400);
  assert.equal((await http("POST", "/api/requests", t.rafi, { ...b, items: [b.items[0], b.items[0]] })).status, 400);
  assert.equal((await http("POST", "/api/requests", t.rafi, { ...b, items: [] })).status, 400);
  const request = await newRequest();
  ids.request = request._id;
  assert.equal(request.estimatedFee, 165);
  assert.equal(request.items[0].unitPrice, 12.5, "client supplied price is ignored");
  assert.equal(request.status, "REQUESTED");
  assert.equal(request.paymentStatus, "UNPAID");
  assert.match(request.requestNumber, /^WC-\d{6}-[A-Z2-9]{5}$/);
  assert.ok((await http("GET", "/api/notifications", t.admin)).body.items.some((n: any) => n.type === "NEW_REQUEST"));
});

test("ownership is enforced", async () => {
  assert.equal((await http("GET", `/api/requests/${ids.request}`, t.mitu)).status, 403);
  assert.equal((await http("POST", `/api/requests/${ids.request}/cancel`, t.mitu, {})).status, 403);
  assert.equal((await http("GET", `/api/operator/requests/${ids.request}`, t.op1)).status, 403, "not assigned yet");
  assert.equal((await http("POST", `/api/admin/requests/${ids.request}/approve`, t.rafi, { operatorId: ids.op1 })).status, 403);
  assert.equal((await http("GET", "/api/requests/not-an-id", t.rafi)).status, 404);
});

test("approve, reassign, schedule and collect", async () => {
  const at = `/api/admin/requests/${ids.request}`;
  const op = `/api/operator/requests/${ids.request}`;
  const { addDays, dhakaDate } = await import("../src/lib/dates.js");
  assert.equal((await http("POST", `${at}/approve`, t.admin, { operatorId: ids.rafi ?? "0".repeat(24) })).status, 400);
  assert.equal((await http("POST", `${at}/approve`, t.admin, { operatorId: ids.op2 })).body.status, "APPROVED");
  assert.equal((await http("POST", `${at}/approve`, t.admin, { operatorId: ids.op2 })).status, 409, "cannot approve twice");
  assert.equal((await http("PATCH", `/api/admin/operators/${ids.op2}`, t.admin, { isActive: false })).status, 409, "has open work");
  assert.equal((await http("POST", `${at}/reassign`, t.admin, { operatorId: ids.op1 })).body.operator.name, "Operator op1");
  assert.equal((await http("GET", op, t.op2)).status, 403, "previous operator loses access");

  const weights = (body: any, a: number, b: number) => ({ items: [{ itemId: body.items[0]._id, actualWeight: a }, { itemId: body.items[1]._id, actualWeight: b }], collectedDate: dhakaDate() });
  const current = (await http("GET", op, t.op1)).body;
  assert.equal((await http("POST", `${op}/collect`, t.op1, weights(current, 9, 6))).status, 409, "must schedule first");
  assert.equal((await http("POST", `${op}/schedule`, t.op1, { date: addDays(-1), timeSlot: "10:00-12:00" })).status, 400);
  assert.equal((await http("POST", `${op}/schedule`, t.op1, { date: addDays(1), timeSlot: "10:00-12:00" })).body.status, "SCHEDULED");
  assert.equal((await http("POST", `${op}/collect`, t.op1, { items: [weights(current, 9, 6).items[0]], collectedDate: dhakaDate() })).status, 400, "all categories needed");
  assert.equal((await http("POST", `${op}/collect`, t.op1, weights(current, 0, 6))).status, 400);

  // A price change after booking must not affect this request.
  await http("PATCH", `/api/admin/categories/${ids.plastic}`, t.admin, { pricePerKg: 99 });
  const collected = await http("POST", `${op}/collect`, t.op1, { ...weights(current, 9.5, 6.25), finalFee: 1, notes: "Two bags" });
  assert.equal(collected.body.status, "COLLECTED", JSON.stringify(collected.body));
  assert.equal(collected.body.finalFee, 168.75);
  assert.equal((await http("POST", `/api/requests/${ids.request}/cancel`, t.rafi, {})).status, 409, "too late to cancel");
  assert.equal((await http("POST", `${at}/reject`, t.admin, { reason: "Changed our mind" })).status, 409);
  assert.equal((await http("POST", "/api/payments/initiate", t.rafi, { requestId: ids.request })).status, 409, "not confirmed yet");
  const confirmed = await http("POST", `${op}/confirm-fee`, t.op1, { finalFee: 5 });
  assert.equal(confirmed.body.status, "AWAITING_PAYMENT");
  assert.equal(confirmed.body.finalFee, 168.75);
  assert.equal(confirmed.body.paymentStatus, "UNPAID");
});

const statusOf = async () => {
  const { status, paymentStatus } = (await http("GET", `/api/requests/${ids.request}`, t.rafi)).body;
  return `${status}/${paymentStatus}`;
};
const initiate = async () => {
  const res = await http("POST", "/api/payments/initiate", t.rafi, { requestId: ids.request });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.tranId as string;
};

test("payments: forged, failed, cancelled, mismatched, then paid exactly once", async () => {
  assert.equal((await http("POST", "/api/payments/initiate", t.mitu, { requestId: ids.request })).status, 403);

  const forged = await initiate();
  assert.equal(await statusOf(), "AWAITING_PAYMENT/PENDING");
  const res = await callback("success", { tran_id: forged, val_id: "MADE-UP", status: "VALID", amount: "168.75" });
  assert.equal(res.status, 303);
  assert.equal(await statusOf(), "AWAITING_PAYMENT/PENDING", "a success callback alone proves nothing");

  await callback("fail", { tran_id: forged, error: "Card declined" });
  assert.equal(await statusOf(), "AWAITING_PAYMENT/FAILED");

  const cancelled = await initiate();
  await callback("cancel", { tran_id: cancelled });
  assert.equal(await statusOf(), "AWAITING_PAYMENT/UNPAID");

  const cheap = await initiate();
  pay(cheap, { currency_amount: "10.00", amount: "10.00" });
  await callback("success", { tran_id: cheap, val_id: `VAL${cheap}` });
  assert.equal(await statusOf(), "AWAITING_PAYMENT/FAILED", "wrong amount is refused");

  // Reusing one real val_id for a different transaction must not work.
  const first = await initiate();
  await callback("success", { tran_id: first, val_id: `VAL${cheap}` });
  assert.notEqual(await statusOf(), "PAID/PAID");

  const second = await initiate();
  pay(second);
  await Promise.all(Array.from({ length: 6 }, (_, i) => callback(i % 2 ? "ipn" : "success", { tran_id: second, val_id: `VAL${second}` })));
  assert.equal(await statusOf(), "PAID/PAID");
  assert.equal((await http("POST", "/api/payments/initiate", t.rafi, { requestId: ids.request })).status, 409);

  // The customer also finishes the older gateway tab.
  pay(first);
  await callback("success", { tran_id: first, val_id: `VAL${first}` });
  const { payments, statusHistory } = (await http("GET", `/api/requests/${ids.request}`, t.rafi)).body;
  assert.equal(payments.filter((p: any) => p.status === "PAID").length, 1);
  assert.equal(payments.find((p: any) => p.tranId === first).needsRefund, true);
  assert.equal(statusHistory.filter((h: any) => h.status === "PAID").length, 1);
  const notes = (await http("GET", "/api/notifications", t.rafi)).body.items.filter((n: any) => n.type === "PAYMENT_COMPLETED");
  assert.equal(notes.length, 1, "notified once");
  assert.equal((await http("GET", "/api/payments", t.rafi)).body.total, 5);
  assert.equal((await http("GET", `/api/payments/${second}`, t.mitu)).status, 404);
});

test("recycling must balance before the request can complete", async () => {
  const op = `/api/operator/requests/${ids.request}`;
  const { items } = (await http("GET", op, t.op1)).body;
  const [plastic, paper] = items;
  const put = (item: any, body: any) => http("PUT", `${op}/recycling/${item._id}`, t.op1, body);
  assert.equal((await put(plastic, { recyclableWeight: 9, nonRecyclableWeight: 1 })).status, 400, "9 + 1 is not 9.5");
  assert.equal((await put(plastic, { recyclableWeight: 10, nonRecyclableWeight: -0.5 })).status, 400);
  assert.equal((await put(plastic, { recyclableWeight: 9.2, nonRecyclableWeight: 0.3, centerId: ids.center, notes: "Baled" })).status, 200);
  assert.equal((await http("POST", `${op}/complete`, t.op1)).status, 409, "paper is still pending");
  assert.equal((await put(paper, { recyclableWeight: 6, nonRecyclableWeight: 0.25 })).status, 200);
  assert.equal((await http("POST", `${op}/complete`, t.op2)).status, 403);
  assert.equal((await http("POST", `${op}/complete`, t.op1)).body.status, "COMPLETED");
  assert.equal(await statusOf(), "COMPLETED/PAID");
});

test("statistics come from the records", async () => {
  const { body: s } = await http("GET", "/api/admin/stats", t.admin);
  assert.equal(s.totalRevenue, 168.75);
  assert.equal(s.totalWaste, 15.75);
  assert.equal(s.totalRecycled, 15.2);
  assert.equal(s.totalNonRecyclable, 0.55);
  assert.deepEqual([s.totalCustomers, s.totalOperators, s.completedRequests], [2, 2, 1]);
  assert.deepEqual(s.byCategory.map((c: any) => [c.name, c.weight]), [["Plastic", 9.5], ["Paper", 6.25]]);
  assert.equal(s.byCenter[0].recoveryRate, 96.8);
  assert.equal(s.byArea[0].revenue, 168.75);
  assert.equal(s.monthlyRevenue.length, 12);
  assert.equal(s.monthlyRevenue.at(-1).revenue, 168.75);
  const mine = (await http("GET", "/api/requests/stats", t.rafi)).body;
  assert.deepEqual([mine.totalRequests, mine.totalWaste, mine.totalPaid], [1, 15.75, 168.75]);
  assert.equal((await http("GET", "/api/requests/stats", t.mitu)).body.totalRequests, 0);
  assert.equal((await http("GET", "/api/operator/stats", t.op1)).body.completed, 1);
});

test("used records are protected, unused ones can go", async () => {
  assert.equal((await http("DELETE", `/api/admin/categories/${ids.plastic}`, t.admin)).status, 409);
  assert.equal((await http("DELETE", `/api/admin/categories/${ids.hidden}`, t.admin)).status, 200);
  assert.equal((await http("DELETE", `/api/admin/areas/${ids.area}`, t.admin)).status, 409);
  assert.equal((await http("DELETE", `/api/admin/areas/${ids.closedArea}`, t.admin)).status, 200);
  assert.equal((await http("DELETE", `/api/admin/recycling-centers/${ids.center}`, t.admin)).status, 409);
  assert.equal((await http("DELETE", `/api/admin/operators/${ids.op1}`, t.admin)).status, 409);
  assert.equal((await http("DELETE", `/api/admin/requests/${ids.request}`, t.admin)).status, 409);
  const toggled = await http("PATCH", `/api/admin/categories/${ids.paper}`, t.admin, { isActive: false });
  assert.deepEqual(toggled.body.examples, ["PET bottles"], "a partial update leaves other fields alone");
  await http("PATCH", `/api/admin/categories/${ids.paper}`, t.admin, { isActive: true });
});

test("cancel, reject and delete", async () => {
  const cancelled = await newRequest();
  assert.equal((await http("POST", `/api/requests/${cancelled._id}/cancel`, t.rafi, { reason: "Not needed" })).body.status, "CANCELLED");
  const rejected = await newRequest();
  assert.equal((await http("POST", `/api/admin/requests/${rejected._id}/reject`, t.admin, {})).status, 400, "reason is required");
  const res = await http("POST", `/api/admin/requests/${rejected._id}/reject`, t.admin, { reason: "Outside our route" });
  assert.equal(res.body.rejectionReason, "Outside our route");
  assert.equal((await http("DELETE", `/api/admin/requests/${rejected._id}`, t.admin)).status, 200);
});

test("search, filter and pagination", async () => {
  for (let i = 0; i < 4; i++) await newRequest(t.mitu);
  const list = async (query: string) => (await http("GET", `/api/admin/requests?${query}`, t.admin)).body;
  assert.equal((await list("q=mitu")).total, 4);
  const [a, b] = [await list("q=mitu&limit=3&page=1"), await list("q=mitu&limit=3&page=2")];
  assert.equal(new Set([...a.items, ...b.items].map((r: any) => r._id)).size, 4);
  assert.equal((await list("status=COMPLETED&paymentStatus=PAID")).total, 1);
  assert.equal((await list("q=.*")).total, 0, "search text is not treated as a pattern");
  assert.equal((await http("GET", "/api/admin/requests?status[$ne]=X", t.admin)).status, 200);
});

test("deactivated operators are locked out at once", async () => {
  assert.equal((await http("PATCH", `/api/admin/operators/${ids.op2}`, t.admin, { isActive: false })).status, 200);
  assert.equal((await http("GET", "/api/operator/stats", t.op2)).status, 403, "existing token stops working");
  assert.equal((await authPost("/sign-in/email", { email: "op2@test.dev", password: PASSWORD })).status, 403);
  assert.equal((await http("DELETE", `/api/admin/operators/${ids.op2}`, t.admin)).status, 200);
});

test("operators replace their temporary password", async () => {
  const { cookie, token } = await login("op1@test.dev");
  assert.equal((await authPost("/change-password", { currentPassword: "WrongPass1", newPassword: "NewPassw0rd" }, cookie)).status, 400);
  assert.equal((await http("GET", "/api/me", token)).body.mustChangePassword, true);
  assert.equal((await authPost("/change-password", { currentPassword: PASSWORD, newPassword: "NewPassw0rd" }, cookie)).status, 200);
  assert.equal((await http("GET", "/api/me", token)).body.mustChangePassword, false);
});

test("uploads check the real file type", async () => {
  const send = (bytes: Uint8Array<ArrayBuffer>, kind = "profiles") => {
    const form = new FormData();
    form.append("image", new Blob([bytes], { type: "image/png" }), "x.png");
    return fetch(`${base}/api/uploads/${kind}`, { method: "POST", headers: { authorization: `Bearer ${t.rafi}` }, body: form });
  };
  assert.equal((await send(new TextEncoder().encode("<script>"))).status, 400);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
  assert.equal((await send(png, "categories")).status, 403);
  assert.equal((await send(new Uint8Array(4 * 1024 * 1024 + 1))).status, 400);
  const ok = await send(png);
  assert.equal(ok.status, 201);
  const { url } = (await ok.json()) as { url: string };
  await (await import("node:fs/promises")).rm(`uploads/${url.split("/").pop()}`);
});

test("the assistant knows the catalog and reports errors", async () => {
  const ask = (messages: unknown) => http("POST", "/api/ai/chat", undefined, { messages });
  const res = await ask([{ role: "user", content: "Hi" }, { role: "assistant", content: "Hello" }, { role: "user", content: "Can I recycle a bottle?" }]);
  assert.equal(res.body.reply, "Rinse it first.");
  assert.equal(geminiRequest.key, "test-key");
  assert.deepEqual(geminiRequest.body.contents.map((c: any) => c.role), ["user", "model", "user"]);
  assert.match(geminiRequest.body.systemInstruction.parts[0].text, /Plastic: .*BDT 99\/kg/);
  assert.equal((await ask([])).status, 400);
  geminiStatus = 500;
  assert.equal((await ask([{ role: "user", content: "Hi" }])).status, 502);
  geminiStatus = 429;
  assert.equal((await ask([{ role: "user", content: "Hi" }])).status, 429);
});
