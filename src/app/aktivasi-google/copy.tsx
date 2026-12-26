"use client";

import { useState } from "react";

export default function Copy({ name, value }: { name: string; value: string }) {
  const [status, setStatus] = useState("Salin");
  return (
    <div style={{ marginBlock: 16 }}>
      <strong>{name}</strong>
      <div
        className="line"
        style={{
          background: "#fcf6f7",
          padding: 12,
          borderRadius: 12,
          flexWrap: "wrap",
          marginTop: 6,
        }}
      >
        <code style={{ fontSize: 14, userSelect: "all" }}>{value}</code>
        <button
          aria-label={"Salin " + name}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setStatus("Tersalin");
            } catch {
              setStatus("Pilih teks dan salin manual");
            }
            setTimeout(() => setStatus("Salin"), 3000);
          }}
        >
          <span aria-live="polite">{status}</span>
        </button>
      </div>
    </div>
  );
}
