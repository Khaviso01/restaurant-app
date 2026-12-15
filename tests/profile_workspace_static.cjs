// Render the actual React Native Web profile without needing a browser binary.
const Module = require("node:module");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const path = require("node:path");
const req = Module.createRequire(path.join(__dirname, "../client/package.json"));
const ts = req("typescript");
const React = req("react");
const { renderToStaticMarkup } = req("react-dom/server");
const rnw = req("react-native-web");
let width = 1440;

// Simulate viewport widths while retaining real React Native Web layout markup.
const native = {
  ...rnw,
  useWindowDimensions: () => ({ width, height: 900, scale: 1, fontScale: 1 }),
};
const originalLoad = Module._load;
Module._load = function (name, ...args) {
  if (name === "react-native") return native;
  if (name === "lucide-react-native") return new Proxy({}, { get: () => () => null });
  return originalLoad.call(this, name, ...args);
};
for (const ext of [".ts", ".tsx"]) {
  require.extensions[ext] = (mod, file) => mod._compile(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        target: ts.ScriptTarget.ES2020,
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    }).outputText,
    file,
  );
}
const { Profile } = req("./src/screens/ProfileScreen.tsx");
const user = {
  id: "demo", name: "Demo", surname: "Customer",
  email: "demo@example.test", address: "Test street",
  phone: "0712345678", role: "customer",
};
const props = {
  user, token: "test", logout: () => {}, go: () => {},
  onUser: () => {}, selectSection: () => {},
};

for (const w of [320, 375, 768, 900, 1024, 1440]) {
  width = w;
  const hub = renderToStaticMarkup(React.createElement(Profile, { ...props, section: "personal" }));
  assert(hub.includes('aria-label="Personal information"'));
  assert(hub.includes('aria-label="Favourites"'));
  assert(hub.includes('aria-label="Sign out"'));
  assert(!hub.includes('aria-label="Edit profile"'));
  assert(!hub.includes("My profile"));
  assert(hub.includes('data-testid="account-workspace"'));
  assert.equal(hub.includes('data-testid="account-panel-personal"'), width >= 900);

  for (const section of ["personal", "delivery"]) {
    const html = renderToStaticMarkup(React.createElement(Profile, { ...props, section, editing: true }));
    assert(html.includes('data-testid="account-panel-' + section + '"'));
    assert.equal(html.includes('aria-label="Name"'), section === "personal");
    assert.equal(/<textarea[^>]*aria-label="Delivery address"/.test(html), section === "delivery");
    assert(!html.includes("Payment method"));
    if (section === "personal") {
      const email = html.match(/<input[^>]*aria-label="Email"[^>]*>/)?.[0];
      assert(email && /readonly=""|disabled=""/i.test(email), email);
    }
  }
  console.log(w + "px: account hub and both panels verified");
}
