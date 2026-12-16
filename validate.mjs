import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const html = read('www/index.html');
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(scriptMatch, 'Application script exists');
new vm.Script(scriptMatch[1], { filename: 'www/index.html inline script' });

const config = JSON.parse(read('capacitor.config.json'));
const manifest = JSON.parse(read('www/manifest.json'));
assert.equal(config.appId, 'com.pradeep.stayincontrol', 'Application ID remains stable for upgrades');
assert.equal(config.webDir, 'www');
assert.equal(manifest.name, 'STAY IN CONTROL');
assert.equal(JSON.parse(read('package.json')).version, '4.0.0');
assert.equal(JSON.parse(read('package.json')).dependencies['@capacitor/android'], '^9.0.0');

const calendarPlugin = read('android-calendar/src/main/java/com/pradeep/stayincontrol/CalendarReaderPlugin.java');
assert.ok(calendarPlugin.includes('Manifest.permission.READ_CALENDAR'), 'Native calendar reader declares read-only calendar permission');
assert.ok(calendarPlugin.includes('CalendarContract.Instances.CONTENT_URI'), 'Native calendar reader queries calendar instances');
assert.ok(read('.github/workflows/build-apk.yml').includes('node-version: 24'), 'Android workflow uses the current Capacitor 9 Node runtime');
assert.ok(read('.github/workflows/build-apk.yml').includes('registerPlugin(CalendarReaderPlugin.class)'), 'Android workflow registers the native calendar reader');
assert.ok(manifest.shortcuts?.some(x => x.name === 'Quick capture'), 'PWA manifest exposes a quick capture shortcut');
const sound = path.join(root, 'android-notification/res/raw/sic_alert.wav');
assert.ok(fs.existsSync(sound), 'Notification sound resource exists');
const wav = fs.readFileSync(sound);
assert.equal(wav.toString('ascii', 0, 4), 'RIFF', 'Notification sound is a WAV file');
assert.equal(wav.toString('ascii', 8, 12), 'WAVE', 'Notification sound has a valid WAV header');

const required = [
  "const K='sic_v2'",
  "NOTIF_CHANNEL='sic_reminders_v3'",
  "sound:'sic_alert.wav'",
  'function checkNotifications()',
  'function scoreData()',
  'function dailyStats()',
  'function parseNaturalCapture(raw)',
  'function captureTask(addFocus=false)',
  'function deferTask(b,i,days)',
  'function rolloverTasks()',
  'function calendarOverlay()',
  'function loadDeviceCalendar()',
  'function installKeyboardShortcuts()',
  'function impF(inp)',
  'function sched()',
  'async function getSWRegistration()',
  'reg.showNotification(title',
  'async function showWebNotification(title',
  'notificationclick'
];
for (const fragment of required) assert.ok((html + read('www/sw.js')).includes(fragment), `Expected app capability: ${fragment}`);
assert.ok(!html.includes('new Notification('), 'Mobile/web notification fallback must not use the unsupported Notification constructor');
assert.ok(read('www/sw.js').includes("self.addEventListener('notificationclick'"), 'Service worker handles notification taps');
const swSource = read('www/sw.js');
new vm.Script(swSource, { filename: 'www/sw.js' });

