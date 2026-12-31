import { env } from "../env.js";
import { ApiError } from "./http.js";
import { CURRENCY } from "./constants.js";

const baseUrl = env.SSLCZ_BASE_URL ?? `https://${env.SSLCZ_IS_LIVE ? "securepay" : "sandbox"}.sslcommerz.com`;
const credentials = () => ({ store_id: env.SSLCZ_STORE_ID!, store_passwd: env.SSLCZ_STORE_PASSWORD! });

async function call(path: string, init?: RequestInit): Promise<Record<string, any>> {
  try {
    const response = await fetch(baseUrl + path, { ...init, signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as Record<string, any>;
  } catch (error) {
    // Log the path without its query string, which carries the store password.
    console.error("SSLCommerz request failed", path.split("?")[0], error instanceof Error ? error.message : error);
    throw new ApiError(502, "The payment gateway is not responding. Please try again shortly.", "GATEWAY_ERROR");
  }
}

export async function createSession(input: {
  tranId: string;
  amount: number;
  requestNumber: string;
  customer: { name: string; email: string; phone: string; address: string; city: string };
}): Promise<string> {
  const callback = (name: string) => `${env.SERVER_URL}/api/payments/callback/${name}`;
  const { customer } = input;
  const data = await call("/gwprocess/v4/api.php", {
    method: "POST",
    body: new URLSearchParams({
      ...credentials(),
      total_amount: input.amount.toFixed(2),
      currency: CURRENCY,
      tran_id: input.tranId,
      success_url: callback("success"),
      fail_url: callback("fail"),
      cancel_url: callback("cancel"),
      ipn_url: callback("ipn"),
      emi_option: "0",
      cus_name: customer.name,
      cus_email: customer.email,
      cus_phone: customer.phone,
      cus_add1: customer.address,
      cus_city: customer.city,
      cus_postcode: "1000",
      cus_country: "Bangladesh",
      shipping_method: "NO",
      num_of_item: "1",
      product_name: `Waste collection ${input.requestNumber}`,
      product_category: "Service",
      product_profile: "non-physical-goods",
    }),
  });
  if (data.status !== "SUCCESS" || !data.GatewayPageURL) {
    console.error("SSLCommerz refused the session:", data.failedreason);
    throw new ApiError(502, "The payment gateway could not start this payment. Please try again.", "GATEWAY_ERROR");
  }
  return data.GatewayPageURL as string;
}

export interface GatewayTransaction {
  status: string;
  tranId: string;
  valId: string;
  amount: number;
  currency: string;
  bankTranId?: string;
  method?: string;
  riskLevel?: string;
}

const toTransaction = (d: Record<string, any>): GatewayTransaction => ({
  status: String(d.status ?? ""),
  tranId: String(d.tran_id ?? ""),
  valId: String(d.val_id ?? ""),
  // currency_amount is what the shop asked for; amount is always the BDT equivalent
  amount: Number(d.currency_amount ?? d.amount),
  currency: String(d.currency_type ?? d.currency ?? ""),
  bankTranId: d.bank_tran_id || undefined,
  method: d.card_type || undefined,
  riskLevel: d.risk_level === undefined ? undefined : String(d.risk_level),
});

export const isPaid = (t: GatewayTransaction) => t.status === "VALID" || t.status === "VALIDATED";

/** Order validation API: asks the gateway about the val_id it sent us. */
export async function validatePayment(valId: string): Promise<GatewayTransaction> {
  const query = new URLSearchParams({ val_id: valId, ...credentials(), v: "1", format: "json" });
  return toTransaction(await call(`/validator/api/validationserverAPI.php?${query}`));
}

/** Transaction query API: finds the payment by our own id. Used when no callback reached us. */
export async function findPayment(tranId: string): Promise<GatewayTransaction | null> {
  const query = new URLSearchParams({ tran_id: tranId, ...credentials(), v: "1", format: "json" });
  const data = await call(`/validator/api/merchantTransIDvalidationAPI.php?${query}`);
  const found = (Array.isArray(data.element) ? data.element : []).map(toTransaction) as GatewayTransaction[];
  return found.find(isPaid) ?? found[0] ?? null;
}
