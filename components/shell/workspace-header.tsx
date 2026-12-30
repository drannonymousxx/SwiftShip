import { Truck } from "lucide-react";

export function WorkspaceHeader() {
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-6 py-5 sm:px-10">
        <span className="grid size-9 place-items-center rounded-md bg-primary text-primary-foreground">
          <Truck aria-hidden="true" size={19} />
        </span>
        <span className="font-semibold text-primary">SwiftShip Control Tower</span>
      </div>
    </header>
  );
}
