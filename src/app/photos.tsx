/* eslint-disable @next/next/no-img-element */
import { useState, useEffect } from "react";
import { ImagePlus } from "lucide-react";
import { photo, uploadFiles } from "@/lib/market";

type Slot = { existing?: string; file?: File; src: string };
export async function resolvePhotos(
  seller: string,
  slots: Slot[],
  original: string[],
) {
  const unchanged =
    slots.length === 1 &&
    original.length === 1 &&
    slots[0].existing === original[0];
  if (!unchanged && (slots.length < 2 || slots.length > 6))
    throw Error(
      "Gunakan 2–6 foto. Iklan lama boleh memakai satu foto asalnya.",
    );
  const files = slots.flatMap((s) => (s.file ? [s.file] : []));
  const uploaded = files.length ? await uploadFiles(seller, files) : [];
  let i = 0;
  return slots.map((s) => s.existing ?? uploaded[i++]);
}
export function PhotoEditor({
  original,
  onChange,
}: {
  original: string[];
  onChange: (slots: Slot[]) => void;
}) {
  const [slots, setSlots] = useState<Slot[]>(() =>
    original.map((existing) => ({ existing, src: photo(existing) })),
  );
  const [drag, setDrag] = useState(false);
  const [warn, setWarn] = useState("");
  const [urls] = useState(() => new Set<string>());
  useEffect(
    () => () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    },
    [urls],
  );
  function change(next: Slot[]) {
    for (const url of urls) {
      if (!next.some((slot) => slot.src === url)) {
        URL.revokeObjectURL(url);
        urls.delete(url);
      }
    }
    setWarn("");
    setSlots(next);
    onChange(next);
  }
  function add(files: File[]) {
    if (!files.length) return;
    if (slots.length + files.length > 6)
      return setWarn(
        "Maksimal enam foto. Hapus salah satu foto terlebih dahulu.",
      );
    if (
      files.some(
        (f) =>
          !f.size ||
          f.size > 12000000 ||
          !/^image\/(png|webp|jpeg)$/.test(f.type),
      )
    )
      return setWarn("Gunakan JPG, PNG atau WebP hingga 12 MB per foto.");
    const all = [...slots.flatMap((s) => (s.file ? [s.file] : [])), ...files];
    if (
      new Set(all.map((f) => [f.name, f.lastModified, f.size].join("-"))).size <
      all.length
    )
      return setWarn("Pilih foto berbeda.");
    change([
      ...slots,
      ...files.map((file) => {
        const src = URL.createObjectURL(file);
        urls.add(src);
        return { file, src };
      }),
    ]);
  }
  return (
    <section>
      <h3>Foto barang · {slots.length}/6</h3>
      <p>
        {original.length === 1
          ? "Foto lama boleh dipertahankan. Jika diganti, gunakan minimal dua foto."
          : "Pilih 2–6 foto. Foto pertama menjadi sampul."}
      </p>
      <div className="photo-list">
        {slots.map((s, i) => (
          <div key={s.src}>
            <img src={s.src} alt={"Foto barang " + (i + 1)} />
            {i === 0 ? (
              <strong>Sampul</strong>
            ) : (
              <button
                type="button"
                onClick={() => change([s, ...slots.filter((t) => t !== s)])}
              >
                Jadikan sampul
              </button>
            )}
            <button
              type="button"
              onClick={() => change(slots.filter((t) => t !== s))}
            >
              Hapus foto
            </button>
          </div>
        ))}
      </div>
      {slots.length < 6 && (
        <label
          className={"drop-area" + (drag ? " dragging" : "")}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            add(Array.from(e.dataTransfer.files));
          }}
        >
          <ImagePlus />
          <strong>{slots.length ? "Tambah foto" : "Pilih foto barang"}</strong>
          <small>Ketuk untuk memilih atau tarik foto ke sini</small>
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              add(Array.from(e.target.files || []));
              e.target.value = "";
            }}
          />
        </label>
      )}
      {warn && <p role="alert">{warn}</p>}
      <small>
        JPG, PNG atau WebP hingga 12 MB per foto. Foto dapat diakses publik.
        Hindari data pribadi.
      </small>
    </section>
  );
}
