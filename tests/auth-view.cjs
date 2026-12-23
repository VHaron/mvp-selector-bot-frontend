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
const dir = "node_modules/.tmp/auth-view/assets/",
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
const responses = {
  login: {
    status: "site_selection_required",
    selection_id: "test",
    candidates: [
      { site: "globusgo", auth_status: "mfa_required" },
      { site: "globusmvp", auth_status: "success" },
    ],
  },
  select_site: { session_token: "local-session", status: "mfa_required" },
  mfa: { status: "success", site: "globusgo" },
};
const calls = [];
let finishSearch;
w.fetch = async (url, options) => {
  if(url==="/rates/eur-usd") return {ok:true,text:async()=>'<Cube time="2026-01-02"><Cube currency="USD" rate="1.123"/></Cube>'};
  if(url.endsWith("/save_terminal")){
    const {key,value}=JSON.parse(options.body);
    responses.get_settings={status:"success",terminal:{[key]:value}};
  }
  const key = url.split("/").pop();
  calls.push(key);
  if(key==="tournaments") {
    await new Promise(resolve => {finishSearch=resolve});
    responses.tournaments={status:"success",data:[]};
  }
  return {
    ok: true,
    json: async () => responses[key] || { status: "success" },
  };
};
(async () => {
  w.eval(bundle);
  await tick();
  await type(get("input[autocomplete=username]"), "demo");
  await type(get("input[type=password]"), "mock");
  await click("Войти");
  assert.equal(all(".site-list button").length, 2);
  get(".site-list button").click();
  await tick();
  await type(get(".otp"), "000000");
  await click("Подтвердить");
  assert.deepEqual(calls.slice(0, 3), ["login", "select_site", "mfa"]);
  assert(get(".studio"));
  get('button[title="Фильтры"]').click();
  await tick();
  await click("50");
  await click("Готово");
  await click("Завтра");
  assert(!calls.includes("tournaments"));
  await click("Найти");
  assert(get(".search-spinner"));
  assert(get(".schedule-range button[type=submit]").disabled);
  assert.equal(calls.filter(k=>k==="tournaments").length,1);
  finishSearch();
  await tick();
  assert(!get(".search-spinner"));
  console.log("MANUAL SEARCH PASS");
  await click("Лимиты · 0");
  await click("Получить курс ЕЦБ");
  assert(!calls.includes("save_terminal"));
  await click("Применить курс ЕЦБ за 2026-01-02 · 1.123 $");
  assert.equal(responses.get_settings.terminal["mvp.limits"].rate,"1.123");
  assert.equal(w.localStorage.getItem("mvp.limits"),null);
  get('button[title="Выход"]').click();
  await tick();
  responses.login={status:"success",session_token:"second",site:"globusgo"};
  await type(get("input[autocomplete=username]"), "demo");
  await type(get("input[type=password]"), "mock");
  await click("Войти");
  await click("Лимиты · 1");
  assert(all(".fieldgrid input").some(input=>input.value==="1.123"));
  console.log("AUTH MOCK PASS");
  w.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
