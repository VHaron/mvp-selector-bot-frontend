const { strict: assert } = require("node:assert");
const ts = require("typescript");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
function load(file) {
  const source = fs
    .readFileSync(file + ".ts", "utf8")
    .replace("import.meta.env.VITE_TERMINAL_API", "undefined");
  const js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const exports = {};
  vm.runInNewContext(js, {
    exports,
    require: (id) => load(path.resolve(path.dirname(file), id)),
  });
  return exports;
}
const { measure, replacements } = load(path.resolve("src/planning"));
const a = {
  id: "a",
  name: "Deep",
  time_start: "18:00",
  day_week: "пн",
  room: "iPoker",
  buyin: "10",
  duration: "1",
  ev_mtt: "1.25",
  afs: "300",
};
const b = { ...a, id: "b", name: "Turbo", time_start: "19:00", room: "WPN" };
const c = { ...b, id: "c", time_start: "18:59" };
const limits = { rate: "1.2", tables: "1", reserve: "10", cost: "24.20" };
const ok = measure([a, b], limits);
assert.equal(ok.peak, 1);
assert.equal(ok.cost, 22);
assert.equal(ok.abi, 11);
assert.equal(ok.errors.length, 0);
assert.equal(measure([a, c], limits).peak, 2);
assert.equal(measure([a, c], limits).errors.length, 1);
assert.equal(measure([a, b], { ...limits, cost: "24.19" }).errors.length, 1);
for (const [key, value] of Object.entries({
  abi: "10",
  count: "1",
  turbo: "49",
  afs: "250",
  ev: "2",
}))
  assert.ok(measure([a, b], { ...limits, [key]: value }).errors.length, key);
assert.equal(measure([{ ...a, duration: "" }], limits).errors.length, 1);
assert.equal(measure([], limits).peak, 0);
assert.equal(replacements([a, c], [b], limits)[0].stats.peak, 1);
const weekdays = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];
const today = new Date(Date.now() + 10800000).getUTCDay();
const midnight = measure(
  [
    { ...a, day_week: weekdays[today], time_start: "23:30" },
    { ...b, day_week: weekdays[(today + 1) % 7], time_start: "00:15" },
  ],
  {},
);
assert.equal(midnight.peak, 2);
console.log("PASS · planning");
const { roomKey } = load(path.resolve("src/utils"));
const rooms = [...Array(57).fill("Winamax.fr"), ...Array(3).fill("winamax.fr"), "iPoker"];
assert.equal(new Set(rooms.map(roomKey)).size, 2);
assert.equal(rooms.filter(r => roomKey(r) === roomKey(" Winamax.fr ")).length, 60);
assert.notEqual(roomKey("PokerStars.es"), roomKey("PokerStars.com"));

const { durationMs } = load(path.resolve("src/utils"));
for (const value of ["03:30", "3:30:00", "3,500", "3 ч 30 мин", "210 мин", 3.5])
  assert.equal(durationMs(value), 12600000);
assert.equal(durationMs("3:99"), 0);
assert.equal(measure([{...a,duration:"03:30"}],{}).last - measure([a],{}).first,12600000);
