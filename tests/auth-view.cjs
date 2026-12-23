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
w.fetch = async (url) => {
  const key = url.split("/").pop();
  calls.push(key);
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
  console.log("AUTH MOCK PASS");
  w.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
