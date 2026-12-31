import { Component, useState, useEffect, type ReactNode } from "react";
import { t } from "./model";
import { Modal, go } from "./ui";
import { QrCode } from "lucide-react";
export function notify(text: string) {
  dispatchEvent(new CustomEvent("notice", { detail: text }));
}
export function Feedback() {
  const [question, ask] = useState<{ resolve: (ok: boolean) => void }>(),
    [message, set] = useState("");
  useEffect(() => {
    const handle = (e: Event) => ask({ resolve: (e as CustomEvent).detail }),
      note = (e: Event) => set((e as CustomEvent).detail);
    addEventListener("replace-draft", handle);
    addEventListener("notice", note);
    return () => {
      removeEventListener("replace-draft", handle);
      removeEventListener("notice", note);
    };
  }, []);
  useEffect(() => {
    const id = setTimeout(() => set(""), 4200);
    return () => clearTimeout(id);
  }, [message]);
  function finish(ok: boolean) {
    question?.resolve(ok);
    ask(undefined);
  }
  return (
    <>
      {message && (
        <div id="toast" role="status">
          {message}
        </div>
      )}
      {question && (
        <Modal
          title={t("Ganti draf aktif?", "Replace current draft?")}
          close={() => finish(false)}
        >
          <p>
            {t(
              "Simpan draf di halaman Buat terlebih dahulu jika ingin menyimpannya di Koleksi. Anda juga bisa mengurungkan penggantian selama sesi ini.",
              "Save your current code in Create first to keep it in the library. You can undo this change during this session.",
            )}
          </p>
          <button className="primary" onClick={() => finish(true)}>
            {t("Ganti draf", "Replace draft")}
          </button>
          <button
            onClick={() => {
              finish(false);
              go("create");
            }}
          >
            {t("Lanjutkan mengedit", "Continue editing")}
          </button>
          <button onClick={() => finish(false)}>{t("Batal", "Cancel")}</button>
        </Modal>
      )}
    </>
  );
}
export function Jump() {
  const [visible, set] = useState(false);
  useEffect(() => {
    const el = document.getElementById("preview")!;
    const obs = new IntersectionObserver(([e]) =>
      set(!e.isIntersecting && e.boundingClientRect.bottom <= 0),
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return visible ? (
    <button
      className="primary jump"
      onClick={() => {
        const el = document.getElementById("preview")!;
        el.focus({ preventScroll: true });
        el.scrollIntoView({ block: "start" });
      }}
    >
      <QrCode />
      {t("Lihat QR", "View QR")}
    </button>
  ) : null;
}
export class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main className="message box">
        <h1>{t("Halaman gagal dimuat", "Page unavailable")}</h1>
        <p>
          {t(
            "Periksa koneksi lalu muat ulang. Draf yang belum disimpan akan hilang.",
            "Check your connection before reloading. Unsaved drafts will be lost.",
          )}
        </p>
        <button onClick={() => location.reload()}>
          {t("Muat ulang", "Reload")}
        </button>
      </main>
    ) : (
      this.props.children
    );
  }
}
export function Privacy() {
  return (
    <>
      <div className="heading">
        <h1>{t("Privasi", "Privacy")}</h1>
      </div>
      <article className="box pile">
        <h2>{t("Pemrosesan lokal", "Local processing")}</h2>
        <p>
          {t(
            "Foto, kamera dan isi QR diproses di browser. Mulai ulang di halaman Pindai untuk melepas foto. Muat ulang untuk mengakhiri sesi dan membersihkan riwayat edit.",
            "Images, camera frames and QR content are processed in your browser. Restart Scan to release photos. Reload to end your session and clear edit history.",
          )}
        </p>
        <h2>{t("Penyimpanan", "Storage")}</h2>
        <p>
          {t(
            "Preferensi tersimpan otomatis. QR yang Anda simpan di Koleksi dapat dibaca pengguna browser ini, termasuk sandi WiFi. Hapus item melalui Koleksi atau hapus semua lewat Pengaturan. File unduhan tetap di perangkat.",
            "Preferences are saved automatically. Anyone with access to this browser can read saved codes including WiFi passwords. Delete individual entries in Library or clear all in Settings. Downloaded files remain on your device.",
          )}
        </p>
        <p>
          {t(
            "Verifikasi memeriksa kecocokan data. Tinjau alamat sebelum membuka situs luar.",
            "Verification checks data equality. Review links before visiting external sites.",
          )}
        </p>
        <button onClick={() => go("settings")}>
          {t("Pengaturan", "Settings")}
        </button>
      </article>
    </>
  );
}