// Run the real app script in a small DOM/native mock and exercise its core data logic.
const nodes = new Map();
const document = {
  hidden: false,
  documentElement: { removeAttribute() {}, setAttribute() {} },
  body: { appendChild(node) { nodes.set(node.id, node); } },
  createElement(tag) { return { tagName: tag, id: '', innerHTML: '', style: {}, appendChild() {} }; },
  getElementById(id) { if (id === 'sh' || id === 'al' || id === 'er') return null; if (!nodes.has(id)) nodes.set(id, { id, innerHTML: '', textContent: '', value: '' }); return nodes.get(id); },
  addEventListener() {}
};
const store = new Map();
const localStorage = { getItem(k) { return store.has(k) ? store.get(k) : null; }, setItem(k,v) { store.set(k,String(v)); }, removeItem(k) { store.delete(k); } };
const context = {
  document, localStorage, navigator: {}, window: {}, location: { protocol: 'file:' },
  setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {},
  scrollTo() {}, confirm: () => true, console, Date, Math, JSON, Object, Array, String, Number, Set, Map,
  Promise, RegExp, Error, Intl, URL, Blob, FileReader: class {},
};
vm.createContext(context);
const tests = `
  const migrated = normaliseState({
    boxes: [{id:'habit-box',n:'Habits',t:'track',items:[{id:'reading',n:'Reading',k:'c',days:{'2026-01-01':1}}],d:{}}],
    dailyPlan: {'2026-01-01':{focus:'Read',items:[{id:'a',n:'One'},{id:'b',n:'Two'},{id:'c',n:'Three'},{id:'d',n:'Four'}]}},
    savingsGoals:[{id:'s1',n:'Emergency fund',target:1000,current:1200},{id:'bad',target:0,current:0}],
    goals:[{id:'g1',n:'Learn',milestones:[{id:'m1',n:'Lesson',done:true}]}],
    events:[{id:'e1',n:'Appointment',d:'2026-01-02'}], incomes:[{id:'i1',a:50,c:'Pay',d:'2026-01-01'}]
  });
  if (migrated.version !== 4) throw new Error('State version migration failed');
  if (migrated.dailyPlan['2026-01-01'].items.length !== 4) throw new Error('Daily priority migration should preserve up to five priorities');
  if (migrated.focusLimit !== 4) throw new Error('Migration should preserve an existing four-item focus plan');
  if (normaliseState(seed()).focusLimit !== 3) throw new Error('New installs should default to three focus priorities');
  if (migrated.savingsGoals.length !== 1 || migrated.savingsGoals[0].current !== 1200) throw new Error('Savings data normalization failed');
  if (migrated.boxes[0].items[0].days['2026-01-01'] !== 1) throw new Error('Existing tracker history was not preserved');
  if (nid('same-key') !== nid('same-key') || nid('same-key') < 10000) throw new Error('Notification ID generation is not stable');
  S = normaliseState(seed());
  const trackerBox = S.boxes.find(b => b.t === 'track');
  const tracker = trackerBox.items[0];
  tracker.days[D()] = tracker.k === 'c' ? 1 : tracker.g;
  const taskListBox = S.boxes.find(b => b.t === 'list');
  taskListBox.items.push({id:'today-task',t:'Test task',due:D(),done:true,completedAt:D(),days:{}});
  S.dailyPlan[D()] = {focus:'Ship safely',items:[{id:'p1',n:'Priority',done:true}]};
  const stats = dailyStats();
  if (stats.doneHabits < 1 || stats.doneTasks !== 1 || stats.completedPlan !== 1) throw new Error('Daily command-centre metrics failed');
  if (stats.total !== stats.tracks.length + stats.tasksToday.length + stats.plan.items.length) throw new Error('Daily progress denominator failed');
  const score = scoreData();
  if (!Number.isFinite(score.score) || score.score < 0 || score.score > 100) throw new Error('Life score is out of range');
  const capture1 = parseNaturalCapture('Call plumber tomorrow at 10am');
  if (capture1.title !== 'Call plumber' || capture1.tm !== '10:00' || capture1.due !== D(1)) throw new Error('Natural-language tomorrow/time parsing failed');
  const capture2 = parseNaturalCapture('Review draft every Friday');
  if (capture2.title !== 'Review draft' || capture2.repeatRule !== 'weekly:5' || !capture2.due) throw new Error('Weekly recurrence parsing failed');
  const capture3 = parseNaturalCapture('Walk every weekday');
  if (capture3.repeatRule !== 'weekdays' || !capture3.due) throw new Error('Weekday recurrence parsing failed');
  const task = {id:'roll-test',t:'Old task',due:D(-2),done:false,rollovers:0};
  taskListBox.items.push(task);
  rolloverTasks();
  if (task.due !== D() || task.rollovers !== 1) throw new Error('Automatic task rollover failed');
  deferTask(taskListBox.id, task.id, 1);
  if (task.due !== D(1)) throw new Error('One-tap task deferral failed');
  S.focusLimit = 5;
  if (normaliseState({...S,focusLimit:5}).focusLimit !== 5) throw new Error('Configurable 3–5 focus limit failed');
  S = normaliseState(seed());
  const quickInput = document.getElementById('quickCaptureInput');
  quickInput.value = 'Call plumber tomorrow at 10am';
  captureTask(false);
  const captured = S.boxes.find(b => b.t === 'list').items.at(-1);
  if (captured.t !== 'Call plumber' || captured.tm !== '10:00' || captured.due !== D(1)) throw new Error('Quick capture did not create a parsed task');
  captured.repeatRule = 'weekly:5';
  const recurringBox = S.boxes.find(b => b.t === 'list');
  lt(recurringBox.id, captured.id);
  const afterFirstCompletion = recurringBox.items.length;
  lt(recurringBox.id, captured.id);
  lt(recurringBox.id, captured.id);
  if (recurringBox.items.length !== afterFirstCompletion) throw new Error('Recurring completion created a duplicate next occurrence');
  bx = null; tool = ''; sets = false; pg = 0; R();
  R();
  if (!document.getElementById('v').innerHTML.includes('What matters today')) throw new Error('Home command centre did not render');
`;
vm.runInContext(scriptMatch[1] + '\n' + tests, context, { filename: 'STAY IN CONTROL 4.0 runtime tests' });

