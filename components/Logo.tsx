// โลโก้ Factory Energy AI (ตัวอาคารโรงงาน + สายฟ้า + โหนด AI) — SVG แบบ inline ใช้ซ้ำได้
export default function Logo({ size = 34, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Factory Energy AI">
      <defs><linearGradient id="fe-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#00D9FF" /><stop offset="1" stopColor="#00E5A0" /></linearGradient></defs>
      <path d="M6 57V35l12-8v8l12-8v8l12-8V12h8v45z" fill="url(#fe-g)" opacity=".92" />
      <path d="M30 36 22.5 48H29l-3 9 12-14h-7l3-7z" fill="#FFB020" stroke="#060B16" strokeWidth="1.2" strokeLinejoin="round" />
      <g stroke="#8B5CF6" strokeWidth="1.6" strokeLinecap="round" fill="none"><path d="M14 15l10-5 9 7M33 17l9 9" /></g>
      <g fill="#8B5CF6" stroke="#060B16" strokeWidth="1"><circle cx="14" cy="15" r="3" /><circle cx="24" cy="10" r="3" /><circle cx="33" cy="17" r="3" /></g>
    </svg>
  );
}
