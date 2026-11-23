import { Badge, type BadgeTone } from "@/components/ui/badge";
import {
  IMPLEMENTATION_STATUS_LABEL,
  type ImplementationStatus,
} from "@/types/implementation-status";

const STATUS_TONE: Record<ImplementationStatus, BadgeTone> = {
  implemented: "success",
  partial: "warning",
  not_implemented: "neutral",
};

export function ImplementationStatusBadge({ status }: { status: ImplementationStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{IMPLEMENTATION_STATUS_LABEL[status]}</Badge>;
}
