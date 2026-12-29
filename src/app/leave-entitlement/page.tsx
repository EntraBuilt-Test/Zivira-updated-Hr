// Leave Entitlement is now a tab inside Leave Management (Dec 2026).
import { redirect } from "next/navigation";

export default function LeaveEntitlementRedirect() {
  redirect("/leave?tab=entitlement");
}
