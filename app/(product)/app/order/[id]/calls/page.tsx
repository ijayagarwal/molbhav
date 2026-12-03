import { CallsScreen } from "@/features/app/CallsScreen";

// /app/order/[id]/calls: a cancelled or failed order's calls, recordings and conversations (R43, DESIGN §12.10).
export default async function CallsPage({ params }: PageProps<"/app/order/[id]/calls">) {
  const { id } = await params;
  return <CallsScreen orderId={id} />;
}
