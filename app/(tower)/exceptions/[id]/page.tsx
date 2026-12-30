import { Investigation } from "@/components/tower/investigation";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Investigation id={(await params).id} />;
}
