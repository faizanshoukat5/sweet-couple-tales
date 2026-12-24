import assert from 'node:assert/strict';

const { pickTopics, TOPIC_IDS, FOOD_GUIDE } = await import('./healthArticles');
const { HEALTH_TOPICS } = await import('./healthTopics');

assert.deepEqual(pickTopics('period', []), ['period-pain', 'menstruation', 'anemia']);
assert.deepEqual(pickTopics('luteal', []), ['pms', 'sleep', 'period-pain']);
assert.deepEqual(pickTopics(null, []), ['period-pain', 'menstruation', 'anemia'], 'before a period is logged');
assert.deepEqual(pickTopics('period', ['Headache', 'Cramps']), ['headache', 'period-pain', 'menstruation'], 'symptoms first, no doubles');
assert.deepEqual(pickTopics('fertile', ['Bloating', 'Mood changes', 'something else']), ['pms', 'menstruation', 'pcos']);

for (const id of TOPIC_IDS) {
  const topic = HEALTH_TOPICS.topics[id];
  assert.ok(topic && topic.title && topic.url.startsWith('https://medlineplus.gov/') && topic.blocks.length >= 2, id);
  assert.ok(topic.blocks.every(b => ['h', 'p', 'li'].includes(b.t) && b.text && !/<[a-z/]|&[a-z]+;/i.test(b.text)), `${id} has leftover code`);
}
assert.ok(FOOD_GUIDE.length >= 5);

console.log('healthArticles: ok');
