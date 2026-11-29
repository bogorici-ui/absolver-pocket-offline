import { FEINT_DATA_SOURCE, formatFeint, type Move } from '@/lib/deck';

/** Workbook measurements are normalized to the app's 30 FPS display convention. */
export function FrameTimings({ move }: { move: Move }) {
  const measurements = move.frameData?.measurements;
  const feint = move.feintTiming;
  if (!measurements && (!feint || feint.status === 'unlisted')) return null;

  const vanilla = move.frameData?.officialStartup !== undefined;
  const fields = [
    ...(vanilla ? [['startup', 'Measured startup']] as const : []),
    ['impact', 'Point-blank impact'],
    ['feintPoint', 'Feint point'],
    ['feintToImpact', vanilla ? 'Startup after feint' : 'Feint → impact'],
    ['impactToGoldlink', 'Impact → goldlink'],
    ['goldlinkWindow', 'Goldlink window'],
    ['healthRemovedAt', 'Health removed at'],
  ] as const;
  const timings = fields.flatMap(([key, label]) => {
    if (feint && (key === 'feintPoint' || key === 'feintToImpact')) return [];
    const value = measurements?.[key];
    return typeof value === 'number' && Number.isFinite(value)
      ? [{ key, label, value: value / 2 }]
      : [];
  });
  if (!timings.length && (!feint || feint.status === 'unlisted')) return null;

  return <section className="frame-timings" aria-label="Frame timings at 30 frames per second">
    <h3>Frame timings · 30 FPS</h3>
    {feint && <><dl>
      <div><dt>Feint point</dt><dd>{formatFeint(move)}</dd></div>
      {feint.toImpact !== undefined && <div><dt>Feint → impact</dt><dd>{feint.toImpact}F</dd></div>}
    </dl><p className="feint-source">{feint.sheet ? <>Feint source: <a href={FEINT_DATA_SOURCE} target="_blank" rel="noreferrer">Absolver moves frame data</a> · {feint.sheet}, row {feint.row}. Values already use 30 FPS.</> : 'Feint timing is not listed in the requested workbook.'}</p></>}
    {timings.length > 0 && <dl>{timings.map(({ key, label, value }) => <div key={key}>
      <dt>{label}</dt>
      <dd>{value}F{key === 'impactToGoldlink' && <span> ±0.5F</span>}</dd>
    </div>)}</dl>}
  </section>;
}
