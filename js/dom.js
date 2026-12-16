// All page content is built here. Text always goes in as text nodes, never as HTML,
// so names, e-mails and notes typed by users cannot run as code.

export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if ((key === "value" && tag !== "option") || value === undefined || value === null || value === false) continue;
    if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else if (key === "class") el.className = value;
    else el.setAttribute(key, value === true ? "" : value);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  // Set after the children, so that a <select> can take it.
  if (props?.value !== undefined && props.value !== null) el.value = props.value;
  return el;
}

export const card = (title, ...children) => h("section", { class: "card" }, title ? h("h2", {}, title) : null, ...children);

export function field(label, props = {}) {
  const tag = props.tag ?? "input";
  const { tag: _, options, ...rest } = props;
  return h("label", {}, label, h(tag, rest, (options ?? []).map(([value, text]) => h("option", { value }, text))));
}

export function table(headers, rows, empty = "Kayıt yok.") {
  if (!rows.length) return h("p", { class: "muted" }, empty);
  return h("div", { class: "scroll" },
    h("table", {},
      h("thead", {}, h("tr", {}, headers.map((t) => h("th", {}, t)))),
      h("tbody", {}, rows.map((cells) => h("tr", {}, cells.map((c) => h("td", { class: "wrap" }, c ?? "—")))))));
}

export const badge = (text, tone = "") => h("span", { class: `badge ${tone}` }, text);
export const date = (v) => v ? new Date(v).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" }) : "—";

export function say(message, tone = "notice") {
  const line = h("p", { class: tone, role: "status" }, message);
  (document.querySelector("main") ?? document.querySelector("#app")).prepend(line);
  setTimeout(() => line.remove(), 8000);
}

export function values(form) {
  return Object.fromEntries(new FormData(form));
}

/** A form that runs `submit` once at a time and shows what went wrong. */
export function form(children, button, submit, tone = "primary") {
  const error = h("p", { class: "error", role: "alert" });
  const go = h("button", { type: "submit", class: tone }, button);
  const el = h("form", {
    onsubmit: async (e) => {
      e.preventDefault();
      go.disabled = true;
      error.textContent = "";
      try {
        await submit(values(el), el);
      } catch (err) {
        error.textContent = err.message;
      } finally {
        go.disabled = false;
      }
    },
  }, children, go, error);
  return el;
}

/**
 * Asks before something that changes data. `changes` says what will happen.
 * Resolves with the form values, or null when cancelled.
 */
export function confirmDialog({ title, changes, fields = [], action = "Onayla", danger = false }) {
  return new Promise((resolve) => {
    let answer = null;
    const dialog = h("dialog", { onclose: () => (dialog.remove(), resolve(answer)) });
    const body = h("form", {
      onsubmit: (e) => {
        e.preventDefault();
        answer = values(body);
        dialog.close();
      },
    },
      h("h2", {}, title),
      changes ? h("p", {}, changes) : null,
      fields,
      h("div", { class: "row" },
        h("button", { type: "submit", class: danger ? "danger" : "primary" }, action),
        h("button", { type: "button", onclick: () => dialog.close() }, "Vazgeç")));
    dialog.append(body);
    document.body.append(dialog);
    dialog.showModal();
  });
}

export const reasonField = () => field("Gerekçe (işlem kaydına yazılır)", { name: "reason", required: true, maxlength: 500, autocomplete: "off" });

export function download(name, data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  h("a", { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
