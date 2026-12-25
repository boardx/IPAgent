// Regenerate the public guides and discovery files with node scripts/notes.mjs.
// Only editorial copy and public NASA references enter the page templates.
import {mkdir, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {guidePaths} from './guides.mjs';

const root = fileURLToPath(new URL('../public/', import.meta.url));
const host = 'https://ipagent.boardx.workers.dev';
const series = {battery: 'Battery inspection', torque: 'Torque sensing'};
const notes = [
  {
    id: 'ultrasound-capacity', topic: 'battery', art: 'cell',
    title: 'Can ultrasound keep up with flagged battery cells?',
    short: 'Ultrasonic reinspection capacity',
    summary: 'Size a second inspection station from the number of cells flagged at peak load, the full scan cycle and the cost of false rejects.',
    evidence: 'NASA describes ultrasonic resonance imaging with either direct contact or a water column. A related study used cells with lithium chips to simulate plating. Those samples let researchers look for known features under controlled conditions.',
    gap: 'NASA reports detection of features below 500 µm. That figure leaves two production questions open. How often does the method detect naturally occurring defects? How often would it flag a good cell?',
    steps: [
      ['Count arrivals by interval', 'Measure how many cells the first screen flags in each busy 15-minute window. Keep the peaks visible even if the daily average is low.'],
      ['Time the complete cycle', 'Include handling, coupling, scanning, retries and return to the line. Compare the median and 95th percentile with the available seconds per cell.'],
      ['Review a blinded sample', 'Include cells that passed the first screen. Compare the second decision with independent findings by defect class and count missed defects separately from false rejects.']
    ],
    metric: '45 s', metricLabel: 'Maximum average time per cell',
    example: 'A single station receiving 20 flagged cells in 15 minutes has 900 ÷ 20 = 45 seconds per cell at full utilization. A 40-second scan plus 12 seconds of handling already exceeds that budget.',
    sources: [['LAR-TOPS-395', 'Ultrasonic battery inspection'], ['20230002031', 'Study of simulated lithium plating']],
    next: 'paired-imaging'
  },
  {
    id: 'ct-alignment', topic: 'battery', art: 'battery',
    title: 'Is that change in a battery CT scan real?',
    short: 'Repeat CT scan alignment',
    summary: 'Estimate how far a feature can appear to move when a pouch cell is repositioned, then compare that error with the smallest change you need to detect.',
    evidence: 'NASA describes placing X-ray markers on thin pouch prototypes to assemble tiled radiographs across cycles. The listing reports about five minutes for image assembly. A related registration study used digital radiography on batteries and CT on titanium specimens.',
    gap: 'A stitched two-dimensional radiograph leaves uncertainty about alignment through the depth of a CT volume. The five-minute figure also excludes the time needed to acquire a full volume. Unmarked cells require a separate check.',
    steps: [
      ['Set the smallest relevant change', 'Define the minimum displacement in physical units and record voxel spacing along all three axes. A one-voxel change can mean different distances along each axis.'],
      ['Estimate repositioning error', 'Use repeat scans of an unchanged specimen after remounting. Measure alignment error at landmarks excluded from the fit, including some near the edges.'],
      ['Check the weakest region', 'Map the 95th percentile error by region and direction. Flag measurements close to that error for additional review before using them to compare cycles.']
    ],
    metric: '60 µm', metricLabel: 'Apparent displacement',
    example: 'With 20 µm spacing along one axis, a three-voxel offset equals 60 µm. If repeat scans of an unchanged cell show offsets that large, a 50 µm shift along that axis is ambiguous.',
    sources: [['LAR-TOPS-378', 'X-ray markers for pouch cells'], ['20230001996', 'Multimodal image registration']],
    next: 'cycle-matching'
  },
  {
    id: 'paired-imaging', topic: 'battery', art: 'cell',
    title: 'What would ultrasound add to battery CT?',
    short: 'CT and ultrasound coverage',
    summary: 'Count additional confirmed defects and extra false alarms on the same cells before adding a second imaging method.',
    evidence: 'NASA reports an ultrasonic response to simulated plating. A separate image registration study aligned ultrasound with battery radiographs and used CT on titanium specimens. The two studies suggest how to investigate complementary signals.',
    gap: 'A registration error of a few ultrasound pixels describes how well images line up. It says little about whether ultrasound catches a battery defect missed by CT. That comparison needs paired observations and independent labels.',
    steps: [
      ['Pair findings before scoring', 'Record the cell ID, region and defect class for each call. Define the spatial tolerance for a match before examining disagreements.'],
      ['Count disagreements in both directions', 'Keep CT-only, ultrasound-only, shared and double-negative results separate. Independently verify a sample from all four groups to check for misses.'],
      ['Estimate the extra workload', 'For the ultrasound-only group, separate confirmed findings, false alarms and unresolved cases. Record review minutes per additional confirmed finding.']
    ],
    metric: '0.5%', metricLabel: 'Additional confirmed yield',
    example: 'In 400 paired inspections, suppose ultrasound alone flags eight cells. If two have independently confirmed defects and six are cleared, the gain is 2 ÷ 400, with three extra false alarms per added finding.',
    sources: [['LAR-TOPS-395', 'Ultrasonic resonance imaging'], ['20230001996', 'Image registration across modalities']],
    next: 'ct-alignment'
  },
  {
    id: 'cycle-matching', topic: 'battery', art: 'battery',
    title: 'Which cycle record belongs to this cell image?',
    short: 'Battery logs and image matching',
    summary: 'Check cell identity, clock drift and missing records before linking a voltage excursion to a physical change in a battery image.',
    evidence: 'NASA describes voltage monitoring and balancing in a battery string. Its separate X-ray marker technology helps align pouch-cell images over time. Together these suggest a useful question for a data audit. Can each image be traced back to one electrical history?',
    gap: 'An electrical flag can narrow the search to a cell. It leaves the position of a physical defect unresolved. Neither listing establishes that a cycler export and an imaging archive share the same identifiers or clock.',
    steps: [
      ['Resolve the physical cell first', 'Build a history of cell serial numbers, fixture positions and channel assignment intervals. A channel number can refer to several cells during a test campaign.'],
      ['Bound the time error', 'Convert timestamps to a common time base. Use logged events to estimate clock offset and drift. Include the whole image acquisition interval in the match.'],
      ['Keep ambiguous matches visible', 'Label each image as uniquely matched, ambiguous or unmatched. Report the counts before comparing electrical histories, especially around cycle transitions and data gaps.']
    ],
    metric: '2 candidates', metricLabel: 'One ambiguous image',
    example: 'An image timestamp falls 10 seconds after a cycle boundary. With a possible clock offset of ±15 seconds, the true time could lie in either cycle. Preserve both candidates until another event resolves the timing.',
    sources: [['MSC-TOPS-40', 'Battery management and monitoring'], ['LAR-TOPS-378', 'Tracking changes in pouch-cell images']],
    next: 'heat-release'
  },
  {
    id: 'heat-release', topic: 'battery', art: 'cell',
    title: 'Can heat release validate a battery screening signal?',
    short: 'Heat release and screening evidence',
    summary: 'Decide whether an existing dataset can support a claim about early detection, the severity of failure or both.',
    evidence: 'NASA’s fractional calorimeter measures energy released during thermal runaway and collects expelled material separately. The Battery Failure Databank describes experimental outcomes and radiographic video. These records can help characterize the consequences of failure.',
    gap: 'An image taken during failure may already reveal the outcome. To assess an earlier screening signal, the archive needs time-stamped observations from before the event, a defined observation window and cells with known outcomes across the relevant population.',
    steps: [
      ['Define the outcome', 'Separate a continuous outcome such as released energy from a yes-or-no event observed over a specified period. Decide which question the model is meant to answer.'],
      ['Audit the timeline', 'Join records by cell ID. Exclude images and measurements obtained after the prediction cutoff from model inputs. Document missing follow-up separately.'],
      ['Check who is represented', 'Count cells with and without the event. Keep all observations of each cell together when evaluating performance, so repeated images cannot leak between training and evaluation sets.']
    ],
    metric: '0 controls', metricLabel: 'A missing denominator',
    example: 'An archive of 100 confirmed failures and no event-free observations can describe severity among those failures. Specificity remains undefined because its denominator is the number of event-free observations.',
    sources: [['MSC-TOPS-77', 'Fractional thermal runaway calorimeter'], ['20205010312', 'Battery Failure Databank']],
    next: 'ultrasound-capacity'
  },
  {
    id: 'optical-travel', topic: 'torque', art: 'sensor',
    title: 'Will a 180° torque sensor fit a 150° joint?',
    short: 'Optical torque sensor travel',
    summary: 'Budget travel at each mechanical stop before choosing a low-profile sensor that combines torque and angular position.',
    evidence: 'NASA describes two coplanar optical arcs with separate read heads. Relative motion between the arcs provides the torque signal. The published arrangement covers 180° of travel. NASA also describes adding a third arc and reader for 360° coverage.',
    gap: 'The stated span leaves the location of the usable window in an installed joint open. Mounting offset, end clearances and loaded deflection can consume the spare travel unevenly. Continuous tracking across a full turn needs separate evidence.',
    steps: [
      ['Put the limits in one frame', 'Express both mechanical stops and the optical reading window relative to the same assembly datum. Include the intended home position.'],
      ['Budget each end independently', 'Subtract alignment tolerance, expected deflection and any required guard band from the clearance at each stop. Check the smaller remaining margin.'],
      ['Ask for loaded traces', 'Look for simultaneous position and torque readings through both travel limits in both directions. For a full-turn application, check continuity across the transition between read heads.']
    ],
    metric: '5°', metricLabel: 'Smaller remaining margin',
    example: 'A centered 150° sweep in a 180° window leaves 15° at each end. A 7° mounting offset cuts one side to 8°. Reserving another 3° at that end leaves 5° for all other allowances.',
    sources: [['MSC-TOPS-81', 'Combined torque and position sensing']],
    next: 'joint-deflection'
  },
  {
    id: 'joint-deflection', topic: 'torque', art: 'robotics',
    title: 'Should you measure reaction torque or joint deflection?',
    short: 'Reaction torque and joint deflection',
    summary: 'Trace the load path from a fixed housing to a moving output, then decide which reading can support a torque specification.',
    evidence: 'NASA’s Robonaut 2 arm uses a planar torsion spring and two angle sensors. The patent places the spring between the gear output and joint output. With a calibrated spring response, the relative angle provides a way to estimate transmitted torque.',
    gap: 'A transducer on a fixed housing measures the reaction at its mounting point. During motion, inertia and other load paths can separate that reading from the torque transmitted at the joint. A motor control update rate alone cannot establish the torque measurement bandwidth.',
    steps: [
      ['Draw the measurement boundary', 'Mark the stationary support, gearbox, compliant element and output. Label which side of each bearing or alternate load path the reference measurement observes.'],
      ['Compare the static records', 'Use matched calibration records in both directions. Check zero drift, hysteresis and fitted stiffness across the intended load range.'],
      ['Inspect dynamic agreement', 'Compare synchronized output and reference traces under changing load. Report amplitude error and phase lag across the intended frequency range, alongside allowable joint compliance.']
    ],
    metric: '0.57°', metricLabel: 'Illustrative joint deflection',
    example: 'A linear spring with stiffness 200 N·m/rad twists 0.01 rad, about 0.57°, at 2 N·m. If the joint allows only 0.3° of added twist, this example exceeds the compliance budget.',
    sources: [['MSC-TOPS-101', 'Robonaut 2 arm assembly'], ['20120016330', 'Series elastic actuator patent']],
    next: 'optical-travel'
  }
];

const indexPath = '/field-notes/';
const path = n => indexPath + n.id + '/';
const preview = n => n ? `/research?lang=en&amp;topic=${n.topic}&amp;case=${n.id}` : '/research?lang=en';
const number = n => String(notes.indexOf(n) + 1).padStart(2, '0');
const esc = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const arrow = '<span aria-hidden="true">→</span>';
const source = ([id, label]) => {
  const url = id.includes('-TOPS-') ? 'https://technology.nasa.gov/patent/' + id : 'https://ntrs.nasa.gov/citations/' + id;
  return `<li><a href="${url}"><span class="ref">${id.includes('-TOPS-') ? id : 'NTRS ' + id}</span>${esc(label)} <span aria-hidden="true">↗</span></a></li>`;
};

function page(n, title, desc, content) {
  const url = host + (n ? path(n) : indexPath);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)} | IPAgent</title>
  <meta name="description" content="${esc(desc)}">
  <link rel="canonical" href="${url}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:type" content="${n ? 'article' : 'website'}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:url" content="${url}">
  <meta property="og:site_name" content="IPAgent">
  <link rel="icon" href="/mark.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/field-notes/notes.css">
  <script defer src="/field-notes/view.js"></script>
  <script type="module" src="/field-notes/calculator.js"></script>
