import { CuratorTabs } from "@/components/tabs";
import { requireCurator } from "@/lib/supabase-server";

export default async function CuratorLayout({ children }: { children: React.ReactNode }) {
  await requireCurator();
  return <div className="wrap page stack-lg"><CuratorTabs />{children}</div>;
}
