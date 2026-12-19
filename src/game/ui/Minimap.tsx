import { sampleNodeAtS, type TrackDefinition } from '../track/TrackDefinition';

interface MinimapProps {
  track: TrackDefinition;
  bikeX: number;
  bikeZ: number;
  bikeHeading: number;
}

/**
 * Rectangular softly rounded north-up course minimap projected from TrackDefinition.
 * Map stays north-up (+X east, -Z north) while the orange rider marker rotates by bikeHeading.
 */
export function Minimap({ track, bikeX, bikeZ, bikeHeading }: MinimapProps) {
  const width = 148;
  const height = 104;
  const pad = 14;
  const { minX, maxX, minZ, maxZ } = track.minimapBounds;
  const spanX = Math.max(10, maxX - minX);
  const spanZ = Math.max(10, maxZ - minZ);
  const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanZ);
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;

  const toSvg = (wx: number, wz: number) => ({
    x: width * 0.5 + (wx - cx) * scale,
    y: height * 0.5 + (wz - cz) * scale,
  });

  const pathD = track.minimapPoints
    .map((p, i) => {
      const pt = toSvg(p.x, p.z);
      return `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');

  const riderPt = toSvg(bikeX, bikeZ);
  const finishNode = sampleNodeAtS(track, track.totalLengthM);
  const finishPt = toSvg(finishNode.x, finishNode.z);
  const deg = (bikeHeading * 180) / Math.PI;

  return (
    <div
      className="relative rounded-xl overflow-hidden"
      style={{
        width,
        height,
        background: 'rgba(12, 16, 13, 0.86)',
        border: '1.5px solid rgba(244, 242, 236, 0.24)',
        boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
      }}
      aria-label="Course minimap (north up)"
    >
      <div className="absolute top-1.5 right-2 text-[9px] font-bold tracking-widest text-[#f4f2ec]/45 pointer-events-none">
        N
      </div>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {/* Subtle topographic guide grid */}
        <line x1={width * 0.5} y1={8} x2={width * 0.5} y2={height - 8} stroke="rgba(244,242,236,0.06)" strokeWidth="1" />
        <line x1={8} y1={height * 0.5} x2={width - 8} y2={height * 0.5} stroke="rgba(244,242,236,0.06)" strokeWidth="1" />

        {/* Trail course polyline */}
        <path d={pathD} fill="none" stroke="rgba(244,242,236,0.2)" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d={pathD} fill="none" stroke="#e4ded2" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />

        {/* Checkpoints */}
        {track.checkpoints.map((cp) => {
          const n = sampleNodeAtS(track, cp.s);
          const pt = toSvg(n.x, n.z);
          return <circle key={cp.index} cx={pt.x} cy={pt.y} r="3" fill="#46a36e" stroke="#0d120f" strokeWidth="1" />;
        })}

        {/* Finish marker */}
        <circle cx={finishPt.x} cy={finishPt.y} r="4.2" fill="#f0b429" stroke="#0d120f" strokeWidth="1.2" />

        {/* Rotating directional rider arrow */}
        <g transform={`translate(${riderPt.x.toFixed(1)}, ${riderPt.y.toFixed(1)}) rotate(${deg.toFixed(1)})`}>
          <polygon points="0,-7.5 5.2,5 0,2.5 -5.2,5" fill="#e86b2c" stroke="#141210" strokeWidth="1.2" />
        </g>
      </svg>
    </div>
  );
}
