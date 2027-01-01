import type { ReactNode } from "react";

import { CodingProfilesNav } from "@/components/platforms/CodingProfilesNav";

export default function CodingProfilesLayout({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-6">
      <CodingProfilesNav />
      {children}
    </div>
  );
}
