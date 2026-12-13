import type { LevelProgress } from '../domain/progression.ts'

type MascotProps = {
  evolution: LevelProgress['evolution']
  size?: number
}

/** Original Mosslight forest spirit, drawn as inline SVG so it works offline. */
export default function Mascot({ evolution, size = 108 }: MascotProps) {
  const elder = evolution === 'elder'
  const blooming = evolution === 'bloom' || elder
  const sprout = evolution !== 'seedling'

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      role="img"
      aria-label={`Your ${evolution} forest spirit`}
      className={`mascot mascot--${evolution}`}
    >
      <ellipse cx="65" cy="112" rx="35" ry="8" fill="#496d45" opacity=".12" />
      <path d="M34 77c-7-13-4-34 10-45 5-17 25-24 38-13 20 1 30 19 26 37 8 20-3 44-23 48-17 11-44 1-51-14-9 0-14-7-13-14 3-2 8-1 13 1Z" fill="#84a978" />
      <path d="M39 76c-5-13-1-30 11-39 7-13 23-18 33-9 16 1 25 14 20 31 6 15-4 34-18 38-14 9-34 2-41-12-7 1-12-2-13-6 2-3 5-4 8-3Z" fill="#9bc18b" />
      <path d="M42 81c7 8 16 11 26 11 13 0 23-7 28-17-3 17-16 29-32 28-13-1-23-9-27-22Z" fill="#6f9367" opacity=".54" />
      {elder && <path d="M45 35c2-11-2-18-10-24 13-1 22 6 24 17 2-10 9-17 20-20-4 11-3 19 2 26" fill="none" stroke="#617d50" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5" />}
      {sprout && <path d="M61 25c-2-13-13-18-23-13 2 11 11 17 23 13Zm5 1c2-12 11-17 21-15-2 11-9 16-21 15Z" fill="#6d9a5c" stroke="#577b4b" strokeWidth="1.5" />}
      {blooming && <g className="mascot-flower" transform="translate(91 28)">
        <path d="M0-12c6-1 8 4 5 9 7-4 12-1 10 5-2 5-8 4-11 1 2 7-2 11-7 9-5-2-4-8-1-11-7 2-11-2-9-7 2-5 8-4 11-1-2-7 1-11 7-9Z" fill="#f1bf7a" />
        <circle r="3.3" fill="#fbefd3" />
      </g>}
      {elder && <g transform="translate(36 57)">
        <circle r="3" fill="#f2cc84" /><circle cx="10" cy="-8" r="2.2" fill="#f2cc84" />
      </g>}
      <ellipse cx="55" cy="68" rx="2.3" ry="3" fill="#344338" />
      <ellipse cx="78" cy="68" rx="2.3" ry="3" fill="#344338" />
      <path d="M62 77c3 3 7 3 10 0" fill="none" stroke="#526d50" strokeLinecap="round" strokeWidth="2" />
      <ellipse cx="47" cy="74" rx="5" ry="2.4" fill="#dc9c85" opacity=".47" />
      <ellipse cx="86" cy="74" rx="5" ry="2.4" fill="#dc9c85" opacity=".47" />
      <path d="M49 101c0 6 5 9 10 9m21-9c0 6-5 9-10 9" fill="none" stroke="#688962" strokeLinecap="round" strokeWidth="4" />
      <path d="M52 43c-7 3-12 9-14 16" fill="none" stroke="#dce9d1" strokeLinecap="round" strokeWidth="3" opacity=".8" />
      {elder && <path d="M20 43c-3 2-3 6 0 7 4 1 4-6 8-5" fill="none" stroke="#e6ba73" strokeLinecap="round" strokeWidth="2" />}
    </svg>
  )
}
