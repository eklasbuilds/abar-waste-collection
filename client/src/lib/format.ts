const TIMEZONE = "Asia/Dhaka";

export const money = (n: number) =>
  `৳${n.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
export const kg = (n: number) => `${n.toLocaleString("en-US", { maximumFractionDigits: 2 })} kg`;

/** For calendar dates stored as YYYY-MM-DD. */
export const day = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" });
export const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { timeZone: TIMEZONE, day: "numeric", month: "short", year: "numeric" });
export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: TIMEZONE, day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
export const monthName = (m: string, style: "short" | "long" = "short") =>
  new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: style, ...(style === "long" && { year: "numeric" }) });

/** The gateway sends "BKASH-BKash" or "VISA-Dutch Bangla". Show "BKash" or "Visa, Dutch Bangla". */
export const payMethod = (raw?: string) => {
  if (!raw) return undefined;
  const [kind, ...rest] = raw.split("-");
  const bank = rest.join("-").trim();
  if (!bank || bank.toLowerCase() === kind.toLowerCase()) return bank || kind;
  return `${kind[0]}${kind.slice(1).toLowerCase()}, ${bank}`;
};

export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(new Date());
export const daysFromNow = (n: number) => new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(new Date(Date.now() + n * 86_400_000));

const hour = (t: string) => {
  const h = Number(t.slice(0, 2));
  return `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;
};
export const slot = (s: string) => {
  const [from, to] = s.split("-");
  return `${hour(from)} to ${hour(to)}`;
};

export const sum = (list: number[]) => Math.round(list.reduce((a, b) => a + b, 0) * 100) / 100;
export const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
