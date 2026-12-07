import { Loading } from "@/features/app/AppLoading";

// Shown the moment "Open the app" is tapped (Next prefetches it with the link), instead of the landing page
// sitting still while /app is fetched (R53).
export default function AppLoading() {
  return <Loading />;
}