</head>
<body>
<header>
  <nav class="wrap" aria-label="Main">
    <a class="logo" href="/?lang=en"><img src="/mark.svg" width="32" height="32" alt="">IPAgent</a>
    <a class="nav-link" href="/field-notes/"${n ? '' : ' aria-current="page"'}>Field notes</a>
    <a class="button" href="${preview(n)}">Preview research ${arrow}</a>
  </nav>
</header>
<main>
  ${content}
  <aside class="wrap offer" aria-label="Research preview">
    <div>
      <p class="eyebrow">Self-service research</p>
      <h2>Explore 10 NASA technology listings</h2>
      <p>Compare five battery and five torque projects with linked sources, evidence gaps, English and Chinese exports, and 90 days of on-site catalog tracking.</p>
      <p class="terms">Both reports with 90 days of monitoring cost $2,500. A single 30-day report costs $490. Automated delivery without human review.</p>
      <p><a href="/plans/?lang=en"><u>Compare all plans</u></a> or <a href="/workbook/?lang=en"><u>try the $49 worksheet free</u></a>.</p>
      <p><a href="/fit/${n?'?track='+(n.topic==='battery'?'cell':'joint'):''}"><u>Build a free review checklist</u></a> before you buy.</p>
    </div>
    <a class="button" href="${preview(n)}">Preview research ${arrow}</a>
  </aside>