const notificationCalls = { channels: [], scheduled: [], cancelled: [], exactSettingOpened: 0 };
const fakeNotifications = {
  async createChannel(channel) { notificationCalls.channels.push(channel); },
  async getPending() { return { notifications: [] }; },
  async cancel(args) { notificationCalls.cancelled.push(args); },
  async schedule(args) { notificationCalls.scheduled.push(...args.notifications); return { notifications: args.notifications.map(x => ({ id: x.id })) }; },
  async checkPermissions() { return { display: 'granted' }; },
  async requestPermissions() { return { display: 'granted' }; },
  async checkExactNotificationSetting() { return { exact_alarm: 'denied' }; },
  async changeExactNotificationSetting() { notificationCalls.exactSettingOpened++; return { exact_alarm: 'granted' }; }
};
context.Capacitor = { Plugins: { LocalNotifications: fakeNotifications } };
context.window.Capacitor = context.Capacitor;
vm.runInContext("S=normaliseState(seed());S.notif=0;S.daily='08:30';S.notifScheduleV25Migrated=true;S.boxes[0].items[0].rt='08:15';", context);
await vm.runInContext('enNotif()', context);
assert.equal(notificationCalls.channels.at(-1).sound, 'sic_alert.wav', 'Android channel uses the bundled sound asset');
assert.equal(notificationCalls.exactSettingOpened, 1, 'Android exact-alarm permission uses the Capacitor 6 exact_alarm field');
assert.ok(notificationCalls.scheduled.some(x => x.id === 1), 'Daily check-in is scheduled');
assert.ok(notificationCalls.scheduled.some(x => x.title === 'Reading'), 'Per-tracker reminder is scheduled');
assert.ok(notificationCalls.scheduled.some(x => x.id === 2), 'Test notification remains separate from reminder scheduling');
const displayed = [];
const registration = { async showNotification(title, options) { displayed.push({ title, options }); } };
context.document.baseURI = 'https://example.github.io/stay-in-control/';
context.navigator.serviceWorker = {
  async getRegistration() { return registration; },
  async register() { return registration; },
  ready: Promise.resolve(registration)
};
class MockNotification {}
MockNotification.permission = 'granted';
context.Notification = MockNotification;
context.window.Notification = MockNotification;
await vm.runInContext("showWebNotification('Service worker test',{body:'Visible'})", context);
assert.equal(displayed.length, 1, 'Web notification is displayed through ServiceWorkerRegistration.showNotification');
assert.equal(displayed[0].title, 'Service worker test');
console.log('STAY IN CONTROL 4.0.0 validation passed: JavaScript, configuration, notification WAV, migration, metrics, natural-language capture, recurring task parsing, task rollover/deferral, focus limits, home rendering, native notification scheduling, service-worker display and notification click handling.');
