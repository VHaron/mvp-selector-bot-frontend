const { JSDOM } = require("jsdom"),
  fs = require("fs"),
  assert = require("assert");
const dom = new JSDOM('<div id="root"></div>', {
    url: "https://example.com/",
    runScripts: "outside-only",
    pretendToBeVisual: true,
  }),
  w = dom.window;
w.matchMedia = () => ({ matches: true, addEventListener() {} });
w.ResizeObserver = w.IntersectionObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
w.Element.prototype.animate = () => ({
  finished: Promise.resolve(),
  cancel() {},
  addEventListener() {},
});
w.scrollTo = () => {};
let sent = 0;
w.fetch = () => {
  sent++;
  throw Error("fetch");
};
const dir = "dist/assets/",
  bundle = fs.readFileSync(
    dir + fs.readdirSync(dir).find((f) => f.endsWith(".js")),
    "utf8",
  );
const tick = () => new Promise((r) => setTimeout(r, 65)),
  get = (s) => w.document.querySelector(s),
  all = (s) => [...w.document.querySelectorAll(s)];
const click = async (s) => {
  const b = all("button")
    .reverse()
    .find((x) => x.textContent.trim() === s);
  assert(b, s);
  b.click();
  await tick();
};
const type = async (input, text) => {
  Object.getOwnPropertyDescriptor(
    w.HTMLInputElement.prototype,
    "value",
  ).set.call(input, text);
  input.dispatchEvent(new w.Event("input", { bubbles: true }));
  await tick();
};
(async () => {
  w.localStorage.setItem("density", "normal");
  w.eval(bundle);
  await tick();
  assert.equal(all("[data-row]").length, 16);
  assert.equal(all(".slip button").length, 5);
  for (const rank of ["1", "2", "3"]) {
    const badge = get('[data-row] [data-priority="'+rank+'"]');
    assert.equal(badge.getAttribute("aria-label"), "Приоритет " + rank);
    assert.equal(badge.title, "Приоритет " + rank);
  }
  assert.equal(all(".slip .priority-badge").length,5);
  console.log("PRIORITIES PASS");
  for (const target of ["[data-selected=false]", "[data-selected=true]", ".slip button"]) {
    get(target + " .tournament-name").click();
    await tick();
    assert.equal(all(".slip button").length,5);
  }
  console.log("TITLE PASS");
  const rooms = label => all('[aria-label="'+label+'"] button');
  const left = rooms("Румы расписания")[1];
  const right = rooms("Румы моей сетки")[1];
  left.click();
  await tick();
  const n = Number(left.querySelector("span").textContent);
  assert.equal(all("[data-row]").length, Math.min(16,n));
  assert.equal(all(".slip button").length,5);
  right.click();
  await tick();
  assert.equal(all(".slip button").length,Number(right.querySelector("span").textContent));
  assert.equal(left.getAttribute("aria-pressed"),"true");
  left.click();
  rooms("Румы моей сетки")[0].click();
  await tick();
  assert.equal(all("[data-row]").length,16);
  assert.equal(all(".slip button").length,5);
  console.log("ROOMS PASS");
  get("[data-selected=false]").click();
  await tick();
  assert.equal(all(".slip button").length, 6);
  await click("Сохранить");
  await type(get('input[placeholder*="ABI"]'), "Test");
  await click("Сохранить");
  assert.equal(
    JSON.parse(w.localStorage.getItem("terminal-v1")).saved_grids.Test.length,
    6,
  );
  await click("Закрыть");
  await click("Загрузить");
  assert(get(".saved").textContent.includes("Test"));
  get(".saved button").click();
  await tick();
  assert(get("dialog[role=alertdialog]"));
  await click("Отмена");
  await click("Закрыть список");
  await click("Завершить");
  assert.equal(all(".room-funds input").length, 13);
  await type(get(".room-funds input"), "42");
  assert(get(".figures").textContent.includes("$42.00"));
  await click("Отмена");
  console.log("DIALOG PASS");
  get(".note").click();
  await tick();
  await type(get('input[placeholder*="Заметка"]'), "note");
  get('input[placeholder*="Заметка"]')
    .closest("dialog")
    .querySelector("button")
    .click();
  await tick();
  assert(!get(".options"));
  const dates = all('.schedule-range input');
  assert.equal(dates.length,2);
  await click("Завтра");
  assert(dates[0].value && dates[1].value > dates[0].value);
  await click("Любая дата");
  assert(dates.every(input => !input.value));
  assert(get('.schedule-range button[type=submit]').textContent.includes("Найти"));
  console.log("DATES PASS");
  assert(!w.document.body.textContent.includes("Параметры"));
  assert.equal(all(".quick-actions button[title]").length,2);
  assert(!get('[aria-label="Компактные строки"]'));
  assert.equal(get(".studio").dataset.density, "compact");
  await type(get("input[type=search]"), "Evening");
  assert.equal(all("[data-row]").length,16);
  await click("Найти");
  assert.equal(all("[data-row]").length, 1);
  await click("Сбросить");
  assert.equal(all("[data-row]").length,1);
  await click("Найти");
  await click("Сетка");
  assert.equal(all("[data-row]").length, 6);
  await click("Дневник");
  assert(w.document.body.textContent.includes("Календарь активности"));
  assert.equal(sent, 0);
  w.confirm = () => true;
  await click("Расписание");
  const press = async (sel) => {
    assert(get(sel), sel);
    get(sel).click();
    await tick();
  };
  await press(".bars button");
  assert(get(".curve p").textContent.length > 0);
  get("[data-selected=false]").dispatchEvent(
    new w.MouseEvent("mouseover", { bubbles: true }),
  );
  await tick();
  assert(get(".forecast"));
  assert(get("header .limits-trigger"));
  await click("Лимиты · 0");
  await type(all(".panel input")[3], "6");
  await type(get('input[placeholder="Название профиля"]'), "six");
  await click("Сохранить профиль");
  await press("dialog .sheet-close");
  await press("[data-selected=false]");
  assert.equal(all(".slip button").length, 6);
  assert(get(".warn"));
  await click("Сравнить");
  const select = get('[aria-label="Вторая сетка"]');
  select.value = "Test";
  select.dispatchEvent(new w.Event("change", { bubbles: true }));
  await tick();
  assert(get(".panel .metrics"));
  assert(get(".swap"));
  await press(".swap button");
  assert.equal(all(".slip button").length, 6);
  await click("Live");
  await click("Начать сессию");
  await click("В игре");
  await click("Реэнтри · 0");
  const reload = () => {
    const second = new JSDOM('<div id="root"></div>', {
      url: "https://example.com/",
      runScripts: "outside-only",
      pretendToBeVisual: true,
    }).window;
    for (const k of [
      "matchMedia",
      "IntersectionObserver",
      "ResizeObserver",
      "scrollTo",
      "fetch",
    ])
      second[k] = w[k];
    second.Element.prototype.animate = w.Element.prototype.animate;
    for (const key of Object.keys(w.localStorage))
      second.localStorage.setItem(key, w.localStorage.getItem(key));
    second.eval(bundle);
    return second;
  };
  const second = reload();
  await tick();
  assert(second.document.body.textContent.includes("Реэнтри · 1"));
  second.close();
  console.log("RESTORE PASS");
  await click("Вылетел");
  await type(get(".play input"), "55");
  while (all("button").some((b) => b.textContent === "Пропустить"))
    await click("Пропустить");
  await click("Записать в дневник");
  await click("Подтвердить запись");
  assert(get(".ledger"));
  assert(get(".ledger .metrics tbody tr"));
  const db = JSON.parse(w.localStorage.getItem("terminal-v1"));
  assert.equal(db.history.length, 1);
  assert.equal(db.history[0].results[0].re, 1);
  assert.equal(db.history[0].results[0].cash, 55);
  assert.equal(db.grid.length, 0);
  assert.equal(sent, 0);
  const third = reload();
  await tick();
  assert(third.document.querySelector(".ledger .metrics tbody tr"));
  third.close();
  console.log("LIVE PASS");

  console.log("PASS");
  w.close();
})().catch((e) => {
  console.log(e.stack.slice(0, 350));
  process.exit(1);
});
