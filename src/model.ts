import { create } from "zustand";
import i18next from "i18next";
// Source photos never belong to a serializable draft.
export const comparison: {
  source?: HTMLCanvasElement;
  processed?: HTMLCanvasElement;
  value?: string;
} = {};
export const defaults = {
  lang: navigator.language.startsWith("en") ? "en" : "id",
  theme: 2,
  format: "PNG",
  size: 1024,
};
function init() {
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem("qraft-1") || "{}"),
    } as typeof defaults;
  } catch {
    return defaults;
  }
}
export const prefs = create<typeof defaults>(() => init());
i18next.init({ lng: prefs.getState().lang, resources: {}, fallbackLng: false });
prefs.subscribe((p) => {
  i18next.changeLanguage(p.lang);
  try {
    localStorage.setItem("qraft-1", JSON.stringify(p));
  } catch {}
});
export function t<T>(id: T, en: T) {
  return i18next.language === "en" ? en : id;
}
export const types = () => [
  "URL",
  t("Teks", "Text"),
  "WiFi",
  "WhatsApp",
  t("Kontak", "Contact"),
  "Email",
];
export const basic = {
  ink: "#10182E",
  end: "#633091",
  bg: "#FFFFFF",
  transparent: false,
  gradient: 0,
  angle: 45,
  module: 0,
  edge: 0,
  center: 0,
  logo: "",
  width: 16,
  padding: 6,
  frame: 0,
  caption: "",
  ec: "Auto",
};
export type Style = typeof basic;
export type Fields = Record<string, string>;
export type Draft = {
  kind: number;
  fields: Fields;
  style: Style;
  recovered?: boolean;
  id?: string;
};
export const fresh = (): Draft => ({ kind: 0, fields: {}, style: basic });
export type Item = {
  name: string;
  id: string;
  star: boolean;
  date: number;
  draft: Draft;
  version: 1;
};
type Session = { past: Draft[]; next: Draft[]; draft: Draft };
export const editor = create<Session>(() => ({
  past: [],
  next: [],
  draft: fresh(),
}));
let group = "";
export function edit(change: Partial<Draft>, key = "") {
  const { draft, past } = editor.getState();
  editor.setState({
    draft: { ...draft, ...change },
    past: key && group === key ? past : [...past.slice(-49), draft],
    next: [],
  });
  group = key;
}
export function endGroup() {
  group = "";
}
export function undo(redo = false) {
  const { draft, past, next } = editor.getState();
  group = "";
  if (redo && next.length)
    editor.setState({
      draft: next[0],
      past: [...past, draft],
      next: next.slice(1),
    });
  if (!redo && past.length)
    editor.setState({
      draft: past.at(-1)!,
      past: past.slice(0, -1),
      next: [draft, ...next],
    });
}
export const names = [
  "Cobalt",
  "Lavender",
  "Matcha",
  "Carbon",
  "Sunset",
  "Orchid",
  "Studio",
  "Nocturne",
];
export const papers = [
  "#DFE9FF",
  "#F0DEFF",
  "#D4F5CE",
  "#E6E9ED",
  "#FFE0C2",
  "#FFD9ED",
  "#CEEFF9",
  "#DCD8FF",
];
export function template(i: number) {
  return {
    ...basic,
    module: [1, 2, 0, 0, 1, 1, 0, 1][i],
    edge: [1, 1, 1, 0, 1, 2, 0, 1][i],
    center: [0, 2, 1, 0, 1, 2, 0, 1][i],
    gradient: [0, 2, 0, 0, 1, 1, 0, 1][i],
    end: [
      "#123992",
      "#432081",
      "#154F36",
      "#111827",
      "#AD3711",
      "#631050",
      "#134E6F",
      "#462387",
    ][i],
    frame: i === 5 ? 2 : 0,
    caption: t("Pindai saya", "Scan Me"),
    ink: [
      "#234BEB",
      "#633091",
      "#154F36",
      "#111827",
      "#91320C",
      "#9D2165",
      "#134E6F",
      "#282261",
    ][i],
  };
}
export function blocked(s: string) {
  return (
    /^(?:000201|otpauth(?:-migration)?:|upi:|bitcoin:|ethereum:|payto:|qris:|fido:|eyJ[\w-]+\.[\w-]+\.|(?:otp|token|pin|verification code|kode verifikasi)\s*[:= ])/i.test(
      s.trim(),
    ) ||
    /[?&#](?:access_token|id_token|token|otp|secret|code_verifier|auth_token)=/i.test(
      s,
    ) ||
    /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s)
  );
}
export function web(s: string) {
  try {
    return (
      /^https?:\/\/[^/\s]/i.test(s) && !/\s/.test(s) && !!new URL(s).hostname
    );
  } catch {
    return false;
  }
}
const mail = (s: string) => /^[^\s@,;?&#]+@[^\s@,;?&#]+\.[^\s@,;?&#]+$/.test(s);
const enc = encodeURIComponent;
export function payload({ kind, fields: f }: Draft): string {
  const wifi = (v = "") => v.replace(/[\\;,:"]/g, "\\$&");
  const card = (v: string) =>
    v.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
  switch (kind) {
    case 0:
      return web(f.url) ? f.url : "";
    case 1:
      return f.text?.trim() ? f.text : "";
    case 2: {
      const sec = f.security || "WPA";
      if (!f.ssid?.trim() || (sec !== "nopass" && !f.password)) return "";
      return (
        "WIFI:T:" +
        sec +
        ";S:" +
        wifi(f.ssid) +
        ";" +
        (sec === "nopass" ? "" : "P:" + wifi(f.password) + ";") +
        (f.hidden ? "H:true;" : "") +
        ";"
      );
    }
    case 3: {
      const number = (f.phone || "").replace(/[\s()-]/g, "").replace(/^0/, "");
      const country = (f.country ?? "+62").replace(/^\+/, "");
      const raw = (f.phone || "").replace(/[\s()-]/g, "");
      const dest = raw.startsWith("+")
        ? raw.startsWith("+" + country)
          ? raw.slice(1)
          : ""
        : raw.startsWith(country)
          ? raw
          : country + number;
      return /^[1-9]\d{0,2}$/.test(country) &&
        number &&
        /^[1-9]\d{6,14}$/.test(dest)
        ? "https://wa.me/" + dest + (f.message ? "?text=" + enc(f.message) : "")
        : "";
    }
    case 4: {
      if (
        !f.name?.trim() ||
        !(f.tel || f.email) ||
        (f.email && !mail(f.email)) ||
        (f.tel &&
          (!/^[0-9]{5,15}$/.test(f.tel.replace(/[^0-9]/g, "")) ||
            !/^\+?[\d ()-]{5,}$/.test(f.tel))) ||
        (f.website && !web(f.website))
      )
        return "";
      return [
        "BEGIN:VCARD",
        "VERSION:3.0",
        "N:;" + card(f.name) + ";;;",
        "FN:" + card(f.name),
        ...Object.entries({
          TEL: f.tel,
          EMAIL: f.email,
          ORG: f.org,
          TITLE: f.role,
          URL: f.website,
        })
          .filter(([, v]) => v)
          .map(([k, v]) => k + ":" + card(v)),
        "END:VCARD",
      ].join("\r\n");
    }
    default: {
      if (!mail(f.to || "") || /[\n\r]/.test(f.subject)) return "";
      const query = [
        f.subject && "subject=" + enc(f.subject),
        f.body && "body=" + enc(f.body),
      ]
        .filter(Boolean)
        .join("&");
      return "mailto:" + f.to + (query ? "?" + query : "");
    }
  }
}
export async function picture(file: File, logo = false) {
  if (
    !file ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > (logo ? 2 : 10) * 1048576
  )
    throw Error();
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (!(
    (b[0] === 137 && b[1] === 80) ||
    (b[0] === 255 && b[1] === 216) ||
    String.fromCharCode(...b.slice(8)) === "WEBP"
  ))
    throw Error();
  const img = await createImageBitmap(file);
  try {
    if (img.width * img.height > (logo ? 4000000 : 4096 ** 2)) throw Error();
    const c = document.createElement("canvas"),
      scale = logo ? Math.min(1, 800 / Math.max(img.width, img.height)) : 1;
    c.width = Math.max(1, img.width * scale);
    c.height = Math.max(1, img.height * scale);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    img.close();
  }
}

const tabs = new Map<number, Draft>();
export function switchKind(i: number) {
  const current = editor.getState().draft;
  tabs.set(current.kind, current);
  const saved = tabs.get(i);
  edit({
    kind: i,
    fields: saved?.fields ?? {},
    recovered: saved?.recovered ?? false,
    id: saved?.id,
    style: saved?.style ?? current.style,
  });
}
export function wifiFields(value: string) {
  const fields: Fields = {};
  const matches = value
    .slice(5)
    .matchAll(/(?:^|;)([STPH]):((?:\\.|[^;\\])*)/gi);
  for (const [, name, text] of matches) {
    const key = (
      { S: "ssid", P: "password", H: "hidden", T: "security" } as Fields
    )[name.toUpperCase()];
    fields[key] = text.replace(/\\(.)/g, "$1");
  }
  fields.hidden = fields.hidden === "true" ? "1" : "";
  fields.security = fields.security || "nopass";
  return fields.ssid && ["WPA", "WEP", "nopass"].includes(fields.security)
    ? fields
    : null;
}
