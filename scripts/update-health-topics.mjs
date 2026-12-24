/**
 * Saves the MedlinePlus health topic summaries the cycle page shows into src/lib/healthTopics.ts.
 * Run it again to refresh them: node scripts/update-health-topics.mjs
 *
 * Saved rather than fetched in the app: the MedlinePlus service does not allow calls from a web page, and this way
 * nothing about anyone is sent anywhere. These summaries are in the public domain (https://medlineplus.gov/about/using/usingcontent/).
 */
import { writeFileSync } from 'node:fs';

/** id -> [search words, the topic page wanted] */
const TOPICS = {
  'period-pain': ['period pain', 'periodpain'],
  menstruation: ['menstruation', 'menstruation'],
  pms: ['premenstrual syndrome', 'premenstrualsyndrome'],
  endometriosis: ['endometriosis', 'endometriosis'],
  pcos: ['polycystic ovary syndrome', 'polycysticovarysyndrome'],
  anemia: ['anemia', 'anemia'],
  headache: ['headache', 'headache'],
  'back-pain': ['back pain', 'backpain'],
  fatigue: ['fatigue', 'fatigue'],
  nausea: ['nausea and vomiting', 'nauseaandvomiting'],
  acne: ['acne', 'acne'],
  sleep: ['healthy sleep', 'healthysleep'],
};

const entities = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : entities[e] ?? m);

/** the summary's HTML as plain blocks: h = heading, p = paragraph, li = list item */
function blocks(html) {
  const out = [];
  let kind = 'h'; // text outside a paragraph or list is a heading ("What causes it?")
  let text = '';
  const flush = () => {
    const t = decode(text).replace(/\s+/g, ' ').trim();
    if (t) out.push({ t: kind, text: t });
    text = '';
  };
  for (const part of html.replace(/<\/?span[^>]*>/g, '').split(/(<[^>]+>)/)) {
    const tag = /^<\s*(\/?)\s*([a-z0-9]+)/i.exec(part);
    if (!tag) { text += part; continue; }
    const [, closing, name] = tag;
    if (name === 'p' || name === 'li') { flush(); kind = closing ? 'h' : name; }
    else if (name === 'ul' || name === 'ol' || /^h\d$/.test(name)) { flush(); kind = 'h'; }
    else if (name === 'br') text += ' ';
    // links and emphasis: keep their words only
  }
  flush();
  return out;
}

const topics = {};
for (const [id, [term, page]] of Object.entries(TOPICS)) {
  const url = `https://medlineplus.gov/${page}.html`;
  const res = await fetch(`https://wsearch.nlm.nih.gov/ws/query?db=healthTopics&retmax=10&term=${encodeURIComponent(term)}`);
  if (!res.ok) throw new Error(`${term}: MedlinePlus answered ${res.status}`);
  const xml = await res.text();
  const doc = xml.split('<document ').find((d) => d.includes(`url="${url}"`));
  if (!doc) throw new Error(`${term}: no topic at ${url}`);
  const field = (name) => new RegExp(`<content name="${name}">([\\s\\S]*?)</content>`).exec(doc)?.[1] ?? '';
  const title = decode(field('title')).replace(/<[^>]+>/g, '').trim();
  const body = blocks(decode(field('FullSummary')));
  if (!title || body.length < 2) throw new Error(`${term}: the summary came back empty`);
  topics[id] = { title, url, blocks: body };
  await new Promise((r) => setTimeout(r, 1000)); // well under their 85 requests a minute
}

const data = { updated: new Date().toLocaleDateString('en-CA'), topics };
writeFileSync(new URL('../src/lib/healthTopics.ts', import.meta.url), `// Saved from MedlinePlus by scripts/update-health-topics.mjs. Do not edit by hand.
export interface TopicBlock { t: string; text: string }
export const HEALTH_TOPICS: { updated: string; topics: Record<string, { title: string; url: string; blocks: TopicBlock[] }> } = ${JSON.stringify(data, null, 1)};
`);
console.log(`saved ${Object.keys(topics).length} topics`);
