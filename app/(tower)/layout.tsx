import type { ReactNode } from "react";
import { TowerShell } from "@/components/tower/shell";

export default function Layout({ children }: { children: ReactNode }) {
  return <TowerShell>{children}</TowerShell>;
}
