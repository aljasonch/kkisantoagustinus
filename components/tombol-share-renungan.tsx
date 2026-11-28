"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { toBlob } from "html-to-image";
import type { Renungan } from "@/lib/renungan";
import { formatTanggalPanjang, keParagraf } from "@/lib/renungan";

interface TombolShareRenunganProps {
  renungan: Renungan;
  className?: string;
  label?: string;
  variasi?: "utama" | "sekunder" | "minimalis";
}

type FormatRasio = "persegi" | "story";

const UKURAN_KARTU = {
  persegi: { w: 480, h: 480, tampil: 340 },
  story: { w: 360, h: 640, tampil: 300 },
} as const;

export function TombolShareRenungan({
  renungan,
  className = "",
  label = "Bagikan Renungan",
  variasi = "utama",
}: TombolShareRenunganProps) {
  const [modalBuka, setModalBuka] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setModalBuka(true)}
        className={
          className ||
          (variasi === "utama"
            ? "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-emas-tua px-5 py-2.5 font-medium text-putih shadow-sm transition-colors hover:bg-tinta focus-visible:outline-2"
            : variasi === "sekunder"
            ? "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-emas-tua bg-putih px-4 py-2 font-medium text-emas-tua shadow-sm transition-colors hover:bg-krem focus-visible:outline-2"
            : "inline-flex items-center gap-1.5 font-medium text-emas-tua hover:text-tinta hover:underline")
        }
        aria-label={`Bagikan renungan ${renungan.tanggal}`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5 shrink-0"
        >
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
          <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
        </svg>
        <span>{label}</span>
      </button>

      {modalBuka && (
        <ModalShareRenungan
          renungan={renungan}
          onTutup={() => setModalBuka(false)}
        />
      )}
    </>
  );
}

