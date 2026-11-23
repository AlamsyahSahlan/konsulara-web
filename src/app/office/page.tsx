import type { Metadata } from "next";

import { OfficeWorkspace } from "@/features/office/ui/office-workspace";

export const metadata: Metadata = {
  title: "Kantor Virtual",
};

export default function OfficePage() {
  return <OfficeWorkspace />;
}
