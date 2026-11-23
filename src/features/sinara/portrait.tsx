const SKIN = ["#f1c7a3", "#e8b48c", "#d9a07a", "#c68863", "#a8734e"] as const;
const HAIR = ["#2b2623", "#3a2a20", "#6b4430", "#1c1a19", "#8a5a34"] as const;
const CLOTHES = ["#1f4d45", "#3b6a8c", "#7a5a7f", "#a8643a", "#5f7d4a", "#7a6040"] as const;
const BACKGROUND = ["#e3ede9", "#f4eee2", "#e5eef5"] as const;

function hash(text: string): number {
  let value = 5381;
  for (let index = 0; index < text.length; index += 1) value = ((value << 5) + value + text.charCodeAt(index)) >>> 0;
  return value;
}

function pick<T>(list: readonly T[], seed: number, shift: number): T {
  return list[(seed >>> shift) % list.length];
}

// Potret ilustrasi bergaya datar, dibuat otomatis dari id. Bukan foto dan bukan orang sungguhan.
export function PortraitIllustration({ seed, className }: { seed: string; className?: string }) {
  const value = hash(seed);
  const skin = pick(SKIN, value, 0);
  const hair = pick(HAIR, value, 3);
  const clothes = pick(CLOTHES, value, 6);
  const background = pick(BACKGROUND, value, 9);
  const style = (value >>> 11) % 4;
  const glasses = (value >>> 14) % 3 === 0;

  return (
    <svg viewBox="0 0 64 64" role="presentation" aria-hidden className={className} xmlns="http://www.w3.org/2000/svg">
      <rect width="64" height="64" fill={background} />
      {style === 1 ? <path d="M20 30C20 15 26 12 32 12C38 12 44 15 44 30L45 46L19 46Z" fill={hair} /> : null}
      <path d="M8 66C8 51 18 45 32 45C46 45 56 51 56 66Z" fill={clothes} />
      <rect x="28" y="38" width="8" height="9" rx="3" fill={skin} />
      <circle cx="32" cy="29" r="11" fill={skin} />
      {style === 0 ? <path d="M21 28C21 18 26 14 32 14C38 14 43 18 43 28C40 23 36 22 32 22C28 22 24 23 21 28Z" fill={hair} /> : null}
      {style === 1 ? <path d="M21 29C21 19 26 15 32 15C38 15 43 19 43 29C41 24 37 22 32 22C27 22 23 24 21 29Z" fill={hair} /> : null}
      {style === 2 ? (
        <>
          <circle cx="32" cy="12" r="5" fill={hair} />
          <path d="M21 28C21 18 26 15 32 15C38 15 43 18 43 28C40 23 36 22 32 22C28 22 24 23 21 28Z" fill={hair} />
        </>
      ) : null}
      {style === 3 ? <path d="M21 27C22 18 27 14 33 14C39 14 43 18 43 26C41 21 38 20 34 21C30 22 25 21 21 27Z" fill={hair} /> : null}
      <circle cx="28" cy="30" r="1.2" fill="#2b2623" />
      <circle cx="36" cy="30" r="1.2" fill="#2b2623" />
      <path d="M28.5 35C30 36.6 34 36.6 35.5 35" stroke="#7a4a35" strokeWidth="1.3" strokeLinecap="round" fill="none" />
      {glasses ? (
        <g stroke="#3a3a36" strokeWidth="1" fill="none">
          <circle cx="28" cy="30" r="3.4" />
          <circle cx="36" cy="30" r="3.4" />
          <path d="M31.4 30H32.6" />
        </g>
      ) : null}
    </svg>
  );
}
