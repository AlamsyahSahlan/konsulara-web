import { Badge, type BadgeProps } from "@/components/ui/badge";
import { STATUS_LABEL, STATUS_TONE } from "@/features/office/status-presentation";
import type { AgentStatus } from "@/features/office/types";

export function StatusBadge({ status, ...props }: Omit<BadgeProps, "tone" | "children"> & { status: AgentStatus }) {
  return <Badge {...props} tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>;
}
