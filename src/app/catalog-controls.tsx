/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  MapPin,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import areas from "@/lib/areas.json";
import { priceIssue } from "@/lib/catalog";
import { photo, quality, rupiah, type Post } from "@/lib/market";

export function CatalogSearch({
  query,
  area,
  wanted,
  results,
  onQuery,
  onArea,
  onSubmit,
  onPick,
}: {
  query: string;
  area: string;
  wanted: boolean;
  results: Post[];
  onQuery: (value: string) => void;
  onArea: (value: string) => void;
  onSubmit: () => void;
  onPick: (item: Post) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [suggesting, suggest] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const matches = query.trim() ? results.slice(0, 3) : [];
  const open = suggesting && matches.length > 0;
  const selected = open ? matches[highlight] : undefined;
  useEffect(() => {
    if (selected)
      document
        .getElementById("match-" + highlight)
        ?.scrollIntoView({ block: "nearest" });
  }, [selected, highlight]);
  function close() {
    suggest(false);
    setHighlight(-1);
  }
  function pick(item: Post) {
    close();
    input.current?.blur();
    onPick(item);
  }
  return (
    <form
      className="catalog-search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (selected) return pick(selected);
        close();
        input.current?.blur();
        onSubmit();
      }}
    >
      <button aria-label="Jalankan pencarian">
        <Search />
      </button>
      <input
        ref={input}
        role="combobox"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        aria-label="Cari"
        aria-autocomplete="list"
        aria-controls={open ? "search-matches" : undefined}
        aria-expanded={open}
        aria-activedescendant={selected ? "match-" + highlight : undefined}
        placeholder={wanted ? "Cari permintaan" : "Cari barang, penjual…"}
        maxLength={160}
        value={query}
        onFocus={() => suggest(true)}
        onClick={() => suggest(true)}
        onBlur={close}
        onChange={(e) => {
          setHighlight(-1);
          suggest(true);
          onQuery(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape") close();
          if (
            matches.length &&
            (e.key === "ArrowDown" || e.key === "ArrowUp")
          ) {
            e.preventDefault();
            suggest(true);
            const next =
              e.key === "ArrowDown"
                ? highlight + 1
                : highlight <= 0
                  ? matches.length - 1
                  : highlight - 1;
            setHighlight(next % matches.length);
          }
        }}
      />
      {query && (
        <button
          type="button"
          className="clear-search"
          aria-label="Kosongkan pencarian"
          onClick={() => {
            onQuery("");
            setHighlight(-1);
            input.current?.focus();
          }}
        >
          <X />
        </button>
      )}
      <label className="location-choice">
        <MapPin />
        <span>{area || "Banyumas"}</span>
        <ChevronDown />
        <select
          aria-label="Lokasi pencarian"
          value={area}
          onChange={(e) => onArea(e.target.value)}
        >
          <option value="">Semua Banyumas</option>
          {areas.map((place) => (
            <option key={place}>{place}</option>
          ))}
        </select>
      </label>
      {open && (
        <div className="search-preview" onMouseDown={(e) => e.preventDefault()}>
          <div className="preview-heading">
            {wanted ? "Permintaan" : "Barang"} yang cocok{" "}
            <span>{results.length} hasil</span>
          </div>
          <ul role="listbox" id="search-matches" aria-label="Hasil pencarian">
            {matches.map((item, i) => (
              <li
                key={item.id}
                id={"match-" + i}
                role="option"
                aria-selected={item === selected}
                onClick={() => pick(item)}
              >
                <img src={photo(item.photos[0])} alt="" />
                <div>
                  <strong>{item.title}</strong>
                  <small>{item.area}</small>
                </div>
                <b>{item.price ? rupiah(item.price) : "Gratis"}</b>
                <ArrowUpRight size={17} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}

export type Selection = {
  area: string;
  grade: string;
  floor: string;
  ceiling: string;
};
const ranges = [
  ["Sampai 100 rb", "", "100000"],
  ["100–500 rb", "100000", "500000"],
  ["Mulai 500 rb", "500000", ""],
];

// Preserve the user's typing and only normalize prices for validation and results.
function priceDigits(input: string) {
  const value = input.trim().replace(/^Rp\s*/i, "");
  return /^\d{1,3}(\.\d{3})+$/.test(value) ? value.replaceAll(".", "") : value;
}

export function CatalogFilters({
  initial,
  count,
  apply,
  dismiss,
}: {
  initial: Selection;
  count: (choice: Selection) => number;
  apply: (choice: Selection) => void;
  dismiss: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, change] = useState(initial);
  const { area, grade } = draft;
  const floor = priceDigits(draft.floor);
  const ceiling = priceDigits(draft.ceiling);
  const choice = { area, grade, floor, ceiling };
  const issue = [floor, ceiling].some((value) => /\D/.test(value))
    ? "Gunakan rupiah bulat mulai dari nol."
    : priceIssue(floor, ceiling);
  const total = issue ? 0 : count(choice);
  useEffect(() => {
    const el = dialog.current!;
    const trigger = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      id="filters"
      className="filter-panel"
      aria-labelledby="filter-heading"
      ref={dialog}
      onCancel={dismiss}
      onClick={(e) => {
        if (e.target === dialog.current) dismiss();
      }}
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!issue) apply(choice);
        }}
      >
        <div className="filter-title">
          <h2 id="filter-heading">
            <SlidersHorizontal size={20} />
            Filter katalog
          </h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Tutup filter"
            onClick={dismiss}
          >
            <X />
          </button>
        </div>
        <div className="filter-body">
          <label>
            Kecamatan
            <select
              value={area}
              onChange={(e) => change({ ...draft, area: e.target.value })}
            >
              <option value="">Semua kecamatan</option>
              {areas.map((place) => (
                <option key={place}>{place}</option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend>Kondisi barang</legend>
            <div className="choices">
              {quality.map((value) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={grade === value}
                  onClick={() =>
                    change({ ...draft, grade: grade === value ? "" : value })
                  }
                >
                  {value}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Rentang harga</legend>
            <div className="price-pair">
              {(["floor", "ceiling"] as const).map((key) => (
                <label key={key}>
                  Rp
                  <input
                    type="text"
                    maxLength={24}
                    inputMode="numeric"
                    aria-label={
                      key === "floor" ? "Harga minimum" : "Harga maksimum"
                    }
                    placeholder={key === "floor" ? "Minimum" : "Maksimum"}
                    aria-invalid={!!issue}
                    aria-describedby={issue ? "price-error" : undefined}
                    value={draft[key]}
                    onChange={(e) =>
                      change({ ...draft, [key]: e.target.value })
                    }
                  />
                </label>
              ))}
            </div>
            {issue ? (
              <small role="alert" id="price-error">
                {issue}
              </small>
            ) : (
              (floor || ceiling) && (
                <small>
                  {rupiah(+floor)} –{" "}
                  {ceiling ? rupiah(+ceiling) : "Tanpa batas"}
                </small>
              )
            )}
            <div className="choices">
              {ranges.map(([label, low, high]) => {
                const active = low === floor && high === ceiling;
                return (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      change({
                        ...draft,
                        floor: active ? "" : low,
                        ceiling: active ? "" : high,
                      })
                    }
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>
        <div className="filter-actions">
          <button
            type="button"
            onClick={() =>
              change({ area: "", grade: "", floor: "", ceiling: "" })
            }
          >
            Reset filter
          </button>
          <button className="primary" disabled={!!issue}>
            Lihat hasil
            {!issue && <span aria-live="polite">{total}</span>}
          </button>
        </div>
      </form>
    </dialog>
  );
}
