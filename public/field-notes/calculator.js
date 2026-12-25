// Local-only calculations. No forms, network calls, analytics or persistent state.
const fmt = n => n !== 0 && (Math.abs(n) < 0.01 || Math.abs(n) >= 1e7)
  ? n.toExponential(2) : String(Number(n.toFixed(2)));
const count = (n, noun) => `${fmt(n)} ${noun}${n === 1 ? '' : 's'}`;
const field = (label, initial, kind = 'nonnegative', max = 1e8) => ({label, initial, kind, max});
const whole = (label, initial, positive = false) => field(label, initial, positive ? 'positiveCount' : 'count');
const error = (message, index) => ({error: message, index});

export const calculators = {
  'ultrasound-capacity': {
    fields: [whole('Flagged cells', 20, true), field('Window (min)', 15, 'positive'), field('Scan time (s)', 40), field('Handling time (s)', 12)],
    label: 'Time budget per cell',
    solve([cells, minutes, scan, handling]) {
      const budget = 60 * minutes / cells;
      const delta = budget - scan - handling;
      return [fmt(budget) + ' s', `The ${fmt(scan + handling)} s cycle ${delta < 0 ? 'exceeds the budget by ' + fmt(-delta) + ' s' : 'leaves ' + fmt(delta) + ' s spare'}. This assumes one station at full utilization. Allow for downtime and retries.`];
    }
  },
  'ct-alignment': {
    fields: [field('Voxel spacing (µm)', 20, 'positive'), field('Repeat offset (voxels)', 3), field('Observed shift (µm)', 50)],
    label: 'Apparent displacement',
    solve([spacing, offset, shift]) {
      const distance = spacing * offset;
      return [fmt(distance) + ' µm', `A ${fmt(shift)} µm shift ${shift <= distance ? 'falls within the repeat offset and is ambiguous' : 'exceeds this repeat offset'}. Check repeated scans on the same axis before attributing a shift to physical change.`];
    }
  },
  'paired-imaging': {
    fields: [whole('Paired inspections', 400, true), whole('Ultrasound-only flags', 8), whole('Confirmed extra finds', 2)],
    label: 'Additional confirmed yield',
    solve([pairs, flags, hits]) {
      if (flags > pairs) return error('Flags cannot exceed paired inspections.', 1);
      if (hits > flags) return error('Confirmed finds cannot exceed ultrasound-only flags.', 2);
      const ratio = hits ? `${fmt((flags - hits) / hits)} false alarms per added finding.` : 'No added findings. The false-alarm ratio is undefined.';
      return [fmt(hits / pairs * 100) + '%', ratio + ' This assumes every remaining flag was independently cleared. Keep unresolved cases separate.'];
    }
  },
  'cycle-matching': {
    fields: [field('Time after boundary (s)', 10), field('Clock uncertainty (±s)', 15)],
    label: 'Possible cycle matches',
    solve([elapsed, drift]) {
      const ambiguous = drift > elapsed;
      return [count(ambiguous ? 2 : 1, 'candidate'), `Time relative to the boundary spans ${fmt(elapsed - drift)} to ${fmt(elapsed + drift)} s. ${ambiguous ? 'Keep both cycles pending another time reference.' : 'The interval starts in the later cycle.'} Assumes only one nearby boundary and assigns time zero to the later cycle.`];
    }
  },
  'heat-release': {
    fields: [whole('Confirmed failures', 100), whole('Event-free controls', 0), whole('False positives', 0)],
    label: 'Specificity denominator',
    solve([events, controls, fp]) {
      if (fp > controls) return error('False positives cannot exceed event-free controls.', 2);
      const specificity = controls ? `Specificity is ${fmt((controls - fp) / controls * 100)}% (${controls - fp} of ${controls} controls cleared).` : 'Specificity is undefined without controls.';
      return [count(controls, 'control'), `${specificity} The archive has ${count(events, 'confirmed failure')}. Compare observations over the same follow-up period.`];
    }
  },
  'optical-travel': {
    fields: [field('Sensor span (°)', 180, 'positive', 360), field('Joint sweep (°)', 150, 'positive', 360), field('Offset magnitude (°)', 7, 'nonnegative', 360), field('End allowance (°)', 3, 'nonnegative', 360)],
    label: 'Smaller remaining margin',
    solve([span, sweep, offset, allowance]) {
      const margin = (span - sweep) / 2 - offset - allowance;
      return [fmt(margin) + '°', `${margin > 0 ? 'Some travel remains at both ends.' : margin === 0 ? 'No spare travel remains on the tighter side.' : 'The tighter end exceeds the window.'} Assumes equal allowances at both stops. Check loaded deflection and reader continuity separately.`];
    }
  },
  'joint-deflection': {
    fields: [field('Stiffness (N·m/rad)', 200, 'positive'), field('Torque magnitude (N·m)', 2), field('Allowed twist (°)', 0.3)],
    label: 'Estimated spring twist',
    solve([k, torque, limit]) {
      const angle = torque / k * 180 / Math.PI;
      return [fmt(angle) + '°', `${fmt(Math.abs(limit - angle))}° ${angle > limit ? 'over the limit' : 'of spare travel'}. Assumes linear stiffness and static loading. Verify hysteresis and dynamic response separately.`];
    }
  }
};

