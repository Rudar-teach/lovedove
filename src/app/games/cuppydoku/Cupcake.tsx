export type CupcakeStyle = {
  frosting: string;
  cup: string;
  cupStripe: string;
  topper: string;
  topperType: 'heart' | 'star' | 'cherry' | 'swirl' | 'sprinkles';
};

/**
 * Kawaii cupcake drawn as inline SVG (no assets, scales to any cell).
 * Placement pop-in / squash is handled by the wrapping motion elements
 * in the game page.
 */
export function Cupcake({ style, size = 44 }: { style: CupcakeStyle; size?: number }) {
  const s = style;
  const topperCenter = (
    <>
      {s.topperType === 'heart' && (
        <path
          d="M12 6.2c-.9-1.5-3-1.9-4.1-.5-1 1.3-.5 3 .8 4l3.2 2.6 3.2-2.6c1.3-1 1.8-2.7.8-4-1.1-1.4-3.2-1-4.1.5v.4z"
          transform="translate(4.2 1.6) scale(.85)"
          fill={s.topper}
        />
      )}
      {s.topperType === 'star' && (
        <path
          d="M12 4.5l1.7 3.8 4 .4-3 2.6.9 3.9-3.6-2.2-3.6 2.2.9-3.9-3-2.6 4-.4z"
          transform="translate(4.2 1.2) scale(.8)"
          fill={s.topper}
          stroke="white"
          strokeWidth="0.8"
        />
      )}
      {s.topperType === 'cherry' && (
        <>
          <path d="M12 9c1.5-3.5 4.5-4.5 5.5-4.5" stroke="#16a34a" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <circle cx="11.2" cy="8.4" r="2.6" fill={s.topper} />
          <circle cx="10.4" cy="7.6" r="0.7" fill="#fca5a5" />
        </>
      )}
      {s.topperType === 'swirl' && (
        <path
          d="M12 4a4 4 0 1 1-4 4 3 3 0 1 0 3-3 2 2 0 1 1 2 2"
          stroke={s.topper}
          strokeWidth="1.6"
          fill="none"
          strokeLinecap="round"
        />
      )}
      {s.topperType === 'sprinkles' && (
        <>
          <rect x="9" y="5.5" width="2.6" height="1" rx=".5" fill={s.topper} transform="rotate(-25 10 6)" />
          <rect x="13.5" y="7.5" width="2.6" height="1" rx=".5" fill={s.topper} transform="rotate(30 14.5 8)" />
          <rect x="11" y="9.5" width="2.6" height="1" rx=".5" fill={s.topper} transform="rotate(-15 12 10)" />
        </>
      )}
    </>
  );

  return (
    <div
      className="select-none pointer-events-none"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
        {/* frosting swirl */}
        <path
          d="M4.5 11.5c-.4-3.2 2-5.5 5-5.5 1-2.6 5.2-3 6.4-.4 2.9.2 4.8 2.6 4.1 5.6.3 1.6-.4 2.4-1.5 2.4h-12.6c-1.1 0-1.6-.8-1.4-2.1z"
          fill={s.frosting}
          stroke="white"
          strokeWidth="1.2"
        />
        {/* kawaii face on the frosting */}
        <circle cx="9.2" cy="11.5" r="0.9" fill="#3f3f46" />
        <circle cx="14.8" cy="11.5" r="0.9" fill="#3f3f46" />
        <path d="M11 13.4c.6.6 1.4.6 2 0" stroke="#3f3f46" strokeWidth="0.9" fill="none" strokeLinecap="round" />
        <circle cx="7.6" cy="12.6" r="0.8" fill="#f9a8d4" opacity="0.9" />
        <circle cx="16.4" cy="12.6" r="0.8" fill="#f9a8d4" opacity="0.9" />
        {/* topper */}
        <g>{topperCenter}</g>
        {/* cup */}
        <path d="M5.5 14h13l-1.6 6.2c-.2.9-.9 1.4-1.8 1.4h-6.2c-.9 0-1.6-.5-1.8-1.4L5.5 14z" fill={s.cup} />
        <path d="M9.2 14l1 7.2M12 14v7.2M14.8 14l-1 7.2" stroke={s.cupStripe} strokeWidth="1.4" />
      </svg>
    </div>
  );
}
