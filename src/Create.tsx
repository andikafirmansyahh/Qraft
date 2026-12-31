import { useCheck } from "./useCheck";
import { Design } from "./Design";
import { notify, Jump } from "./feedback";
import { useState, useEffect, useRef } from "react";
import {
  Link as LinkIcon,
  AlignLeft,
  Wifi,
  MessageCircle,
  Contact,
  Mail,
  Undo2,
  Redo2,
  LayoutGrid,
  Eye,
  EyeOff,
  Download,
  Bookmark,
  Scan,
  CircleCheck,
} from "lucide-react";
import {
  comparison,
  switchKind,
  wifiFields,
  t,
  types,
  payload,
  web,
  blocked,
  basic,
  edit,
  editor,
  endGroup,
  undo,
  prefs,
  type Draft,
} from "./model";
import { go, Group, Modal, Note } from "./ui";
import { contrast, src, download } from "./qr";
const icons = [LinkIcon, AlignLeft, Wifi, MessageCircle, Contact, Mail];
function Form({ d, data }: { d: Draft; data: string }) {
  const [show, set] = useState(false);
  const f = d.fields,
    k = d.kind;
  function update(key: string, v: string) {
    edit({ fields: { ...f, [key]: v }, recovered: false }, key);
  }
  function input(key: string, name: string, placeholder = "", type = "text") {
    const props = {
      value: f[key] ?? (key === "country" ? "+62" : ""),
      placeholder,
      onChange: (e: { target: { value: string } }) =>
        update(key, e.target.value),
    };
    return (
      <label>
        {name}
        <span className="input">
          {key === "url" && <LinkIcon />}
          {type === "area" ? (
            <textarea rows={3} {...props} />
          ) : (
            <input
              autoComplete="off"
              type={type === "password" && show ? "text" : type}
              {...props}
            />
          )}
          {type === "password" && (
            <button
              className="ico"
              aria-label={t("Lihat sandi", "Show password")}
              onClick={() => set(!show)}
            >
              {show ? <EyeOff /> : <Eye />}
            </button>
          )}
        </span>
      </label>
    );
  }
  const url = "https://" + f.url;
  const bytes = new TextEncoder().encode(data).length;
  const cap = (
    {
      L: 2953,
      M: 2331,
      Q: 1663,
      H: 1273,
      Auto: d.style.logo ? 1273 : 2331,
    } as Record<string, number>
  )[d.style.ec];
  return (
    <div className="box form">
      <div className="row types">
        {types().map((name, i) => {
          const Icon = icons[i];
          return (
            <button
              key={i}
              className={i === k ? "selected" : "plain"}
              aria-pressed={i === k}
              onClick={() => {
                if (i !== k) {
                  set(false);
                  switchKind(i);
                }
              }}
            >
              <Icon />
              {name}
            </button>
          );
        })}
      </div>
      <div className="pile">
        {k === 0 && (
          <>
            {input(
              "url",
              t("Alamat situs", "Website URL"),
              "https://example.org/",
            )}
            {!f.url ? (
              <button
                className="soft"
                onClick={() => update("url", "https://example.org/")}
              >
                + {t("Isi contoh", "Use example")}
              </button>
            ) : (
              !data &&
              !/^[a-z]+:/i.test(f.url) &&
              web(url) && (
                <button className="soft" onClick={() => update("url", url)}>
                  {t("Gunakan ", "Use ") + url}
                </button>
              )
            )}
          </>
        )}
        {k === 1 &&
          (d.recovered ? (
            <>
              <Note>
                {t(
                  "Isi asli dikunci selama verifikasi.",
                  "Original data locked for verification.",
                )}
              </Note>
              <pre>
                {/^(WIFI:|BEGIN:VCARD|mailto:)/i.test(data) && !show
                  ? "••••••"
                  : data}
              </pre>
              {/^(WIFI:|BEGIN:VCARD|mailto:)/i.test(data) && (
                <button onClick={() => set(!show)}>
                  {t("Tampilkan / samarkan", "Reveal / hide")}
                </button>
              )}
              <button
                onClick={() => {
                  if (/^WIFI:/i.test(data)) {
                    const fields = wifiFields(data);
                    if (!fields)
                      return notify(
                        t(
                          "Format WiFi tidak didukung",
                          "Unsupported WiFi format",
                        ),
                      );
                    edit({ kind: 2, fields, recovered: false, id: undefined });
                  } else edit({ recovered: false, id: undefined });
                }}
              >
                {t("Buat salinan baru", "Edit a copy")}
              </button>
            </>
          ) : (
            <>
              {input(
                "text",
                t("Pesan atau catatan", "Message or note"),
                "",
                "area",
              )}
              <small>
                {t(
                  "Baris baru dan emoji akan dipertahankan.",
                  "Line breaks and emoji will be preserved.",
                )}
              </small>
            </>
          ))}
        {k === 2 && (
          <>
            {input("ssid", t("Nama jaringan", "Network name"))}
            <label>
              {t("Keamanan", "Security")}
              <select
                value={f.security || "WPA"}
                onChange={(e) =>
                  edit({
                    fields: { ...f, security: e.target.value, password: "" },
                  })
                }
              >
                <option value="WPA">WPA / WPA2</option>
                <option>WEP</option>
                <option value="nopass">{t("Terbuka", "Open")}</option>
              </select>
            </label>
            {f.security !== "nopass" &&
              input("password", t("Kata sandi", "Password"), "", "password")}
            <label className="check">
              <input
                type="checkbox"
                checked={!!f.hidden}
                onChange={(e) => update("hidden", e.target.checked ? "1" : "")}
              />
              {t("Jaringan tersembunyi", "Hidden network")}
            </label>
            <Note cls="warn">
              {t(
                "Siapa pun yang memindai QR bisa melihat sandi.",
                "Anyone scanning this code can see the password.",
              )}
            </Note>
          </>
        )}
        {k === 3 && (
          <>
            <div className="row tel">
              {input("country", t("Negara", "Country"))}
              {input(
                "phone",
                t("Nomor tujuan", "Phone number"),
                "812 3456 7890",
                "tel",
              )}
            </div>
            {input("message", t("Pesan awal", "Message"), "", "area")}
            {data && (
              <Note>
                {t("Periksa tujuan", "Check destination")} · {data}
              </Note>
            )}
          </>
        )}
        {k === 4 && (
          <>
            {input("name", t("Nama lengkap", "Full name"))}
            <Note>
              {t(
                "Isi nomor telepon atau email.",
                "Add a phone number or email.",
              )}
            </Note>
            {input("tel", t("Telepon", "Phone"))}
            {input("email", "Email")}
            {input("org", t("Organisasi", "Organization"))}
            {input("role", t("Jabatan", "Job title"))}
            {input("website", t("Situs", "Website"), "https://")}
          </>
        )}
        {k === 5 && (
          <>
            {input("to", t("Penerima", "Recipient"), "halo@example.org")}
            {input("subject", t("Subjek", "Subject"))}
            {input("body", t("Pesan", "Message"), "", "area")}
          </>
        )}
        {!!data && (
          <small className={bytes > cap ? "danger" : ""}>
            {bytes} / {cap} byte
          </small>
        )}
        {!data && Object.values(f).some(Boolean) && (
          <Note cls="bad">
            {
              t(
                [
                  "Gunakan alamat HTTP atau HTTPS lengkap.",
                  "Masukkan teks.",
                  "Lengkapi nama jaringan dan sandi bila diperlukan.",
                  "Periksa kode negara dan nomor (7–15 digit).",
                  "Periksa nama, telepon, email dan situs.",
                  "Masukkan satu alamat email yang valid.",
                ],
                [
                  "Enter a full HTTP or HTTPS address.",
                  "Enter some text.",
                  "Enter the network name and password if required.",
                  "Check country code and number (7–15 digits).",
                  "Check name, phone, email and website.",
                  "Enter one valid recipient.",
                ],
              )[k]
            }
          </Note>
        )}
      </div>
    </div>
  );
}
function Compare({ svg }: { svg: string }) {
  const [view, set] = useState(0);
  const c = useRef<HTMLCanvasElement>(null);
  const img = view === 1 ? comparison.source : comparison.processed;
  useEffect(() => {
    if (view && img && c.current) {
      const canvas = c.current;
      const scale = Math.min(1, 960 / Math.max(img.width, img.height));
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      canvas
        .getContext("2d")!
        .drawImage(img, 0, 0, canvas.width, canvas.height);
    }
  }, [img, view]);
  return (
    <div className="compare">
      <Group
        labels={[
          t("QR baru", "New QR"),
          t("Foto asli", "Original"),
          ...(comparison.processed ? [t("Olahan", "Processed")] : []),
        ]}
        value={view}
        set={set}
      />
      <div className="paper" style={{ background: "#EEF2FE" }}>
        {view ? (
          <canvas ref={c} />
        ) : (
          <img className="print" alt="QR" src={src(svg)} />
        )}
      </div>
    </div>
  );
}
export const sizes = [512, 1024, 2048, 4096];
export function Create({ save }: { save: () => void }) {
  const { draft: d, past, next } = editor(),
    s = d.style;
  const [format, setFormat] = useState(prefs.getState().format),
    [size, setSize] = useState(prefs.getState().size),
    [custom, setCustom] = useState(false);
  const [details, show] = useState(false);
  const data = payload(d),
    restricted = blocked(data);
  const { job, valid, warn, tests, dims, low } = useCheck(
    d,
    size,
    data,
    restricted,
  );
  const label = !data
    ? t("Contoh", "Sample")
    : !job.svg
      ? t("Diblokir", "Blocked")
      : !tests.length
        ? t("Memeriksa…", "Checking…")
        : !valid
          ? t("Diblokir", "Blocked")
          : warn
            ? t("Perhatian", "Caution")
            : d.recovered
              ? t("Pulih terverifikasi", "Recovery verified")
              : t("Terbaca", "Readable");
  const exportFile = () => {
    if (valid)
      download(job.svg, format)
        .then((name) =>
          notify(
            t("Unduhan dimulai", "Download started") +
              " · " +
              size +
              " px · " +
              name,
          ),
        )
        .catch(() => notify(t("Unduhan gagal", "Download failed")));
    show(false);
  };
  return (
    <div onBlur={endGroup} onPointerUp={endGroup}>
      <div className="heading">
        <h1>{t("Buat kode QR", "Create QR code")}</h1>
        <div className="row">
          <button
            className="ico"
            disabled={!past.length}
            aria-label={t("Urungkan", "Undo")}
            onClick={() => undo()}
          >
            <Undo2 />
          </button>
          <button
            className="ico"
            disabled={!next.length}
            aria-label={t("Ulangi", "Redo")}
            onClick={() => undo(true)}
          >
            <Redo2 />
          </button>
          <button className="desk" onClick={() => go("templates")}>
            <LayoutGrid />
            Template
          </button>
        </div>
      </div>
      <div className="workspace">
        <Form key={d.kind} d={d} data={data} />
        <Design s={s} />
        <Jump />
        <div className="box preview" id="preview" tabIndex={-1}>
          <div className="row between">
            <h2 className="sectionTitle">{t("Pratinjau", "Live preview")}</h2>
            <span
              role="status"
              className={
                "badge " +
                (valid ? (warn ? "warn" : "ok") : tests.length ? "bad" : "soft")
              }
            >
              {valid && <CircleCheck />}
              {label}
            </span>
          </div>
          {d.recovered &&
          comparison.source &&
          comparison.value === data &&
          job.svg ? (
            <Compare svg={job.svg} />
          ) : (
            <div className="paper" style={{ background: "#EEF2FE" }}>
              {job.svg ? (
                <img
                  className="print"
                  style={{ background: s.bg }}
                  src={src(job.svg)}
                  alt={data ? "QR" : t("Contoh QR", "Sample QR")}
                />
              ) : (
                <Note cls="bad">
                  {restricted
                    ? t(
                        "Data sensitif tidak didukung.",
                        "Sensitive data unsupported.",
                      )
                    : t(
                        "Periksa warna HEX, ukuran, atau persingkat isi.",
                        "Check HEX colors, resolution or shorten the data.",
                      )}
                </Note>
              )}
            </div>
          )}
          {!data ? (
            <Note>
              {t(
                "Lengkapi formulir untuk mengunduh QR.",
                "Complete the form to export.",
              )}
            </Note>
          ) : (
            <button
              className="text wide"
              disabled={!tests.length}
              onClick={() => show(true)}
            >
              <Scan />
              {t("Periksa keterbacaan", "Check readability")}
            </button>
          )}
          <div className="row download">
            <label>
              <select
                aria-label="Format"
                value={format}
                onChange={(e) => {
                  setFormat(e.target.value);
                  if (e.target.value === "SVG") {
                    setSize(1024);
                    setCustom(false);
                  }
                }}
              >
                <option>PNG</option>
                <option>SVG</option>
              </select>
            </label>
            {format === "PNG" && (
              <label>
                <select
                  aria-label={t("Ukuran", "Size")}
                  value={custom ? "custom" : size}
                  onChange={(e) => {
                    setCustom(e.target.value === "custom");
                    if (+e.target.value) setSize(+e.target.value);
                  }}
                >
                  {sizes.map((x) => (
                    <option key={x} value={x}>
                      {x} px
                    </option>
                  ))}
                  <option value="custom">{t("Khusus", "Custom")}</option>
                </select>
              </label>
            )}
            <button
              className="primary"
              disabled={!valid}
              onClick={() => (warn ? show(true) : exportFile())}
            >
              <Download />
              {t("Unduh QR", "Download")}
            </button>
          </div>
          {custom && format === "PNG" && (
            <label>
              256–4096 px
              <input
                className="input"
                type="number"
                value={size || ""}
                onChange={(e) => setSize(+e.target.value)}
              />
            </label>
          )}
          {data && (
            <button className="text wide" disabled={!valid} onClick={save}>
              <Bookmark />
              {d.id
                ? t("Simpan perubahan", "Save changes")
                : t("Simpan ke koleksi", "Save to library")}
            </button>
          )}
        </div>
      </div>
      {details && (
        <Modal
          title={t("Keterbacaan QR", "QR readability")}
          close={() => show(false)}
        >
          <b>{label}</b>
          {tests.map((r, i) => (
            <div className="row between line" key={i}>
              {dims[i]} px{" "}
              <b>
                {r === "match"
                  ? t("Cocok", "Match")
                  : r === "different"
                    ? t("Isi berbeda", "Mismatch")
                    : r === "error"
                      ? t("Gagal memeriksa", "Check failed")
                      : t("Tidak terbaca", "Unreadable")}
              </b>
            </div>
          ))}
          <p>
            {t("Kontras", "Contrast")} · {contrast(s).toFixed(2)} : 1 · {s.bg}
          </p>
          <Note cls={!valid ? "bad" : warn ? "warn" : ""}>
            {low && t("Kontras rendah. ", "Low contrast. ")}
            {s.transparent &&
              t(
                "Latar transparan diuji di warna media pilihan. ",
                "Transparency tested on selected surface. ",
              )}
            {t(
              "Coba cetak satu sampel sebelum produksi. Jika gagal, perbesar QR, hapus logo atau atur ulang gaya.",
              "Test a print first. If unreadable, enlarge the QR, remove the logo or reset styles.",
            )}
          </Note>
          <button
            onClick={() => {
              edit({ style: basic });
              show(false);
            }}
          >
            {t("Atur ulang desain", "Reset design")}
          </button>
          {valid && (
            <button className="primary" onClick={exportFile}>
              {t("Unduh", "Download")} {format}
            </button>
          )}
        </Modal>
      )}
    </div>
  );
}

export function SavedDownload({ draft }: { draft: Draft }) {
  const { size, format } = prefs(),
    data = payload(draft);
  const { job, valid, warn, tests } = useCheck(
    draft,
    size,
    data,
    blocked(data),
  );
  return (
    <>
      {warn && (
        <Note cls="warn">
          {t(
            "Periksa kontras, latar dan hasil pada ukuran kecil sebelum mencetak.",
            "Check contrast, background and smaller sizes before printing.",
          )}
        </Note>
      )}
      <button
        disabled={!valid}
        onClick={() =>
          download(job.svg, format)
            .then((name) => notify(name))
            .catch(() => notify(t("Unduhan gagal", "Download failed")))
        }
      >
        {!valid && tests.length
          ? t("Gagal diverifikasi", "Verification failed")
          : t("Unduh", "Download") + " " + format}
      </button>
    </>
  );
}