export function evaluate(slug, values) {
  const calc = calculators[slug];
  for (const [i, {label, kind, max}] of calc.fields.entries()) {
    const n = values[i];
    const integer = kind === 'count' || kind === 'positiveCount';
    const positive = kind === 'positive' || kind === 'positiveCount';
    if (!Number.isFinite(n) || n > max || n < 0 || (positive && !n) || (integer && !Number.isInteger(n))) {
      return error(`${label} requires a ${positive ? 'positive' : 'nonnegative'} ${integer ? 'whole ' : ''}number up to ${max}.`, i);
    }
  }
  const result = calc.solve(values);
  if (result.error) return result;
  if (result.some(v => /Infinity|NaN/.test(v))) return error('Choose values closer to the original scale.', 0);
  return {metric: result[0], detail: result[1]};
}

function mount(host, slug) {
  const calc = calculators[slug];
  const element = (tag, text = '') => {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  };
  const title = element('h2', 'Try the numbers');
  title.className = 'eyebrow';
  const original = element('details');
  original.append(element('summary', 'Original worked example'), host.querySelector('p'));
  const controls = element('div');
  controls.className = 'calc-fields';
  const inputs = calc.fields.map(({label, initial, kind, max}) => {
    const row = element('label', label);
    const input = element('input');
    input.type = 'number';
    input.autocomplete = 'off';
    input.step = kind === 'count' || kind === 'positiveCount' ? '1' : 'any';
    input.inputMode = input.step === '1' ? 'numeric' : 'decimal';
    input.min = kind === 'positiveCount' ? '1' : '0';
    input.max = String(max);
    input.value = String(initial);
    input.required = true;
    row.append(input);
    controls.append(row);
    return input;
  });
  const status = element('div');
  status.className = 'calc-result';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-atomic', 'true');
  const reset = element('button', 'Reset values');
  reset.type = 'button';
  const local = element('small', 'Illustrative only. Inputs stay in this browser.');
  function refresh() {
    const data = evaluate(slug, inputs.map(input => input.valueAsNumber));
    inputs.forEach((input, i) => input.setAttribute('aria-invalid', String(data.index === i)));
    status.classList.toggle('invalid', !!data.error);
    if (data.error) status.replaceChildren(element('p', data.error));
    else status.replaceChildren(element('strong', data.metric), element('h3', calc.label), element('p', data.detail));
  }
  controls.addEventListener('input', refresh);
  reset.addEventListener('click', () => {
    inputs.forEach((input, i) => { input.value = String(calc.fields[i].initial); });
    refresh();
  });
  refresh();
  host.classList.add('calculator');
  host.replaceChildren(title, controls, reset, status, original, local);
}

if (typeof document !== 'undefined') {
  const host = document.querySelector('.example');
  const slug = location.pathname.split('/')[2];
  if (host && Object.hasOwn(calculators, slug)) mount(host, slug);
}
