// A sloop cut at the waterline, the way a sea chart shows a section: sails in
// the air, keel in the water. Hero of the front page. The drawing is far wider
// than any screen and centred on the boat, so the parent sets only the height
// and clips the sides. Its lower edge is plain `deep`, to run into a `bg-deep`
// section below. The boat rolls gently (`.boat-roll` in index.css).
export default function SailboatScene({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 4000 400" aria-hidden="true">
      {/* Skerries on the horizon */}
      <path d="M1290 302 Q1350 278 1420 284 T1540 266 T1660 290 L1720 302Z" className="fill-land" />
      <path d="M2250 302 Q2300 284 2370 288 T2520 258 T2690 280 T2840 302Z" className="fill-land" />
      <path d="M0 300 H4000 V400 H0Z" className="fill-deep" />

      <g className="boat-roll stroke-ink" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        {/* Keel and rudder */}
        <path d="M1974 312 H2040 L2030 374 H1984Z" className="fill-surface" />
        <path d="M1903 300 L1925 306 L1920 352 H1906Z" className="fill-surface" />
        {/* Cabin and hull */}
        <path d="M1956 264 L1968 248 H2040 L2062 262Z" className="fill-surface" />
        <path d="M1882 256 C1950 268 2050 266 2128 246 C2120 272 2108 290 2090 302 C2050 324 1940 322 1900 302Z" className="fill-surface" />
        <path d="M1888 272 C1955 283 2050 281 2121 263" fill="none" />
        {/* Mast and boom (the jib's luff is the forestay) */}
        <path d="M2012 262 V24 M2012 234 H1898" fill="none" />
        {/* Mainsail and jib */}
        <path d="M2006 34 C1962 96 1922 164 1902 226 H2006Z" className="fill-shallow" />
        <path d="M2013 34 L2124 242 C2088 242 2052 238 2022 228 C2032 170 2030 100 2013 34Z" className="fill-surface" />
        <path d="M2012 24 L1984 16 L2012 8Z" className="fill-magenta" stroke="none" />
        <path d="M2012 24 V8" />
      </g>

      {/* The water in front of everything below the waterline */}
      <path d="M0 300 H4000 V401 H0Z" className="fill-deep" fillOpacity="0.72" />
      <path d="M1700 322 H1850 M2150 322 H2330 M1790 346 H1870 M2120 346 H2210" className="stroke-deep-on" strokeOpacity="0.3" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
