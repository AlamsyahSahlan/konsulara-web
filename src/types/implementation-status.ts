export const IMPLEMENTATION_STATUSES = ["implemented", "partial", "not_implemented"] as const;

export type ImplementationStatus = (typeof IMPLEMENTATION_STATUSES)[number];

export const IMPLEMENTATION_STATUS_LABEL: Record<ImplementationStatus, string> = {
  implemented: "Sudah diimplementasikan",
  partial: "Sebagian diimplementasikan",
  not_implemented: "Belum diimplementasikan",
};
