export type VerificationChecklistItem = {
  key: "phone" | "photo" | "identity" | "ktpDoc" | "cvDoc" | "proofDoc" | "bankAccount";
  label: string;
  done: boolean;
};

export type VerificationChecklistSource = {
  ownerPhone?: string | null;
  photoUrl?: string | null;
  legalName?: string;
  identityNumberMasked?: string;
  bankName?: string;
  bankAccountNumberMasked?: string;
  bankAccountHolder?: string;
  hasBankAccount?: boolean;
  documents?: ReadonlyArray<{ kind: string; mime: string }>;
};

export function getVerificationChecklist(record: VerificationChecklistSource): {
  items: VerificationChecklistItem[];
  missing: VerificationChecklistItem[];
  ready: boolean;
} {
  const docs = record.documents ?? [];
  const legalName = record.legalName?.trim() ?? "";
  const holder = record.bankAccountHolder?.trim() ?? "";
  const bankReady = Boolean(
    record.bankName?.trim()
    && (record.hasBankAccount ?? Boolean(record.bankAccountNumberMasked?.trim()))
    && holder
    && legalName
    && holder.toLowerCase() === legalName.toLowerCase(),
  );

  const items: VerificationChecklistItem[] = [
    {
      key: "phone",
      label: "Nomor telepon genggam (HP) aktif",
      done: Boolean(record.ownerPhone?.trim()),
    },
    {
      key: "photo",
      label: "Foto wajah profil",
      done: Boolean(record.photoUrl),
    },
    {
      key: "identity",
      label: "Nama lengkap sesuai Kartu Tanda Penduduk (KTP) & Nomor Induk Kependudukan (NIK) 16 angka",
      done: Boolean(legalName && record.identityNumberMasked?.trim()),
    },
    {
      key: "ktpDoc",
      label: "Unggah foto Kartu Tanda Penduduk (KTP)",
      done: docs.some((doc) => doc.kind === "ktp"),
    },
    {
      key: "cvDoc",
      label: "Unggah Daftar Riwayat Hidup (Curriculum Vitae / CV) format PDF",
      done: docs.some((doc) => doc.kind === "cv" && doc.mime === "application/pdf"),
    },
    {
      key: "proofDoc",
      label: "Unggah minimal 1 bukti keahlian (Sertifikat/Ijazah atau Portofolio/Bukti Praktik)",
      done: docs.some((doc) => doc.kind === "sertifikat" || doc.kind === "portofolio"),
    },
    {
      key: "bankAccount",
      label: "Data rekening bank pencairan (nama pemilik sama persis dengan nama KTP)",
      done: bankReady,
    },
  ];

  const missing = items.filter((item) => !item.done);
  return { items, missing, ready: missing.length === 0 };
}
