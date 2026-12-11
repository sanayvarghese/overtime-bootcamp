import fs from "node:fs";
import path from "node:path";
import QRCode from "qrcode";

async function main() {
  const count = Number(process.argv[2] || "170");
  const outDir = path.join(process.cwd(), "out");
  fs.mkdirSync(outDir, { recursive: true });

  const cards: string[] = [];
  for (let i = 1; i <= count; i++) {
    const code = `OVT26-${String(i).padStart(5, "0")}`;
    const svg = await QRCode.toString(code, {
      type: "svg",
      margin: 1,
      width: 140,
    });
    cards.push(`
      <div class="card">
        <div class="header">OVERTIME 2026 · ARTICON</div>
        <div class="qr">${svg}</div>
        <div class="code">${code}</div>
      </div>
    `);
  }

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>OVERTIME 2026 Passports (1-${count})</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 16px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
    .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; text-align: center; page-break-inside: avoid; }
    .header { font-size: 10px; font-weight: 700; letter-spacing: 0.08em; color: #475569; margin-bottom: 6px; }
    .qr { display: flex; justify-content: center; }
    .code { font-family: monospace; font-size: 13px; font-weight: 700; margin-top: 6px; color: #0f172a; }
    @media print { body { margin: 8px; } }
  </style>
</head>
<body>
  <div class="grid">${cards.join("")}</div>
</body>
</html>`;

  const outPath = path.join(outDir, "passports-print.html");
  fs.writeFileSync(outPath, html, "utf8");
  console.log(`Generated ${count} passport QR cards at ${outPath}`);
}

main();
