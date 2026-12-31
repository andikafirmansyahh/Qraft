import { Feedback, Boundary, Privacy } from "./feedback";
import { SavedDownload } from "./Create";
import { useEffect, useState, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { createStore, set, values, clear, del } from "idb-keyval";
import { MotionConfig, motion } from "motion/react";
import {
  Plus,
  ScanLine,
  ScanSearch,
  LayoutGrid,
  Folder,
  Globe,
  Settings2,
  Star,
  Search,
  Trash2,
  Copy,
  RotateCcw,
} from "lucide-react";
import {
  t,
  prefs,
  defaults,
  types,
  editor,
  edit,
  fresh,
  template,
  names,
  papers,
  payload,
  type Item,
  type Style,
} from "./model";
import { Modal, Group, Note, routes, go, replaceDraft } from "./ui";
import { Create, sizes } from "./Create";
import { render, src } from "./qr";
import "./style.css";
import "./extra.css";
const Scan = lazy(() => import("./Scan"));
const store = createStore("qraft", "library");
function Thumbnail({
  style,
  data = "https://example.org/",
  paper = "#EEF2FE",
}: {
  style: Style;
  data?: string;
  paper?: string;
}) {
  try {
    return (
      <div className="paper" style={{ background: paper }}>
        <img
          className="print"
          alt="QR"
          style={{ background: style.bg }}
          src={src(render(data, style, 512))}
        />
      </div>
    );
  } catch {
    return <Note>QR</Note>;
  }
}
function Templates() {
  const [filter, select] = useState(0),
    [i, choose] = useState(-1);
  const cats = t(
    ["Semua", "Personal", "Bisnis", "Media sosial", "Acara"],
    ["All", "Personal", "Business", "Social media", "Events"],
  );
  const d = editor().draft;
  return (
    <>
      <div className="heading">
        <div>
          <h1>Template</h1>
          <p>
            {t(
              "Pilih gaya untuk QR kamu. Isi draf tetap sama.",
              "Choose a style without changing the data.",
            )}
          </p>
        </div>
      </div>
      <Group labels={cats} value={filter} set={select} cls="filters" />
      <div className="gallery">
        {names.map((name, j) => {
          const cat = 1 + Math.floor(j / 2);
          return !filter || filter === cat ? (
            <div className="box tile" key={j}>
              <Thumbnail style={template(j)} paper={papers[j]} />
              <div className="row between cardfoot">
                <div>
                  <strong>{name}</strong>
                  <small>{cats[cat]}</small>
                </div>
                <button className="soft" onClick={() => choose(j)}>
                  {t("Terapkan", "Apply")}
                </button>
              </div>
            </div>
          ) : null;
        })}
      </div>
      {i >= 0 && (
        <Modal title={names[i]} close={() => choose(-1)}>
          <Thumbnail style={template(i)} paper={papers[i]} />
          <p>
            {t(
              "Isi dan logo draf tetap sama.",
              "Keep your current data and logo.",
            )}
          </p>
          <button
            className="primary"
            onClick={() => {
              edit({
                style: {
                  ...template(i),
                  logo: d.style.logo,
                  width: d.style.width,
                  padding: d.style.padding,
                },
              });
              go("create");
            }}
          >
            {t("Terapkan gaya", "Apply style")}
          </button>
          <button
            onClick={async () => {
              if (await replaceDraft()) {
                edit({
                  ...fresh(),
                  id: undefined,
                  recovered: false,
                  style: template(i),
                });
                go("create");
              }
            }}
          >
            {t("Mulai draf baru", "Start new draft")}
          </button>
        </Modal>
      )}
    </>
  );
}
const path = () => location.pathname.slice(1).split("/")[0] || "create";
function App() {
  const [page, route] = useState(path),
    [items, update] = useState<Item[]>([]),
    [error, fail] = useState(false),
    [toast, msg] = useState(""),
    [modal, open] = useState(""),
    [name, rename] = useState(""),
    [item, pick] = useState<Item>(),
    [filter, filterBy] = useState(0),
    [kind, byType] = useState(-1),
    [query, search] = useState(""),
    [reverse, sort] = useState(false);
  const { lang, theme, size, format } = prefs(),
    d = editor((x) => x.draft);
  const [dark, setDark] = useState(
    matchMedia("(prefers-color-scheme:dark)").matches,
  );
  const night = theme === 1 || (theme === 2 && dark);
  const menu = t(
    ["Buat", "Pindai", "Pulihkan", "Template", "Koleksi"],
    ["Create", "Scan", "Recover", "Templates", "Library"],
  );
  const settings = t("Pengaturan", "Settings"),
    close = () => open("");
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme:dark)"),
      sync = () => setDark(media.matches);
    media.addEventListener("change", sync);
    const pop = () => {
      route(path());
      close();
    };
    addEventListener("popstate", pop);
    if (location.pathname === "/") {
      history.replaceState(null, "", "/create");
      route("create");
    }
    values<Item>(store)
      .then(update)
      .catch(() => fail(true));
    return () => {
      media.removeEventListener("change", sync);
      removeEventListener("popstate", pop);
    };
  }, []);
  useEffect(() => {
    document.body.dataset.theme = night ? "dark" : "light";
    document.documentElement.lang = lang;
    document.title =
      (menu[routes.indexOf(page)] ||
        (page === "privacy"
          ? t("Privasi", "Privacy")
          : page === "settings"
            ? settings
            : "404")) + " · Qraft";
  }, [night, lang, page]);
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => msg(""), 3000);
      return () => clearTimeout(id);
    }
  }, [toast]);
  async function write(v?: Item, remove?: string) {
    try {
      if (v) {
        await set(v.id, v, store);
        update((old) => [...old.filter((a) => a.id !== v.id), v]);
      } else if (remove) {
        await del(remove, store);
        update((old) => old.filter((a) => a.id !== remove));
        if (d.id === remove)
          editor.setState({ draft: { ...d, id: undefined } });
      } else {
        await clear(store);
        update([]);
        editor.setState({ draft: { ...d, id: undefined } });
      }
      fail(false);
      close();
      msg(
        v
          ? t("Tersimpan di browser ini", "Saved in this browser")
          : t("Dihapus", "Deleted"),
      );
      return true;
    } catch {
      fail(true);
      return false;
    }
  }
  const all = t("Semua", "All"),
    listed = items
      .filter(
        (v) =>
          (!filter ||
            [true, !v.draft.recovered, v.draft.recovered, v.star][filter]) &&
          (kind < 0 || kind === v.draft.kind) &&
          v.name.toLowerCase().includes(query.toLowerCase()),
      )
      .sort((a, b) => (reverse ? 1 : -1) * (b.date - a.date));
  const warning = (
    <Note cls="bad">
      {t(
        "Penyimpanan tidak tersedia atau penuh. Draf tetap di memori. Unduh QR sebelum keluar.",
        "Storage unavailable or full. Your draft remains in memory. Download before leaving.",
      )}
    </Note>
  );
  function resetFilters() {
    filterBy(0);
    byType(-1);
    sort(false);
    search("");
  }
  const clearLabel = t("Hapus semua koleksi", "Clear entire library"),
    resetLabel = t("Reset preferensi", "Reset preferences");
  return (
    <MotionConfig reducedMotion="user">
      <header>
        <div className="wrap">
          <button className="plain brand" onClick={() => go("create")}>
            <img
              className="logo"
              src={night ? "/qraft-reverse.svg" : "/qraft-primary.svg"}
              alt="Qraft"
            />
          </button>
          <nav>
            {menu.map((v, i) => {
              const Icon = [Plus, ScanLine, ScanSearch, LayoutGrid, Folder][i];
              return (
                <button
                  key={i}
                  className={routes[i] === page ? "active" : "plain"}
                  onClick={() => go(routes[i])}
                >
                  <Icon />
                  {v}
                </button>
              );
            })}
          </nav>
          <div className="row tools">
            <button
              className="plain language"
              onClick={() =>
                prefs.setState({ lang: lang === "en" ? "id" : "en" })
              }
            >
              <Globe />
              {lang.toUpperCase()}
            </button>
            <button
              className="ico"
              aria-label={settings}
              onClick={() => go("settings")}
            >
              <Settings2 />
            </button>
          </div>
        </div>
      </header>
      <motion.main
        key={page}
        className="wrap"
        initial={{ opacity: 0.7, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.15 }}
      >
        {page === "create" && (
          <Create
            save={() => {
              const prev = items.find((a) => a.id === d.id);
              rename(prev?.name || "");
              pick(prev);
              open("save");
            }}
          />
        )}
        {(page === "scan" || page === "recover") && (
          <Suspense fallback={<progress />}>
            <Scan recover={page === "recover"} />
          </Suspense>
        )}
        {page === "templates" && <Templates />}
        {page === "library" && (
          <>
            <div className="heading">
              <div>
                <h1>{menu[4]}</h1>
                <p>
                  {t("Tersimpan di browser ini.", "Saved in this browser.")}
                </p>
              </div>
              <button className="primary" onClick={() => go("create")}>
                <Plus />
                {t("Buat QR", "Create QR")}
              </button>
            </div>
            {error && warning}
            <div hidden={!items.length} className="row libbar">
              <Group
                cls="filters"
                labels={[
                  all,
                  t("Dibuat", "Created"),
                  t("Dipulihkan", "Recovered"),
                  t("Favorit", "Favorites"),
                ]}
                value={filter}
                set={filterBy}
              />
              <div className="row libtools">
                <span className="input">
                  <Search />
                  <input
                    placeholder={t("Cari nama", "Search by name")}
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </span>
                <select
                  aria-label={t("Jenis", "Type")}
                  value={kind}
                  onChange={(e) => byType(+e.target.value)}
                >
                  <option value={-1}>{all}</option>
                  {types().map((v, i) => (
                    <option key={i} value={i}>
                      {v}
                    </option>
                  ))}
                </select>
                <button onClick={() => sort(!reverse)}>
                  {reverse ? t("Terlama", "Oldest") : t("Terbaru", "Newest")}
                </button>
              </div>
            </div>
            {!!items.length &&
              (query || kind >= 0 || filter !== 0 || reverse) && (
                <button className="text" onClick={resetFilters}>
                  {t("Hapus filter", "Clear filters")}
                </button>
              )}
            {!listed.length ? (
              <div className="message box empty">
                <div className="bigIcon">
                  <Folder />
                </div>
                <h2 className="sectionTitle">
                  {items.length
                    ? t("Tidak ada hasil", "No results")
                    : t("Koleksi masih kosong", "Your library is empty")}
                </h2>
                {items.length ? (
                  <p>
                    {t(
                      "Coba kata kunci lain atau hapus filter.",
                      "Try another search or clear filters.",
                    )}{" "}
                    {query}
                  </p>
                ) : (
                  <>
                    <p>
                      {t(
                        "Simpan kode ke koleksi saat kamu siap.",
                        "Save a code to your library when ready.",
                      )}
                    </p>
                    <button className="primary" onClick={() => go("create")}>
                      <Plus />
                      {t("Mulai membuat", "Start creating")}
                    </button>
                  </>
                )}
              </div>
            ) : (
              <div className="gallery">
                {listed.map((v) => (
                  <div className="box tile" key={v.id}>
                    <button
                      className="tilepic"
                      aria-label={v.name}
                      onClick={() => {
                        pick(v);
                        open("item");
                      }}
                    >
                      <Thumbnail
                        style={v.draft.style}
                        data={payload(v.draft)}
                      />
                    </button>
                    <div className="row between cardfoot">
                      <button
                        className="plain name"
                        onClick={() => {
                          pick(v);
                          open("item");
                        }}
                      >
                        <strong>{v.name}</strong>
                        <small>
                          {types()[v.draft.kind]} ·{" "}
                          {new Date(v.date).toLocaleDateString(lang)}
                        </small>
                      </button>
                      <button
                        className="ico"
                        aria-label={t("Favorit", "Favorite") + " · " + v.name}
                        aria-pressed={v.star}
                        onClick={() => write({ ...v, star: !v.star })}
                      >
                        <Star fill={v.star ? "#ffc64a" : "none"} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
        {page === "privacy" ? (
          <Privacy />
        ) : !routes.includes(page) ? (
          <div className="message">
            <h1>404</h1>
            <p>{t("Halaman tidak ditemukan", "Page not found")}</p>
            <button className="primary" onClick={() => go("create")}>
              {menu[0]}
            </button>
          </div>
        ) : null}
        {page === "settings" && (
          <>
            <div className="heading">
              <h1>{settings}</h1>
            </div>
            <div className="grid">
              <div className="pile">
                <div className="box pile">
                  <h2 className="sectionTitle">
                    {t("Tampilan", "Appearance")}
                  </h2>
                  <b>{t("Bahasa", "Language")}</b>
                  <Group
                    labels={["Indonesia", "English"]}
                    value={+(lang === "en")}
                    set={(i) => prefs.setState({ lang: i ? "en" : "id" })}
                  />
                  <b>{t("Tema", "Theme")}</b>
                  <Group
                    labels={t(
                      ["Terang", "Gelap", "Sistem"],
                      ["Light", "Dark", "System"],
                    )}
                    value={theme}
                    set={(theme) => prefs.setState({ theme })}
                  />
                  <Note>
                    {t(
                      "Tema sistem mengikuti perangkat.",
                      "System theme follows your device.",
                    )}
                  </Note>
                </div>
                <div className="box pile">
                  <h2 className="sectionTitle">
                    {t("Unduhan bawaan", "Download defaults")}
                  </h2>
                  <Group
                    labels={["PNG", "SVG"]}
                    value={+(format === "SVG")}
                    set={(i) => prefs.setState({ format: i ? "SVG" : "PNG" })}
                  />
                  <label>
                    {t("Ukuran PNG", "PNG size")}
                    <select
                      aria-label="px"
                      value={size}
                      onChange={(e) =>
                        prefs.setState({ size: +e.target.value })
                      }
                    >
                      {sizes.map((n) => (
                        <option value={n} key={n}>
                          {n} px
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
              <div className="pile">
                <div className="box pile">
                  <h2 className="sectionTitle">
                    {t("Data lokal", "Local data")}
                  </h2>
                  <Note>
                    {t(
                      "QR tersimpan hanya di browser ini. Menghapus data situs juga menghapus koleksi.",
                      "QR codes stay in this browser. Clearing site data removes your library.",
                    )}
                  </Note>
                  <div className="row between">
                    {t("Item tersimpan", "Saved items")}
                    <b>{items.length}</b>
                  </div>
                  <button onClick={() => go("library")}>
                    {t("Lihat koleksi", "View library")}
                  </button>
                  <button className="danger" onClick={() => open("clear")}>
                    <Trash2 />
                    {clearLabel}
                  </button>
                </div>
                <div className="box pile">
                  <h2 className="sectionTitle">
                    {t("Preferensi awal", "Default preferences")}
                  </h2>
                  <p>
                    {t(
                      "Atur ulang bahasa, tema dan unduhan tanpa menghapus koleksi.",
                      "Reset language, theme and downloads while keeping your library.",
                    )}
                  </p>
                  <button onClick={() => open("reset")}>
                    <RotateCcw />
                    {resetLabel}
                  </button>
                  <button className="text" onClick={() => go("privacy")}>
                    {t("Privasi", "Privacy")}
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </motion.main>
      {modal && (
        <Modal
          close={close}
          title={
            modal === "save"
              ? t("Simpan ke koleksi", "Save to library")
              : modal === "rename"
                ? t("Ganti nama", "Rename")
                : modal === "reset"
                  ? resetLabel
                  : modal === "clear"
                    ? clearLabel
                    : item?.name || ""
          }
        >
          {error && warning}
          {(modal === "save" || modal === "rename") && (
            <>
              <label>
                {t("Nama QR", "QR name")}
                <input
                  className="input"
                  autoFocus
                  maxLength={80}
                  value={name}
                  onChange={(e) => rename(e.target.value)}
                />
              </label>
              <Note cls="warn">
                {t(
                  "Data termasuk sandi atau kontak dapat dibaca oleh pengguna browser ini. Data bisa hilang jika situs dibersihkan atau sesi privat berakhir.",
                  "Anyone using this browser may read saved passwords or contacts. Clearing site data or ending a private session can erase them.",
                )}
              </Note>
              <button
                className="primary"
                disabled={!name.trim()}
                onClick={async () => {
                  const id = item?.id || crypto.randomUUID();
                  const ok = await write({
                    id,
                    name: name.trim(),
                    version: 1,
                    star: item?.star ?? false,
                    date: Date.now(),
                    draft: modal === "rename" ? item!.draft : { ...d, id },
                  });
                  if (ok && modal === "save") {
                    editor.setState({ draft: { ...d, id } });
                    resetFilters();
                  }
                }}
              >
                {t("Simpan", "Save")}
              </button>
            </>
          )}
          {modal === "item" && item && (
            <>
              <Thumbnail data={payload(item.draft)} style={item.draft.style} />
              <small>
                {types()[item.draft.kind]} ·{" "}
                {item.draft.recovered
                  ? t("Dipulihkan", "Recovered")
                  : t("Dibuat", "Created")}{" "}
                · {new Date(item.date).toLocaleDateString(lang)}
              </small>
              <SavedDownload draft={item.draft} />
              <button
                className="primary"
                onClick={async () => {
                  if (await replaceDraft()) {
                    edit({
                      ...item.draft,
                      id: item.id,
                      recovered: !!item.draft.recovered,
                    });
                    go("create");
                  }
                }}
              >
                {t("Buka, edit atau unduh", "Open, edit or download")}
              </button>
              <button
                onClick={() => {
                  rename(item.name);
                  open("rename");
                }}
              >
                {t("Ganti nama", "Rename")}
              </button>
              <button
                onClick={() => {
                  const id = crypto.randomUUID();
                  write({
                    ...item,
                    id,
                    name: item.name + t(" (salinan)", " (copy)"),
                    date: Date.now(),
                    star: false,
                    draft: { ...item.draft, id },
                  });
                }}
              >
                <Copy />
                {t("Duplikasi", "Duplicate")}
              </button>
              <button className="danger" onClick={() => open("delete")}>
                <Trash2 />
                {t("Hapus", "Delete")}
              </button>
            </>
          )}
          {["clear", "reset", "delete"].includes(modal) && (
            <>
              <p>
                {modal === "reset"
                  ? t(
                      "Koleksi tidak akan dihapus.",
                      "Your library will stay intact.",
                    )
                  : t("Hapus permanen ", "Permanently delete ") +
                    (modal === "clear" ? items.length + " QR" : item?.name) +
                    "?"}
              </p>
              <button
                className="red"
                onClick={() => {
                  if (modal === "reset") {
                    prefs.setState(defaults);
                    close();
                  } else
                    write(undefined, modal === "delete" ? item!.id : undefined);
                }}
              >
                {modal === "reset" ? "Reset" : t("Hapus", "Delete")}
              </button>
            </>
          )}
          <button onClick={close}>{t("Batal", "Cancel")}</button>
        </Modal>
      )}
      {toast && (
        <div id="toast" role="status">
          {toast}
        </div>
      )}
    </MotionConfig>
  );
}
createRoot(document.getElementById("root")!).render(
  <Boundary>
    <App />
    <Feedback />
  </Boundary>,
);
