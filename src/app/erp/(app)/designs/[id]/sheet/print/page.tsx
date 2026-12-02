import { redirect } from "next/navigation";

export default async function Go({ params }: PageProps<"/erp/designs/[id]/sheet/print">) {
  redirect(`/erp/print/design/${(await params).id}`);
}
