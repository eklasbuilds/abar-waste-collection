export default function Loading() {
  return (
    <div className="grid grow place-items-center py-40" role="status" aria-label="Loading">
      <svg viewBox="0 0 40 40" className="size-14 animate-spin [animation-duration:1.2s]" aria-hidden>
        <path d="M31 20a11 11 0 1 1-3.700-8.200" fill="none" stroke="#0a6b47" strokeWidth="5" strokeLinecap="round" />
        <path d="M32 4v10H22z" fill="#ffc933" />
      </svg>
    </div>
  );
}
