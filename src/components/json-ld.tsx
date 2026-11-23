// Menyisipkan data terstruktur (JSON-LD). Karakter "<" di-escape agar isi tidak dapat menutup tag script.
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
