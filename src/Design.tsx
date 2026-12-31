import { useRef, useState } from "react";
import {
  Upload,
  RotateCcw,
  Trash2,
  Palette,
  Shapes,
  Image,
  Frame,
  SlidersHorizontal,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { editor, edit, basic, t, picture, type Style } from "./model";
import { notify } from "./feedback";
import { Group, Range, Note } from "./ui";
export function Design({ s }: { s: Style }) {
  const [open, set] = useState(-1),
    file = useRef<HTMLInputElement>(null);
  function patch(p: Partial<Style>, key = "") {
    edit({ style: { ...s, ...p } }, key);
  }
  function color(k: "ink" | "end" | "bg", name: string) {
    return (
      <label>
        {name}
        <span className="input">
          <input
            type="color"
            aria-label={name}
            value={s[k]}
            onChange={(e) => patch({ [k]: e.target.value }, k)}
          />
          <input
            maxLength={7}
            value={s[k]}
            onChange={(e) => patch({ [k]: e.target.value }, k)}
          />
        </span>
      </label>
    );
  }
  const labels = t(
    [
      "Warna dan gradien",
      "Bentuk dan sudut",
      "Logo",
      "Bingkai",
      "Pengaturan lanjutan",
    ],
    [
      "Colors and gradients",
      "Shapes and corners",
      "Logo",
      "Frame",
      "Advanced settings",
    ],
  );
  return (
    <div className="box design">
      {labels.map((name, i) => {
        const Icon = [Palette, Shapes, Image, Frame, SlidersHorizontal][i];
        return (
          <div className="fold" key={i}>
            <button
              aria-expanded={open === i}
              onClick={() => set(open === i ? -1 : i)}
            >
              <Icon />
              {name}
              {open === i ? <ChevronUp /> : <ChevronDown />}
            </button>
            {open === i && (
              <div className="pile sub">
                {i === 0 && (
                  <>
                    <Group
                      labels={["Solid", "Linear", "Radial"]}
                      value={s.gradient}
                      set={(gradient) => patch({ gradient })}
                    />
                    <div className="row equal">
                      {color("ink", t("Pola", "Pattern"))}
                      {!!s.gradient && color("end", t("Akhir", "End"))}
                    </div>
                    {s.gradient === 1 && (
                      <Range
                        label={t("Sudut", "Angle")}
                        value={s.angle}
                        max={360}
                        set={(angle) => patch({ angle }, "angle")}
                      />
                    )}
                    {color(
                      "bg",
                      s.transparent
                        ? t("Warna media uji", "Test surface")
                        : t("Latar", "Background"),
                    )}
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={s.transparent}
                        onChange={(e) =>
                          patch({ transparent: e.target.checked })
                        }
                      />
                      {t("Latar transparan", "Transparent background")}
                    </label>
                  </>
                )}
                {i === 1 &&
                  (["module", "edge", "center"] as const).map((key, j) => (
                    <div key={j} className="pile">
                      <b>
                        {
                          t(
                            ["Modul", "Bingkai sudut", "Pusat sudut"],
                            ["Modules", "Corner frame", "Corner center"],
                          )[j]
                        }
                      </b>
                      <Group
                        labels={t(
                          ["■ Kotak", "▣ Bulat", "● Titik"],
                          ["■ Square", "▣ Round", "● Dot"],
                        )}
                        value={s[key]}
                        set={(v) => patch({ [key]: v })}
                      />
                    </div>
                  ))}
                {i === 2 && (
                  <>
                    <input
                      ref={file}
                      hidden
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (f)
                          try {
                            const c = await picture(f, true);
                            if (editor.getState().draft.style === s)
                              patch({ logo: c.toDataURL() });
                          } catch {
                            notify(
                              t("Logo tidak valid", "Invalid logo") +
                                " · PNG, JPEG, WebP · 2 MiB / 4 MP",
                            );
                          }
                      }}
                    />
                    <div className="row">
                      {s.logo && <img width="46" src={s.logo} alt="Logo" />}
                      <button onClick={() => file.current?.click()}>
                        <Upload />
                        {s.logo
                          ? t("Ganti", "Replace")
                          : t("Unggah logo", "Upload logo")}
                      </button>
                      {s.logo && (
                        <button
                          aria-label={t("Hapus", "Remove")}
                          onClick={() => patch({ logo: "" })}
                        >
                          <Trash2 />
                        </button>
                      )}
                    </div>
                    <small>PNG, JPEG, WebP · 2 MiB / 4 MP</small>
                    <Range
                      label={t("Lebar logo (%)", "Logo width (%)")}
                      min={5}
                      max={20}
                      value={s.width}
                      set={(width) => patch({ width }, "width")}
                    />
                    <Range
                      label={t("Ruang tepi (px)", "Padding (px)")}
                      max={16}
                      value={s.padding}
                      set={(padding) => patch({ padding }, "pad")}
                    />
                  </>
                )}
                {i === 3 && (
                  <>
                    <Group
                      labels={t(
                        ["Tanpa", "Atas", "Bawah"],
                        ["None", "Top", "Bottom"],
                      )}
                      value={s.frame}
                      set={(frame) =>
                        patch({
                          frame,
                          caption: s.caption || t("Pindai saya", "Scan Me"),
                        })
                      }
                    />
                    {!!s.frame && (
                      <label>
                        {t("Teks bingkai", "Frame text")} · {s.caption.length}
                        /40
                        <input
                          className="input"
                          maxLength={40}
                          value={s.caption}
                          onChange={(e) =>
                            patch({ caption: e.target.value }, "caption")
                          }
                        />
                      </label>
                    )}
                  </>
                )}
                {i === 4 && (
                  <>
                    <label>
                      {t("Koreksi kesalahan", "Error correction")}
                      <select
                        value={s.ec}
                        onChange={(e) => patch({ ec: e.target.value })}
                      >
                        {["Auto", "L", "M", "Q", "H"].map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </label>
                    <Note>
                      {t(
                        "Otomatis memakai M atau H saat ada logo.",
                        "Auto uses M or H with a logo.",
                      )}
                    </Note>
                    <button onClick={() => patch({ ...basic, ink: "#000000" })}>
                      <RotateCcw />
                      {t("Atur ulang desain", "Reset design")}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
