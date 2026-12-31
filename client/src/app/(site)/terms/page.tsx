import type { Metadata } from "next";
import { Legal } from "@/components/site/legal";

export const metadata: Metadata = { title: "Terms and conditions" };

export default function TermsPage() {
  return (
    <Legal
      title="Terms and conditions"
      intro="The rules for using Abar to book, collect and pay for waste pickups."
      sections={[
        ["Your request", "Choose the categories that match your waste and give a fair estimate of the weight. We may reject a request if the address, date or waste type is not something we can serve, and we will tell you why."],
        ["Fees", "The estimate is a guide. The final fee is the weight recorded at collection multiplied by the price per kg saved when you made the request."],
        ["Payment", "Payment is due once the final fee has been confirmed. Sorting starts after your payment has been verified."],
        ["Cancelling", "You can cancel for free until the operator has collected your waste. After that the final fee applies."],
        ["Waste we do not accept", "Do not include medical, chemical, explosive or radioactive waste. Operators can refuse anything unsafe to carry."],
        ["Ownership", "Waste becomes our responsibility once it has been collected. Please check bags for valuables and personal documents first."],
        ["Accounts", "Keep your password private. We may deactivate accounts that misuse the service."],
      ]}
    />
  );
}
