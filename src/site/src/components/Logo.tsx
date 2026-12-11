/* ハンマーの柄と回路の配線、2本の線でできた「R」 */
export default function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 21V3h7.5a4.5 4.5 0 0 1 0 9H5" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="miter" />
      <path d="M11 12l4.5 4.5H19V21" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="19" cy="21" r="1.6" fill="var(--ember)" />
    </svg>
  )
}
