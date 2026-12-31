import { useState, useRef, useEffect, type CSSProperties } from "react";
import {
  Camera,
  Image,
  Upload,
  ShieldCheck,
  RotateCcw,
  Copy,
  ScanLine,
  SwitchCamera,
  StopCircle,
} from "lucide-react";
import { comparison, picture, t, blocked, web, edit, basic } from "./model";
import { Group, Note, Range, go, worker, replaceDraft } from "./ui";
import { project, initial, type Adjust } from "./photo";
import type { Hit } from "./reader.worker";
type Photo = {
  original?: Photo;
  canvas: HTMLCanvasElement;
  hits: Hit[];
  selected: number;
};
let session: Photo | undefined,
  transfer = false;
function draw(c: HTMLCanvasElement) {
  const ctx = c.getContext("2d")!;
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = "source-over";
  return ctx.getImageData(0, 0, c.width, c.height);
}
function bounds(v: Hit): CSSProperties {
  return {
    left: v.x * 100 + "%",
    top: v.y * 100 + "%",
    width: v.w * 100 + "%",
    height: v.h * 100 + "%",
  };
}
function region(v?: Hit) {
  if (!v) return initial;
  const a = Math.max(0, Math.round((v.x - v.w * 0.12) * 100)),
    b = Math.max(0, Math.round((v.y - v.h * 0.12) * 100)),
    c = Math.min(100, Math.round((v.x + v.w * 1.12) * 100)),
    d = Math.min(100, Math.round((v.y + v.h * 1.12) * 100));
  return { ...initial, corners: [a, b, c, b, c, d, a, d] };
}
function kind(v: string) {
  return web(v)
    ? "URL"
    : /^WIFI:/i.test(v)
      ? "WiFi"
      : /^BEGIN:VCARD/i.test(v)
        ? "vCard"
        : /^mailto:/i.test(v)
          ? "Email"
          : t("Teks", "Text");
}
export default function Scan({ recover }: { recover: boolean }) {
  const [photo, setPhoto] = useState(session),
    [manual, setManual] = useState(false),
    [params, adjust] = useState(initial),
    [processed, setProcessed] = useState<HTMLCanvasElement>(),
    [view, change] = useState(0),
    [busy, stage] = useState(-1),
    [seconds, tick] = useState(0),
    [error, fail] = useState(""),
    [show, reveal] = useState(false),
    [camera, cam] = useState(false),
    [copied, copy] = useState(false);
  const file = useRef<HTMLInputElement>(null),
    video = useRef<HTMLVideoElement>(null),
    job = useRef<Worker | null>(null),
    stream = useRef<MediaStream | null>(null),
    interval = useRef(0),
    generation = useRef(0),
    active = useRef(0),
    timeout = useRef(0),
    front = useRef(false),
    canvas = useRef<HTMLCanvasElement>(null);
  const v = photo?.hits[photo.selected],
    value = v?.value || "",
    restricted = !!v && (v.invalid || v.ambiguous || blocked(value));
  const unread = t(
    "Pola QR belum cukup jelas. Coba potong lebih dekat, luruskan sudut atau ambil foto tanpa pantulan.",
    "No clear QR. Try a tighter crop, adjust corners or take another photo without glare.",
  );
  const shown = view && processed ? processed : photo?.canvas;
  useEffect(() => {
    if (canvas.current && shown) {
      canvas.current.width = shown.width;
      canvas.current.height = shown.height;
      canvas.current.getContext("2d")!.drawImage(shown, 0, 0);
    }
  }, [shown, camera]);
  function commit(p?: Photo) {
    session = p;
    setPhoto(p);
    reveal(false);
    copy(false);
  }
  function cancel() {
    job.current?.terminate();
    job.current = null;
    clearTimeout(timeout.current);
    stage(-1);
    generation.current++;
  }
  function stop() {
    active.current++;
    clearInterval(interval.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    cam(false);
  }
  function reset() {
    comparison.source = undefined;
    comparison.processed = undefined;
    comparison.value = undefined;
    cancel();
    stop();
    commit();
    setManual(false);
    setProcessed(undefined);
    change(0);
    adjust(initial);
    fail("");
  }
  function run(p: Photo, crop?: Adjust, quick = false, preview = false) {
    if (!crop) {
      change(0);
      setProcessed(undefined);
    }
    cancel();
    fail("");
    const w = worker();
    job.current = w;
    let partial: Hit[] = [];
    function failed() {
      if (w !== job.current) return;
      cancel();
      fail(
        t(
          "Tidak dapat memproses foto. Periksa area atau coba lagi.",
          "Unable to process. Check the region or retry.",
        ),
      );
    }
    if (!quick && !preview) {
      stage(0);
      tick(0);
    }
    timeout.current = window.setTimeout(() => {
      if (!crop && partial.length && w === job.current) {
        cancel();
        commit({
          ...p,
          hits: partial.map((a) => ({ ...a, invalid: true })),
          selected: 0,
        });
        fail(
          t(
            "Batas waktu tercapai. Pilih satu area dan coba lagi.",
            "Time limit reached. Select a single area and retry.",
          ),
        );
      } else failed();
    }, 15000);
    w.onerror = failed;
    w.onmessage = (e) => {
      if (w !== job.current) return;
      const r = e.data;
      if (!r) {
        failed();
        return;
      }
      if (r.stage) {
        partial = r.hits;
        stage(r.stage);
        return;
      }
      if (r.image) {
        const c = document.createElement("canvas");
        c.width = r.image.width;
        c.height = r.image.height;
        c.getContext("2d")!.putImageData(r.image, 0, 0);
        setProcessed(c);
        change(1);
        if (preview) cancel();
        return;
      }
      cancel();
      if (quick && !r.length) return;
      if (quick) stop();
      let hits: Hit[] = r,
        selected = 0;
      if (crop) {
        if (!hits.length) {
          fail(unread);
          return;
        }
        const list = p.hits.slice();
        hits.forEach((h, i) => {
          const found = {
            ...h,
            ...project(p.canvas.width, p.canvas.height, crop, h),
          };
          const index = list.findIndex(
            (a) =>
              Math.abs(a.x + a.w / 2 - found.x - found.w / 2) < a.w * 0.45 &&
              Math.abs(a.y + a.h / 2 - found.y - found.h / 2) < a.h * 0.45,
          );
          if (index < 0) {
            if (list.length >= 10) return;
            list.push(found);
          } else {
            const old = list[index];
            list[index] = {
              ...found,
              ambiguous:
                old.ambiguous ||
                found.ambiguous ||
                (!!old.value && !!found.value && found.value !== old.value),
            };
          }
          if (!i) selected = index < 0 ? list.length - 1 : index;
        });
        hits = list;
      }
      commit({ ...p, hits, selected });
      setManual(false);
      if (!hits.length) {
        fail(unread);
        setManual(recover);
      }
    };
    const img = draw(p.canvas);
    w.postMessage({ img, crop, quick, preview, recover }, [img.data.buffer]);
  }
  async function load(f: File) {
    reset();
    const id = generation.current;
    try {
      const c = await picture(f);
      if (id !== generation.current) return;
      const p = { canvas: c, hits: [], selected: 0 };
      commit(p);
      run(p);
    } catch {
      if (id === generation.current)
        fail(
          t("Gambar tidak valid.", "Invalid image.") +
            " JPEG, PNG, WebP · 10 MiB / 4096² px",
        );
    }
  }
  async function start() {
    stop();
    cancel();
    fail("");
    const id = active.current;
    try {
      const st = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: front.current ? "user" : "environment" },
        },
      });
      if (id !== active.current || document.hidden) {
        st.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = st;
      cam(true);
      interval.current = window.setInterval(() => {
        const el = video.current;
        if (!el || job.current) return;
        if (!el.srcObject) el.srcObject = st;
        if (el.readyState < 2) return;
        const c = document.createElement("canvas");
        c.width = el.videoWidth;
        c.height = el.videoHeight;
        c.getContext("2d")!.drawImage(el, 0, 0);
        run({ canvas: c, hits: [], selected: 0 }, undefined, true);
      }, 500);
    } catch (e) {
      if (id === active.current)
        fail(
          (e instanceof Error ? e.name + " · " : "") +
            t(
              "Kamera tidak tersedia. Periksa izin atau pilih gambar.",
              "Camera unavailable. Check permission or choose an image.",
            ),
        );
    }
  }
  function manualMode() {
    if (!photo) return;
    adjust(region(v));
    change(0);
    fail("");
    setManual(true);
    setProcessed(undefined);
  }
  useEffect(() => {
    function paste(e: ClipboardEvent) {
      const f = e.clipboardData?.files[0];
      if (f) load(f);
    }
    function visibility() {
      if (document.hidden) {
        stop();
        cancel();
      }
    }
    document.addEventListener("paste", paste);
    document.addEventListener("visibilitychange", visibility);
    if (transfer && recover && session) {
      transfer = false;
      if (session.hits.length) manualMode();
      else run(session);
    }
    return () => {
      cancel();
      stop();
      document.removeEventListener("paste", paste);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  useEffect(() => {
    if (busy < 0) return;
    const id = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [busy >= 0]);
  const tips = recover
    ? t(
        [
          ["Pilih area", "Fokuskan satu QR yang ingin kamu pulihkan."],
          ["Perbaiki foto", "Luruskan perspektif dan sesuaikan kontras."],
          ["Periksa isi", "Unduh kode baru setelah isinya cocok."],
        ],
        [
          ["Select a region", "Focus on a single code to restore."],
          ["Improve the photo", "Correct perspective and adjust contrast."],
          ["Check the data", "Download after the content matches."],
        ],
      )
    : t(
        [
          [
            "Satu atau banyak kode",
            "Pilih setiap QR di foto melalui nomor area.",
          ],
          ["Tinjau sebelum membuka", "Tautan tidak dibuka secara otomatis."],
          ["Foto kurang jelas?", "Bawa area yang sulit dibaca ke Pulihkan."],
        ],
        [
          ["One or many codes", "Select a code using numbered regions."],
          ["Review before opening", "Links never open automatically."],
          ["Blurry photo?", "Move an unreadable area to Recover."],
        ],
      );
  const choose = () => file.current?.click();
  return (
    <>
      <div className="heading">
        <h1>
          {recover ? t("Pulihkan QR", "Recover QR") : t("Pindai QR", "Scan QR")}
        </h1>
        {(camera || photo) && (
          <button onClick={reset}>
            <RotateCcw />
            {t("Mulai ulang", "Restart")}
          </button>
        )}
      </div>
      <div className="grid">
        <div
          className="box pile"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            load(e.dataTransfer.files[0]);
          }}
        >
          <input
            hidden
            type="file"
            ref={file}
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) load(f);
              e.target.value = "";
            }}
          />
          <div className="row wraprow">
            <button className="soft" onClick={choose}>
              <Image />
              {t("Gambar", "Image")}
            </button>
            {!recover && !camera && (
              <button onClick={start}>
                <Camera />
                {t("Kamera", "Camera")}
              </button>
            )}
          </div>
          {camera ? (
            <>
              <video autoPlay muted playsInline ref={video} />
              <div className="row wraprow">
                <button
                  onClick={() => {
                    stop();
                    cancel();
                  }}
                >
                  <StopCircle />
                  {t("Berhenti", "Stop")}
                </button>
                <button
                  onClick={() => {
                    front.current = !front.current;
                    start();
                  }}
                >
                  <SwitchCamera />
                  {t("Ganti", "Switch")}
                </button>
              </div>
            </>
          ) : !photo ? (
            <div className="drop">
              <img alt="" src="/Qraft-3D.webp" />
              <div>
                <h2 className="sectionTitle">
                  {t("Pilih foto QR", "Choose a QR photo")}
                </h2>
                <p>
                  {t(
                    "Seret ke sini atau tempel dari clipboard.",
                    "Drag here or paste from clipboard.",
                  )}
                </p>
              </div>
              <button className="primary" onClick={choose}>
                <Upload />
                {t("Pilih gambar", "Choose image")}
              </button>
              <small>JPEG, PNG, WebP · 10 MiB / 4096² px</small>
            </div>
          ) : (
            <>
              {processed && (
                <Group
                  labels={t(["Foto asli", "Olahan"], ["Original", "Processed"])}
                  value={view}
                  set={change}
                />
              )}
              <div className="photoArea">
                <canvas ref={canvas} />
                {manual && !view && (
                  <Handles
                    params={params}
                    set={(p) => {
                      adjust(p);
                      setProcessed(undefined);
                    }}
                  />
                )}
                {!view &&
                  (manual ? (
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none">
                      <polygon
                        points={params.corners.join(" ")}
                        fill="#234beb20"
                        stroke="#234beb"
                        strokeWidth="0.8"
                      />
                    </svg>
                  ) : (
                    photo.hits.map((a, i) => (
                      <button
                        className={i === photo.selected ? "mark on" : "mark"}
                        key={i}
                        style={bounds(a)}
                        aria-label={"QR " + (i + 1)}
                        onClick={() => commit({ ...photo, selected: i })}
                      >
                        <u>{i + 1}</u>
                      </button>
                    ))
                  ))}
              </div>
              {manual && (
                <>
                  <div className="row wraprow">
                    <button
                      onClick={() => {
                        if (photo.original) commit(photo.original);
                        adjust(initial);
                        change(0);
                        setProcessed(undefined);
                      }}
                    >
                      Reset
                    </button>
                    <button
                      onClick={() => {
                        const c = document.createElement("canvas");
                        c.width = photo.canvas.height;
                        c.height = photo.canvas.width;
                        const ctx = c.getContext("2d")!;
                        ctx.translate(c.width, 0);
                        ctx.rotate(Math.PI / 2);
                        ctx.drawImage(photo.canvas, 0, 0);
                        commit({
                          ...photo,
                          canvas: c,
                          original: photo.original ?? photo,
                          hits: photo.hits.map((a) => ({
                            ...a,
                            x: 1 - a.y - a.h,
                            y: a.x,
                            w: a.h,
                            h: a.w,
                          })),
                        });
                        adjust(initial);
                        setProcessed(undefined);
                        change(0);
                      }}
                    >
                      <RotateCcw />
                      90°
                    </button>
                    <button onClick={() => run(photo, params, false, true)}>
                      {t("Pratinjau", "Preview")}
                    </button>
                  </div>
                </>
              )}
            </>
          )}
          {error && <Note cls="warn">{error}</Note>}
          <div className="privacy">
            <ShieldCheck />
            {t("Diproses di perangkat ini", "Processed on this device")}
          </div>
        </div>
        <div className="box guide">
          <div className="pile">
            {busy >= 0 ? (
              <>
                <h2 className="sectionTitle" role="status">
                  {
                    t(
                      [
                        "Membaca gambar",
                        "Kontras",
                        "Ketajaman",
                        "Reduksi noise",
                        "Ambang",
                        "Inversi",
                      ],
                      [
                        "Reading image",
                        "Contrast",
                        "Sharpen",
                        "Denoise",
                        "Threshold",
                        "Invert",
                      ],
                    )[busy]
                  }{" "}
                  · {seconds}s
                </h2>
                <progress />
                <button onClick={cancel}>{t("Batalkan", "Cancel")}</button>
              </>
            ) : !photo || camera ? (
              <>
                <h2 className="sectionTitle">
                  {recover
                    ? t("Cara pemulihan", "How recovery works")
                    : t("Tips memindai", "Scanning tips")}
                </h2>
                {tips.map(([a, b], i) => (
                  <div key={i} className="row">
                    <span className="round">{i + 1}</span>
                    <div>
                      <strong>{a}</strong>
                      <p>{b}</p>
                    </div>
                  </div>
                ))}
                <Note>
                  {recover
                    ? t(
                        "Kami tidak menebak isi yang hilang.",
                        "We never guess missing content.",
                      )
                    : t(
                        "Hanya izinkan kamera saat dibutuhkan.",
                        "Allow the camera only when needed.",
                      )}
                </Note>
              </>
            ) : manual ? (
              <>
                <h2 className="sectionTitle">
                  {t("Atur manual", "Manual adjustments")}
                </h2>
                <div className="row equal">
                  <button
                    onClick={() => {
                      change(0);
                      setProcessed(undefined);
                      setManual(false);
                    }}
                  >
                    {t("Kembali", "Back")}
                  </button>
                  <button
                    className="primary"
                    onClick={() => run(photo, params)}
                  >
                    {t("Coba pulihkan", "Try recovery")}
                  </button>
                </div>
                <details open>
                  <summary>
                    {t("Potong dan luruskan", "Crop and straighten")}
                  </summary>
                  <div className="corners">
                    {params.corners.map((n, i) => (
                      <Range
                        key={i}
                        label={
                          t(
                            [
                              "Kiri atas",
                              "Kanan atas",
                              "Kanan bawah",
                              "Kiri bawah",
                            ],
                            [
                              "Top left",
                              "Top right",
                              "Bottom right",
                              "Bottom left",
                            ],
                          )[Math.floor(i / 2)] +
                          " " +
                          (i % 2 ? "Y" : "X")
                        }
                        value={n}
                        set={(x) => {
                          change(0);
                          adjust({
                            ...params,
                            corners: params.corners.map((a, j) =>
                              i === j ? x : a,
                            ),
                          });
                        }}
                      />
                    ))}
                  </div>
                </details>
                {(
                  ["angle", "light", "contrast", "sharp", "threshold"] as const
                ).map((key, i) => (
                  <Range
                    key={key}
                    label={
                      t(
                        [
                          "Sudut",
                          "Kecerahan",
                          "Kontras",
                          "Ketajaman",
                          "Ambang",
                        ],
                        [
                          "Angle",
                          "Brightness",
                          "Contrast",
                          "Sharpness",
                          "Threshold",
                        ],
                      )[i]
                    }
                    min={[-45, -100, -100, 0, 0][i]}
                    max={[45, 100, 150, 100, 255][i]}
                    value={params[key]}
                    set={(x) => adjust({ ...params, [key]: x })}
                  />
                ))}
                <label className="check">
                  <input
                    type="checkbox"
                    checked={params.invert}
                    onChange={() =>
                      adjust({ ...params, invert: !params.invert })
                    }
                  />
                  Invert
                </label>
                <button onClick={() => run(photo, params, false, true)}>
                  {t("Pratinjau olahan", "Preview adjustments")}
                </button>
              </>
            ) : (
              <>
                <h2 className="sectionTitle">
                  {t("Hasil pindai", "Scan results")} · {photo.hits.length}
                </h2>
                {photo.hits.map((a, i) => (
                  <button
                    className={i === photo.selected ? "item soft" : "item"}
                    key={i}
                    onClick={() => {
                      commit({ ...photo, selected: i });
                      change(0);
                    }}
                  >
                    <span className="round">{i + 1}</span>
                    {a.ambiguous
                      ? t("Ambigu", "Ambiguous")
                      : !a.value
                        ? t("Tidak terbaca", "Unreadable")
                        : a.invalid || blocked(a.value)
                          ? t("Dibatasi", "Restricted")
                          : kind(a.value)}
                    {a.value &&
                      photo.hits.some(
                        (b, j) => i !== j && a.value === b.value,
                      ) && <small>{t("Isi sama", "Duplicate")}</small>}
                  </button>
                ))}
                {v &&
                  (restricted ? (
                    <Note cls="bad">
                      {v.ambiguous
                        ? t(
                            "Hasil berbeda. Potong ulang satu QR.",
                            "Conflicting results. Crop a single code.",
                          )
                        : t(
                            "Tidak terbaca atau data dibatasi. Pembayaran, token dan biner tidak didukung.",
                            "Unreadable or restricted. Payments, tokens and binary data are unsupported.",
                          )}
                    </Note>
                  ) : (
                    value && (
                      <>
                        <pre>
                          {show
                            ? value
                            : web(value)
                              ? new URL(value).hostname
                              : "••••••"}
                        </pre>
                        <button onClick={() => reveal(!show)}>
                          {show
                            ? t("Samarkan", "Hide")
                            : t("Lihat lengkap", "Review data")}
                        </button>
                        {show && (
                          <>
                            <div className="row wraprow">
                              <button
                                onClick={async () => {
                                  try {
                                    await navigator.clipboard.writeText(value);
                                    copy(true);
                                  } catch {
                                    fail(
                                      t("Tidak bisa menyalin", "Copy failed"),
                                    );
                                  }
                                }}
                              >
                                <Copy />
                                {copied
                                  ? t("Tersalin", "Copied")
                                  : t("Salin", "Copy")}
                              </button>
                              {web(value) && (
                                <button
                                  onClick={() =>
                                    window.open(
                                      value,
                                      "_blank",
                                      "noopener,noreferrer",
                                    )
                                  }
                                >
                                  {t("Buka situs", "Open website")}
                                </button>
                              )}
                            </div>
                            <button
                              className="primary"
                              onClick={async () => {
                                if (await replaceDraft()) {
                                  Object.assign(comparison, {
                                    source:
                                      photo.original?.canvas ?? photo.canvas,
                                    processed,
                                    value,
                                  });
                                  edit({
                                    kind: 1,
                                    fields: { text: value },
                                    style: basic,
                                    id: undefined,
                                    recovered: true,
                                  });
                                  go("create");
                                }
                              }}
                            >
                              <ScanLine />
                              {t(
                                "Buat ulang dan periksa",
                                "Recreate and verify",
                              )}
                            </button>
                          </>
                        )}
                      </>
                    )
                  ))}
                {recover ? (
                  <button onClick={manualMode}>
                    {t("Atur manual", "Manual adjustments")}
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      transfer = true;
                      go("recover");
                    }}
                  >
                    {t("Pulihkan area", "Recover region")}
                  </button>
                )}
                <button onClick={() => run(photo)}>
                  {t("Pindai ulang", "Retry")}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function Handles({
  params,
  set,
}: {
  params: Adjust;
  set: (v: Adjust) => void;
}) {
  return [0, 2, 4, 6].map((i) => {
    const x = params.corners[i],
      y = params.corners[i + 1];
    const move = (x: number, y: number) => {
      const corners = params.corners.slice();
      corners.splice(
        i,
        2,
        ...[x, y].map((n) => Math.max(0, Math.min(100, Math.round(n)))),
      );
      set({ ...params, corners });
    };
    return (
      <button
        className="handle"
        key={i}
        aria-label={
          t("Titik potong ", "Crop corner ") +
          (1 + i / 2) +
          " · " +
          x +
          ", " +
          y
        }
        style={{ left: x + "%", top: y + "%" }}
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const r = e.currentTarget.parentElement!.getBoundingClientRect();
          move(
            (100 * (e.clientX - r.left)) / r.width,
            (100 * (e.clientY - r.top)) / r.height,
          );
        }}
        onKeyDown={(e) => {
          if (e.key.startsWith("Arrow")) {
            e.preventDefault();
            move(
              x +
                Number(e.key === "ArrowRight") -
                Number(e.key === "ArrowLeft"),
              y + Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp"),
            );
          }
        }}
      />
    );
  });
}
