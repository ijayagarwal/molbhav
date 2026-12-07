import { cookies } from "next/headers";
import { HomeScreen } from "@/features/app/HomeScreen";

// /app: Onboarding for a new device, then Home (DESIGN §12.1, §12.2). A Convex Auth session cookie means a
// returning visitor, so Home's code starts downloading at once (R53); it is only a hint, never an access check.
export default async function AppHome() {
  const jar = await cookies();
  const returning = jar.has("__Host-__convexAuthRefreshToken") || jar.has("__convexAuthRefreshToken");
  return <HomeScreen returning={returning} />;
}
