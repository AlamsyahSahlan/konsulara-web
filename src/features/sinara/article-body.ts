import type { ArticleSection } from "@/features/sinara/articles";

// Isi artikel buatan admin ditulis sebagai teks biasa. "## Judul" menjadi subjudul, "- butir" menjadi daftar, sisanya paragraf.
export function parseArticleBody(body: string): ArticleSection[] {
  const sections: { heading: string; paragraphs: string[]; bullets: string[] }[] = [];
  let current: { heading: string; paragraphs: string[]; bullets: string[] } | null = null;
  const ensure = () => (current ??= (sections[sections.push({ heading: "", paragraphs: [], bullets: [] }) - 1]));
  for (const block of body.replace(/\r\n/g, "\n").split(/\n{2,}/)) {
    const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
    if (lines.length === 0) continue;
    if (lines[0].startsWith("## ")) {
      current = { heading: lines[0].slice(3).trim(), paragraphs: [], bullets: [] };
      sections.push(current);
      lines.shift();
      if (lines.length === 0) continue;
    }
    const target = ensure();
    const bulletLines = lines.filter((line) => line.startsWith("- "));
    if (bulletLines.length === lines.length) target.bullets.push(...bulletLines.map((line) => line.slice(2).trim()));
    else target.paragraphs.push(lines.join(" "));
  }
  return sections.map((section) => ({ heading: section.heading, paragraphs: section.paragraphs, ...(section.bullets.length ? { bullets: section.bullets } : {}) }));
}

export function slugify(title: string): string {
  const slug = title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return slug.slice(0, 60).replace(/-+$/g, "") || "artikel";
}
