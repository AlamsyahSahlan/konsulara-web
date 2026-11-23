import type { Metadata } from "next";

import { ForgotPasswordForm } from "@/features/platform/auth-forms";

export const metadata: Metadata = {
  title: "Lupa Kata Sandi",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
