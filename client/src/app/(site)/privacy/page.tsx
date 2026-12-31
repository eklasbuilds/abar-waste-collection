import type { Metadata } from "next";
import { Legal } from "@/components/site/legal";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <Legal
      title="Privacy policy"
      intro="What Abar stores about you, who can see it, and why."
      sections={[
        ["What we store", "Your name, email, phone number, optional address and profile photo, plus the pickup requests, photos and payments you create."],
        ["Who can see it", "Admins see requests so they can approve them. An operator sees your name, phone number and pickup address only for requests assigned to them. Other customers never see your information."],
        ["Payments", "Payments are handled by SSLCommerz. We send them your name, contact details and the amount. We never receive or store your card number or mobile banking PIN. We keep the transaction ID, method, amount and status."],
        ["The assistant", "Messages you send to the assistant are processed by Google Gemini to produce an answer. It has no access to your account, and we do not save the conversation. Please do not type personal details into it."],
        ["Images", "Photos you upload are stored with our image hosting provider. Waste and proof photos are shown only on the request they belong to."],
        ["Cookies", "We use one essential cookie to keep you logged in. We do not use advertising or tracking cookies."],
        ["Your choices", "You can update your details from your profile page. To close your account, email hello@abar.example."],
      ]}
    />
  );
}
