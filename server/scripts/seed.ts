/**
 * Fills an empty database with starter categories, areas and centers, three demo logins,
 * and a year of sample requests so every dashboard and chart has something to show.
 * It refuses to touch a database that already has requests in it.
 */
import mongoose from "mongoose";
import { createStaffAccount, auth } from "../src/auth.js";
import { Area, Category, RecyclingCenter } from "../src/models/catalog.js";
import { Notification } from "../src/models/notification.js";
import { Payment } from "../src/models/payment.js";
import { RequestModel } from "../src/models/request.js";
import { UserModel } from "../src/models/user.js";
import { TIME_SLOTS, type RequestStatus } from "../src/lib/constants.js";
import { dhakaDate } from "../src/lib/dates.js";
import { calculateFee, round2 } from "../src/lib/numbers.js";
import { passwordSchema } from "../src/lib/schemas.js";

const required = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing from .env (see .env.example)`);
  if (name.endsWith("PASSWORD")) passwordSchema.parse(value);
  return value;
};

// Fixed seed, so everyone who runs this gets the same sample data.
let state = 20260114;
const random = () => {
  state = (state * 1664525 + 1013904223) % 4294967296;
  return state / 4294967296;
};
const between = (min: number, max: number) => min + random() * (max - min);
const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;

const categories = [
  { name: "Plastic", slug: "plastic", pricePerKg: 12, recyclable: 0.86, description: "Bottles, containers and packaging. Rinse them and squash them flat so more fits in each bag.", examples: ["Water and soft drink bottles", "Shampoo bottles", "Food tubs", "Buckets", "Clean poly bags"] },
  { name: "Paper and cardboard", slug: "paper", pricePerKg: 8, recyclable: 0.94, description: "Newspapers, office paper and boxes. Keep them dry, because wet or oily paper cannot be pulped.", examples: ["Newspapers", "Cartons", "Exercise books", "Office paper", "Magazines"] },
  { name: "Glass", slug: "glass", pricePerKg: 10, recyclable: 0.97, description: "Bottles and jars of any colour. Wrap broken pieces in newspaper and mark the bag for our crew.", examples: ["Drink bottles", "Jam and pickle jars", "Sauce bottles", "Broken glass, wrapped"] },
  { name: "Metal", slug: "metal", pricePerKg: 15, recyclable: 0.98, description: "Steel, aluminium, copper and tin. Metal can be melted and reused again and again without losing quality.", examples: ["Drink cans", "Food tins", "Old cookware", "Wire", "Rods and offcuts"] },
  { name: "Organic", slug: "organic", pricePerKg: 5, recyclable: 0.9, description: "Kitchen and garden waste that we turn into compost. Leave out plastic bags, bones and cooking oil.", examples: ["Vegetable peel", "Fruit skins", "Leftover rice", "Tea leaves", "Leaves and cuttings"] },
  { name: "E-waste", slug: "e-waste", pricePerKg: 35, recyclable: 0.72, description: "Anything with a plug, battery or circuit board. We take it apart safely to recover the metals inside.", examples: ["Phones and chargers", "Laptops", "Cables", "Fans and irons", "Batteries"] },
  { name: "Textiles", slug: "textiles", pricePerKg: 9, recyclable: 0.8, description: "Clothes, sheets and fabric scraps. Wearable items are passed on and the rest becomes fibre or cleaning cloth.", examples: ["Old clothes", "Bed sheets", "Curtains", "Tailoring scraps"] },
  { name: "Bulky items", slug: "bulky", pricePerKg: 18, recyclable: 0.6, description: "Furniture and large household items that will not fit in a bin. Tell us the floor and whether there is a lift.", examples: ["Chairs and tables", "Mattresses", "Shelves", "Doors"] },
];
const areas = [
  ["Dhanmondi", "Dhaka", "All residential roads, including Satmasjid Road and Kalabagan."],
  ["Gulshan", "Dhaka", "Gulshan 1 and 2, including the Avenue and nearby offices."],
  ["Mirpur", "Dhaka", "Sections 1 to 14, Pallabi and Kazipara."],
  ["Uttara", "Dhaka", "Sectors 1 to 18 and the Airport Road side."],
  ["Mohammadpur", "Dhaka", "Town Hall, Shyamoli, Adabor and Bosila."],
  ["Agrabad", "Chattogram", "The commercial area, CDA residential area and Halishahar."],
] as const;
const centers = [
  ["Turag Materials Yard", "Bosila Road, Mohammadpur, Dhaka", "Plastic, paper, glass and metal sorting."],
  ["Green Loop Compost", "Amin Bazar, Savar, Dhaka", "Composting for kitchen and garden waste."],
  ["Circuit Recovery Works", "Tejgaon Industrial Area, Dhaka", "Dismantling of electronics and cables."],
] as const;

async function seed() {
  if (await RequestModel.exists({})) {
    console.log("This database already has collection requests, so nothing was changed.");
    return;
  }
  const ctx = await auth.$context;

  const ensureStaff = async (role: "admin" | "operator", name: string, email: string, password: string, phone: string) => {
    if (!(await UserModel.exists({ email }))) await createStaffAccount({ role, name, email, password, phone });
    return (await UserModel.findOne({ email }))!;
  };
  const ensureCustomer = async (name: string, email: string, phone: string, address: string, password?: string) => {
    if (!(await UserModel.exists({ email }))) {
      const user = await ctx.internalAdapter.createUser({ name, email, phone, address, role: "customer", isActive: true, emailVerified: false }, { method: "admin" });
      if (password) {
        await ctx.internalAdapter.linkAccount({ userId: user.id, providerId: "credential", accountId: user.id, password: await ctx.password.hash(password) });
      }
    }
    return (await UserModel.findOne({ email }))!;
  };

  const admin = await ensureStaff("admin", "Nusrat Jahan", required("DEMO_ADMIN_EMAIL"), required("DEMO_ADMIN_PASSWORD"), "01711000001");
  const operators = [
    await ensureStaff("operator", "Kamal Hossain", required("DEMO_OPERATOR_EMAIL"), required("DEMO_OPERATOR_PASSWORD"), "01811000001"),
    await ensureStaff("operator", "Shirin Akter", "shirin.operator@abar.example", required("DEMO_OPERATOR_PASSWORD"), "01811000002"),
  ];
  // Only the first customer can log in. The others exist to give the admin pages some variety.
  const customers = [
    await ensureCustomer("Tanvir Rahman", required("DEMO_CUSTOMER_EMAIL"), "01911000001", "House 27, Road 9A", required("DEMO_CUSTOMER_PASSWORD")),
    await ensureCustomer("Farhana Islam", "farhana@abar.example", "01911000002", "Flat 4B, 118 Gulshan Avenue"),
    await ensureCustomer("Sajid Mahmud", "sajid@abar.example", "01911000003", "Block C, Lane 6"),
    await ensureCustomer("Lamia Chowdhury", "lamia@abar.example", "01911000004", "Sector 7, Road 18"),
    await ensureCustomer("Bondhu Cafe", "bondhu.cafe@abar.example", "01911000005", "Shop 3, Satmasjid Road"),
  ];

  for (const { slug, recyclable, ...c } of categories) {
    await Category.updateOne({ name: c.name }, { $setOnInsert: { ...c, image: `/categories/${slug}.svg`, isActive: true } }, { upsert: true });
  }
  for (const [name, city, description] of areas) await Area.updateOne({ name, city }, { $setOnInsert: { description, isActive: true } }, { upsert: true });
  for (const [name, address, description] of centers) await RecyclingCenter.updateOne({ name }, { $setOnInsert: { address, description, isActive: true } }, { upsert: true });
  const [categoryDocs, areaDocs, centerDocs] = await Promise.all([Category.find().lean(), Area.find().lean(), RecyclingCenter.find().lean()]);
  const rateOf = new Map(categories.map((c) => [c.name, c.recyclable]));
  const centerFor = (name: string) =>
    centerDocs.find((c) => c.name === (name === "Organic" ? "Green Loop Compost" : name === "E-waste" ? "Circuit Recovery Works" : "Turag Materials Yard"))!;

  const DAY = 86_400_000;
  const flow: RequestStatus[] = ["REQUESTED", "APPROVED", "SCHEDULED", "COLLECTED", "AWAITING_PAYMENT", "PAID", "COMPLETED"];
  // [how many days ago it was created, final status, customer index, operator index]
  const plan: [number, RequestStatus, number?, number?][] = [];
  for (let monthsAgo = 11; monthsAgo >= 1; monthsAgo--) {
    const count = 3 + Math.round((11 - monthsAgo) * 0.45 + between(0, 2));
    for (let i = 0; i < count; i++) plan.push([monthsAgo * 30 + between(0, 27), random() < 0.08 ? "CANCELLED" : random() < 0.05 ? "REJECTED" : "COMPLETED"]);
  }
  plan.push(
    [20, "COMPLETED", 0, 0], [16, "COMPLETED", 1, 1], [13, "COMPLETED", 4, 0], [9, "PAID", 0, 0], [8, "PAID", 2, 1],
    [6, "AWAITING_PAYMENT", 0, 0], [6, "AWAITING_PAYMENT", 3, 1], [5, "COLLECTED", 4, 0], [3, "SCHEDULED", 0, 0],
    [3, "SCHEDULED", 1, 1], [2, "APPROVED", 2, 0], [1.5, "APPROVED", 3, 1], [1, "REQUESTED", 0], [0.6, "REQUESTED", 1], [0.2, "REQUESTED", 4],
  );
  plan.sort((a, b) => b[0] - a[0]);

  const requests: Record<string, unknown>[] = [];
  const payments: Record<string, unknown>[] = [];
  plan.forEach(([daysAgo, status, customerIndex, operatorIndex], n) => {
    const created = new Date(Date.now() - daysAgo * DAY);
    const after = (days: number) => new Date(Math.min(created.getTime() + days * DAY, Date.now() - 60_000));
    const customer = customers[customerIndex ?? Math.floor(random() * customers.length)]!;
    const operator = operators[operatorIndex ?? Math.floor(random() * operators.length)]!;
    const area = pick(areaDocs);
    const ended = status === "CANCELLED" || status === "REJECTED";
    const step = ended ? 0 : flow.indexOf(status);
    const reached = (s: RequestStatus) => step >= flow.indexOf(s);

    const chosen = [...categoryDocs].sort(() => random() - 0.5).slice(0, 1 + Math.floor(random() * 3));
    const items = chosen.map((c) => {
      const estimatedWeight = Math.round(between(3, c.name === "E-waste" ? 12 : 40));
      const actualWeight = reached("COLLECTED") ? round2(Math.max(1, estimatedWeight * between(0.85, 1.2))) : undefined;
      const recyclableWeight = actualWeight && round2(actualWeight * Math.min(1, rateOf.get(c.name)! * between(0.94, 1.03)));
      return {
        categoryId: c._id,
        name: c.name,
        image: c.image,
        unitPrice: c.pricePerKg,
        estimatedWeight,
        actualWeight,
        recycling:
          status === "COMPLETED"
            ? {
                status: "PROCESSED",
                recyclableWeight,
                nonRecyclableWeight: round2(actualWeight! - recyclableWeight!),
                centerId: centerFor(c.name)._id,
                centerName: centerFor(c.name).name,
                processedAt: after(4),
              }
            : { status: "PENDING" },
      };
    });
    const finalFee = reached("COLLECTED") ? calculateFee(items.map((i) => ({ weight: i.actualWeight!, unitPrice: i.unitPrice }))) : undefined;
    const upcoming = status === "SCHEDULED" || status === "APPROVED" || status === "REQUESTED";
    const pickupDate = dhakaDate(upcoming ? new Date(Date.now() + 2 * DAY) : after(2));
    const timeSlot = pick(TIME_SLOTS);
    const requestNumber = `WC-${dhakaDate(created).slice(2).replaceAll("-", "")}-DEM${String(n + 1).padStart(3, "0")}`;
    const by = { admin: `${admin.name} (admin)`, operator: `${operator.name} (operator)`, customer: `${customer.name} (customer)` };
    const actor: Record<string, string> = { REQUESTED: by.customer, APPROVED: by.admin, PAID: by.customer };
    const offsets = [0, 0.4, 0.8, 2, 2.05, 3, 4];
    const statusHistory = ended
      ? [
          { status: "REQUESTED", at: created, by: by.customer },
          { status, at: after(0.5), by: status === "REJECTED" ? by.admin : by.customer },
        ]
      : flow.slice(0, step + 1).map((s, i) => ({ status: s, at: after(offsets[i]!), by: actor[s] ?? by.operator }));

    const _id = new mongoose.Types.ObjectId();
    requests.push({
      _id,
      requestNumber,
      customer: { id: customer._id, name: customer.name, email: customer.email, phone: customer.phone },
      operator: reached("APPROVED") ? { id: operator._id, name: operator.name, email: operator.email, phone: operator.phone, assignedAt: after(0.4) } : undefined,
      items,
      pickup: { address: customer.address, areaId: area._id, areaName: area.name, city: area.city, preferredDate: pickupDate, timeSlot },
      schedule: reached("SCHEDULED") ? { date: pickupDate, timeSlot, confirmedAt: after(0.8) } : undefined,
      pickupRecord: reached("COLLECTED") ? { collectedAt: after(2) } : undefined,
      estimatedFee: calculateFee(items.map((i) => ({ weight: i.estimatedWeight, unitPrice: i.unitPrice }))),
      finalFee,
      status,
      paymentStatus: reached("PAID") ? "PAID" : "UNPAID",
      paidAt: reached("PAID") ? after(3) : undefined,
      completedAt: status === "COMPLETED" ? after(4) : undefined,
      rejectionReason: status === "REJECTED" ? "The address is outside our pickup route on that date." : undefined,
      cancelReason: status === "CANCELLED" ? "No longer needed" : undefined,
      statusHistory,
      createdAt: created,
      updatedAt: after(4),
    });
    if (reached("PAID")) {
      payments.push({
        tranId: `DEMO${String(n + 1).padStart(5, "0")}`,
        requestId: _id,
        requestNumber,
        customerId: customer._id,
        customerName: customer.name,
        amount: finalFee,
        status: "PAID",
        method: pick(["BKASH-BKash", "NAGAD-Nagad", "VISA-Dutch Bangla"]),
        gateway: "Sample data",
        paidAt: after(3),
        createdAt: after(3),
        updatedAt: after(3),
      });
    }
  });
  await RequestModel.insertMany(requests, { timestamps: false });
  await Payment.insertMany(payments, { timestamps: false });
  await Notification.create({
    userId: customers[0]!._id,
    type: "PAYMENT_DUE",
    title: "Your final fee is ready",
    message: "A collected pickup is waiting for payment.",
    link: "/dashboard/requests?status=AWAITING_PAYMENT",
  });
  console.log(`Added ${categoryDocs.length} categories, ${areaDocs.length} areas, ${centerDocs.length} centers, ${requests.length} requests and ${payments.length} payments.`);
  console.log("Demo logins are the DEMO_* values in your .env file.");
}

try {
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  await seed();
} finally {
  await mongoose.disconnect();
}
