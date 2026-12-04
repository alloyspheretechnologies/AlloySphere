import { MessagesView } from "@/components/messages/messages-view";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ to?: string | string[] }>;
}) {
  const { to } = await searchParams;
  const startWith = typeof to === "string" && UUID.test(to) ? to : undefined;
  return <MessagesView startWith={startWith} />;
}