function ModalShareRenungan({
  renungan,
  onTutup,
}: {
  renungan: Renungan;
  onTutup: () => void;
}) {
  const [rasio, setRasio] = useState<FormatRasio>("persegi");
  const [sedangMemproses, setSedangMemproses] = useState(false);
  const [statusTersalin, setStatusTersalin] = useState<string | null>(null);
  const [lebarWadah, setLebarWadah] = useState<number>(Infinity);
  const bisaBagikanWeb = typeof navigator !== "undefined" && !!navigator.share;
  const previewRef = useRef<HTMLDivElement | null>(null);
  const wadahRef = useRef<HTMLDivElement | null>(null);

  const tanggalPanjang = formatTanggalPanjang(renungan.tanggal);
  const judulRenungan = renungan.judul || renungan.referensiAyat || "Renungan Harian";
  const paragrafUtama = keParagraf(renungan.isiRenungan)[0] || "";
  const jenisKutipan = renungan.ayat
    ? "ayat"
    : renungan.kutipanFaustina
    ? "faustina"
    : "paragraf";
  const teksKutipan = (
    renungan.ayat ||
    renungan.kutipanFaustina ||
    paragrafUtama
  ).trim();
  const { w, h, tampil } = UKURAN_KARTU[rasio];
  const skala = Math.min(tampil, lebarWadah) / w;
  const kelasKutipan =
    rasio === "story"
      ? teksKutipan.length > 450
        ? "text-xs line-clamp-15"
        : teksKutipan.length > 260
        ? "text-sm line-clamp-12"
        : "text-base line-clamp-10"
      : teksKutipan.length > 240
      ? "text-xs line-clamp-6"
      : teksKutipan.length > 120
      ? "text-sm line-clamp-5"
      : "text-base line-clamp-4";

  useEffect(() => {
    const el = wadahRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width > 0) {
        setLebarWadah(entry.contentRect.width);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Kunci scroll saat modal terbuka & tutup via ESC
  useEffect(() => {
    document.body.style.overflow = "hidden";
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onTutup();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onTutup]);

  // Snapshot pratinjau HTML menjadi gambar 1080px lebar tanpa ikut terskala preview
  const buatGambarCanvas = useCallback(async (): Promise<Blob | null> => {
    const node = previewRef.current;
    if (!node) return null;
    if (typeof document !== "undefined" && document.fonts?.ready) {
      await document.fonts.ready;
    }
    return toBlob(node, {
      pixelRatio: 1080 / w,
      width: w,
      height: h,
      cacheBust: true,
    });
  }, [w, h]);

  // Aksi Unduh Gambar
  async function unduhGambar() {
    setSedangMemproses(true);
    try {
      const blob = await buatGambarCanvas();
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `renungan-kki-${renungan.tanggal}-${rasio}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      tampilPesan("Gambar berhasil diunduh!");
    } catch (e) {
      console.error(e);
      tampilPesan("Gagal mengunduh gambar.");
    } finally {
      setSedangMemproses(false);
    }
  }

  // Aksi Web Share API
  async function bagikanGambarWeb() {
    setSedangMemproses(true);
    try {
      const blob = await buatGambarCanvas();
      if (!blob) return;
      const file = new File([blob], `renungan-kki-${renungan.tanggal}.png`, {
        type: "image/png",
      });

      const url = window.location.href;
      const shareData: ShareData = {
        title: `Renungan ${tanggalPanjang}`,
        text: `Renungan Harian KKI Paroki Karawaci: "${judulRenungan}"`,
        url: url,
      };

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          ...shareData,
          files: [file],
        });
      } else {
        await navigator.share(shareData);
      }
      tampilPesan("Berhasil dibagikan!");
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        console.error(err);
      }
    } finally {
      setSedangMemproses(false);
    }
  }

  // Aksi Bagikan via WhatsApp
  function bagikanWhatsApp() {
    const url = window.location.href;
    let teks = `*Renungan Harian KKI Paroki Karawaci*\n`;
    teks += `📅 *${tanggalPanjang}*\n`;
    teks += `📖 *${judulRenungan}*\n\n`;

    if (renungan.ayat) {
      teks += `_"${renungan.ayat}"_\n`;
      if (renungan.referensiAyat) teks += `— *${renungan.referensiAyat}*\n\n`;
    }

    if (paragrafUtama) {
      const cuplikan =
        paragrafUtama.length > 300
          ? `${paragrafUtama.slice(0, 300)}...`
          : paragrafUtama;
      teks += `${cuplikan}\n\n`;
    }

    teks += `*Yesus, Engkau Andalanku*\n`;
    teks += `Baca selengkapnya di: ${url}`;

    const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(teks)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  }

  // Aksi Salin Tautan
  async function salinTautan() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      tampilPesan("Tautan berhasil disalin!");
    } catch {
      tampilPesan("Gagal menyalin tautan.");
    }
  }

  // Aksi Salin Teks Renungan
  async function salinTeks() {
    let teks = `Renungan Harian Komunitas Kerahiman Ilahi Paroki Karawaci\n`;
    teks += `${tanggalPanjang}\n\n`;
    teks += `*${judulRenungan}*\n\n`;
    if (renungan.ayat) {
      const ref = renungan.referensiAyat ? ` (*${renungan.referensiAyat}*)` : "";
      teks += `_"${renungan.ayat}"${ref}_\n\n`;
    }

    if (renungan.kutipanFaustina) {
      const noFaustina = renungan.noKutipanFaustina
        ? ` No. ${renungan.noKutipanFaustina}`
        : "";
      teks += `*Buku Harian Santa Faustina${noFaustina}*\n`;
      teks += `_"${renungan.kutipanFaustina}"_\n\n`;
    }
    teks += `${renungan.isiRenungan}\n\n`;
    if (renungan.doaPenutup) {
      teks += `Doa Penutup:\n${renungan.doaPenutup}\nAmin.\n\n`;
    }
    teks += `"Yesus, Engkau Andalanku"\n${window.location.href}`;

    try {
      await navigator.clipboard.writeText(teks);
      tampilPesan("Teks renungan berhasil disalin!");
    } catch {
      tampilPesan("Gagal menyalin teks.");
    }
  }

  function tampilPesan(msg: string) {
    setStatusTersalin(msg);
    setTimeout(() => setStatusTersalin(null), 3000);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-tinta/60 p-4 backdrop-blur-xs">
      <div className="relative my-8 w-full max-w-2xl rounded-2xl border border-krem-tua bg-putih shadow-2xl transition-all">
        {/* Header Modal */}
        <div className="flex items-center justify-between border-b border-krem-tua px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="relative h-9 w-7 shrink-0">
              <Image
                src="/logo_kki.png"
                alt="Logo KKI"
                fill
                sizes="36px"
                className="object-contain"
              />
            </div>
            <div>
              <h3 className="font-display text-xl font-bold text-tinta">
                Bagikan Renungan
              </h3>
              <p className="text-xs text-abu">
                Komunitas Kerahiman Ilahi Paroki Karawaci
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onTutup}
            className="rounded-lg p-2 text-abu hover:bg-krem hover:text-tinta focus:outline-none"
            aria-label="Tutup modal"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Isi Modal */}
        <div className="max-h-[75vh] overflow-y-auto px-4 sm:px-6 py-5">
          {/* Pilihan Rasio Pratinjau */}
          <div className="mb-4 flex items-center justify-between">
            <span className="text-sm font-medium text-tinta-muda">
              Format Gambar Kartu:
            </span>
            <div className="inline-flex rounded-lg border border-krem-tua bg-krem p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setRasio("persegi")}
                className={`rounded-md px-3 py-1.5 transition-colors ${
                  rasio === "persegi"
                    ? "bg-putih text-emas-tua shadow-xs font-semibold"
                    : "text-abu hover:text-tinta"
                }`}
              >
                Persegi (1:1)
              </button>
              <button
                type="button"
                onClick={() => setRasio("story")}
                className={`rounded-md px-3 py-1.5 transition-colors ${
                  rasio === "story"
                    ? "bg-putih text-emas-tua shadow-xs font-semibold"
                    : "text-abu hover:text-tinta"
                }`}
              >
                Story (9:16)
              </button>
            </div>
          </div>

          {/* Pratinjau Kartu Visual — skala CSS hanya di pembungkus luar agar previewRef diekspor penuh 1080px */}
          <div
            ref={wadahRef}
            className="flex justify-center bg-tinta/5 p-2 sm:p-4 rounded-xl overflow-hidden"
          >
            <div className="shrink-0" style={{ width: w * skala, height: h * skala }}>
                <div
                  style={{
                    width: w,
                    height: h,
                    transform: `scale(${skala})`,
                    transformOrigin: "top left",
                  }}
                >
                  <div
                    ref={previewRef}
                    style={{ width: w, height: h }}
                    className="relative flex shrink-0 flex-col overflow-hidden rounded-xl border-2 border-emas-muda bg-krem p-6 text-center leading-snug shadow-md"
                  >
                    {/* Bingkai Dalam */}
                    <div className="pointer-events-none absolute inset-2 rounded-lg border border-emas-tua/40" />

                    {/* Logo & Header */}
                    <div className="flex shrink-0 flex-col items-center">
                      <div className="relative mb-2 h-16 w-14">
                        <Image
                          src="/logo_kki.png"
                          alt="Logo KKI"
                          fill
                          sizes="56px"
                          className="object-contain"
                        />
                      </div>
                      <p className="font-display text-sm font-bold tracking-wider text-emas-tua uppercase">
                        Komunitas Kerahiman Ilahi
                      </p>
                      <p className="text-xs text-abu">
                        Paroki Karawaci · Gereja Santo Agustinus
                      </p>
                      <div className="my-2 h-[1px] w-24 bg-emas" />
                      <p className="text-sm italic text-abu">{tanggalPanjang}</p>
                    </div>

                    {/* Teks Judul & Ayat/Kutipan — flex-1 min-h-0 agar bisa menyusut dan menyisakan ruang footer */}
                    <div
                      className={`flex min-h-0 flex-1 flex-col py-2 ${
                        rasio === "story" ? "justify-start" : "justify-center"
                      }`}
                    >
                      <h4 className="shrink-0 font-display text-xl font-bold text-tinta line-clamp-3">
                        {judulRenungan}
                      </h4>
                      {teksKutipan && (
                        <div
                          className={`mt-2 flex min-h-0 flex-col rounded-lg p-3 ${
                            jenisKutipan === "faustina"
                              ? "bg-tinta text-krem"
                              : jenisKutipan === "ayat"
                              ? "bg-krem-tua/70 italic text-tinta-muda"
                              : "bg-krem-tua/70 text-tinta-muda"
                          }`}
                        >
                          <p className={`whitespace-pre-line ${kelasKutipan}`}>
                            &ldquo;{teksKutipan}&rdquo;
                          </p>
                          {jenisKutipan === "ayat" && renungan.referensiAyat && (
                            <p className="mt-1 shrink-0 font-sans text-xs font-semibold text-merah not-italic">
                              {renungan.referensiAyat}
                            </p>
                          )}
                          {jenisKutipan === "faustina" && (
                            <p className="mt-1 shrink-0 text-xs uppercase text-emas-muda">
                              Buku Harian Santa Faustina
                              {renungan.noKutipanFaustina
                                ? ` No. ${renungan.noKutipanFaustina}`
                                : ""}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Footer Semboyan */}
                    <div className="shrink-0 pt-2 border-t border-emas-muda/60">
                      <p className="font-display text-sm font-bold italic text-merah">
                        &ldquo;Yesus, Engkau Andalanku&rdquo;
                      </p>
                    </div>
                  </div>
                </div>
              </div>
          </div>

          {/* Toast Notification Status */}
          {statusTersalin && (
            <div className="mt-3 rounded-lg bg-emas-tua p-2.5 text-center text-xs font-medium text-putih animate-fade-in">
              {statusTersalin}
            </div>
          )}

          {/* Opsi Tindakan Share */}
          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={unduhGambar}
              disabled={sedangMemproses}
              className="flex items-center justify-center gap-2 rounded-xl bg-emas-tua px-4 py-3 font-medium text-putih shadow-sm hover:bg-tinta focus:outline-none disabled:opacity-50"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              <span>{sedangMemproses ? "Membuat..." : "Unduh Gambar (.png)"}</span>
            </button>

            {bisaBagikanWeb && (
              <button
                type="button"
                onClick={bagikanGambarWeb}
                disabled={sedangMemproses}
                className="flex items-center justify-center gap-2 rounded-xl bg-merah px-4 py-3 font-medium text-putih shadow-sm hover:opacity-90 focus:outline-none disabled:opacity-50"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="18" cy="5" r="3" />
                  <circle cx="6" cy="12" r="3" />
                  <circle cx="18" cy="19" r="3" />
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                  <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                </svg>
                <span>Bagikan Gambar / Web</span>
              </button>
            )}

            <button
              type="button"
              onClick={bagikanWhatsApp}
              className="flex items-center justify-center gap-2 rounded-xl border border-emerald-600 bg-emerald-50 px-4 py-3 font-medium text-emerald-800 hover:bg-emerald-100 focus:outline-none"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5 fill-emerald-600"
              >
                <path d="M12.012 2c-5.506 0-9.989 4.478-9.99 9.984 0 1.761.459 3.479 1.332 5.001l-1.417 5.176 5.297-1.389c1.474.803 3.137 1.226 4.773 1.227h.004c5.505 0 9.988-4.478 9.989-9.984 0-2.667-1.037-5.176-2.922-7.062-1.885-1.885-4.394-2.922-7.066-2.922zm5.823 14.161c-.247.692-1.437 1.325-1.986 1.389-.517.06-1.189.096-3.418-.83-2.846-1.183-4.667-4.083-4.81-4.272-.142-.189-1.151-1.533-1.151-2.924 0-1.391.73-2.072.987-2.352.257-.281.56-.351.747-.351.188 0 .375.002.537.009.172.007.404-.065.632.483.235.568.795 1.942.865 2.083.07.142.117.308.023.497-.094.189-.141.307-.282.473-.142.166-.299.371-.427.498-.142.142-.29.297-.125.58.166.282.735 1.212 1.577 1.961 1.084.965 1.998 1.265 2.28 1.407.282.142.447.119.611-.071.165-.189.704-.82.892-1.102.188-.282.376-.235.633-.142.257.094 1.642.774 1.923.914.282.142.47.212.54.33.07.118.07.683-.177 1.375z" />
              </svg>
              <span>Bagikan ke WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={salinTautan}
              className="flex items-center justify-center gap-2 rounded-xl border border-krem-tua bg-krem px-4 py-3 font-medium text-tinta hover:bg-krem-tua focus:outline-none"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
              <span>Salin Tautan</span>
            </button>

            <button
              type="button"
              onClick={salinTeks}
              className="flex items-center justify-center gap-2 rounded-xl border border-krem-tua bg-krem px-4 py-3 font-medium text-tinta hover:bg-krem-tua focus:outline-none sm:col-span-2"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              <span>Salin Teks Renungan Lengkap</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