</main>
<footer>
  <div class="wrap">
    <a href="/field-notes/">All field notes</a>
    <a href="/guides/">Engineering guides</a>
    <p>IPAgent is independent of NASA. Verify current licensing terms with NASA.</p>
  </div>
</footer>
</body>
</html>
`;
}

function hero(label, title, description, art) {
  return `<div class="hero">
    <div class="wrap lead">
      <div>
        <p class="eyebrow">${label}</p>
        <h1>${esc(title)}</h1>
        <p class="summary">${esc(description)}</p>
      </div>
      <img class="art" src="/art/${art}.svg" alt="">
    </div>
  </div>`;
}

function note(n) {
  const next = notes.find(a => a.id === n.next);
  return page(n, n.title, n.summary, `<article>
    ${hero(`${series[n.topic]} <span>/</span> Note ${number(n)}`, n.title, n.summary, n.art)}
    <div class="wrap article-grid">
      <div class="prose">
        <section>
          <h2>What NASA reports</h2>
          <p>${esc(n.evidence)}</p>
        </section>
        <section>
          <h2>What still needs verification</h2>
          <p>${esc(n.gap)}</p>
        </section>
        <section>
          <h2>How to evaluate it</h2>
          <ol>
            ${n.steps.map(([title, detail]) => `<li><h3>${esc(title)}</h3><p>${esc(detail)}</p></li>`).join('\n            ')}
          </ol>
        </section>
      </div>
      <div class="side">
        <aside class="example" aria-label="Hypothetical calculation">
          <h2 class="eyebrow">Worked example</h2>
          <strong>${esc(n.metric)}</strong>
          <h3>${esc(n.metricLabel)}</h3>
          <p>${esc(n.example)}</p>
          <small>All values in this example are illustrative.</small>
        </aside>
        <section class="sources">
          <h2>NASA sources</h2>
          <ul>
            ${n.sources.map(source).join('\n            ')}
          </ul>
        </section>
        <a class="next" href="${path(next)}"><span class="ref">Related note ${number(next)}</span>${esc(next.short)} ${arrow}</a>
      </div>
    </div>
  </article>`);
}

function index() {
  const description = 'Seven engineering questions about battery inspection and torque sensing, with NASA sources, worked examples and practical checks for each design decision.';
  const groups = Object.entries(series).map(([topic, heading]) => {
    const entries = notes.filter(n => n.topic === topic);
    return `<section class="group" id="${topic}">
      <h2>${heading} <small>${entries.length} notes</small></h2>
      <ul>
        ${entries.map(n => `<li><a href="${path(n)}"><span class="num">${number(n)}</span><div><h3>${esc(n.title)}</h3><p>${esc(n.summary)}</p></div>${arrow}</a></li>`).join('\n        ')}
      </ul>
    </section>`;
  });
  return page(null, 'Battery inspection and torque sensing field notes', description,
    hero('Engineering field notes', 'Battery inspection and torque sensing', description, 'sensor') +
    `\n  <div class="wrap groups">\n    ${groups.join('\n    ')}\n  </div>`);
}

await mkdir(join(root, 'field-notes'), {recursive: true});
for (const n of notes) {
  const dir = join(root, 'field-notes', n.id);
  await mkdir(dir, {recursive: true});
  await writeFile(join(dir, 'index.html'), note(n));
}
await writeFile(join(root, 'field-notes/index.html'), index());
const sitemapPaths = ['/', '/lab/', '/project/', '/protect/', '/experts/', '/evidence/',
  ...['battery','torque'].flatMap(id=>['/decisions/'+id+'/','/decisions/zh/'+id+'/']),
  ...['luggage','cup','solar'].flatMap(id=>['/cases/'+id+'/','/cases/zh/'+id+'/']), '/research', '/brief/', '/brief/zh/', '/fit/', indexPath, ...notes.map(path),
  '/plans/', '/workbook/', '/partners/', '/daily/', '/daily/zh/', ...guidePaths];
await writeFile(join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapPaths.map(p => `  <url><loc>${host}${p}</loc></url>`).join('\n')}
</urlset>
`);
await writeFile(join(root, 'robots.txt'), `User-agent: *
Allow: /
Disallow: /api/

Sitemap: ${host}/sitemap.xml
`);
