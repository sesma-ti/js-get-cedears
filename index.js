// extract-cedears-pdflib.js
// Requiere: npm install axios pdf-lib

const fs = require("fs");
const axios = require("axios");
const { PDFDocument } = require("pdf-lib");

const url = "https://cdn.prod.website-files.com/6697a441a50c6b926e1972e0/6911fb2f8714ecd4234ad1ec_BYMA-CEDEARs-2025-11-07.pdf";

const BLACKLIST = new Set([
  "BYMA","CEDEAR","CEDEARS","CODIGO","CÓDIGO","EMPRESA",
  "ISIN","NOMBRE","MONEDA","PAIS","PAÍS","SECTOR","TIPO",
  "VALOR","TOTAL","PAGINA","PÁGINA","FUENTE","LISTADO","ACTUALIZADO","FECHA"
]);

const TICKER_RE = /\b[A-Z0-9]{2,6}\b/g;

async function extractTextFromPDF(buffer) {
  const pdfDoc = await PDFDocument.load(buffer);
  const pages = pdfDoc.getPages();
  let allText = "";

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const { width, height } = page.getSize();

    // obtener los "raw streams" de texto
    const contentStream = await page.getContentStream();
    console.log(contentStream)
    const raw = await contentStream.decode(); // Devuelve los comandos PDF crudos
    allText += raw.map(op => op.args ? op.args.map(a => a.toString()).join(" ") : "").join(" ") + "\n";
  }

  return allText;
}

async function main() {
  try {
    console.log("Descargando PDF...");
    const resp = await axios.get(url, { responseType: "arraybuffer" });
    const buffer = Buffer.from(resp.data);

    console.log("Extrayendo texto con pdf-lib...");
    const text = await extractTextFromPDF(buffer);

    // Algunos PDFs guardan texto con saltos erráticos → normalizamos
    const cleaned = text.replace(/\s+/g, " ");
    const matches = cleaned.match(TICKER_RE) || [];
    const filtered = matches.filter(t => !BLACKLIST.has(t) && /^[A-Z]/.test(t));
    const unique = [...new Set(filtered)];

    if (unique.length === 0) {
      console.warn("⚠️ No se encontraron códigos válidos. Es probable que el PDF esté codificado con posiciones (texto no legible).");
      fs.writeFileSync("pdf_text_preview.txt", cleaned.slice(0, 50000), "utf8");
      console.log("Guardado 'pdf_text_preview.txt' para inspección manual.");
      return;
    }

    fs.writeFileSync("cedears_codigos.csv", unique.join(","), "utf8");
    console.log(`✅ Extraídos ${unique.length} códigos BYMA.`);
    console.log(unique.join(","));
  } catch (err) {
    console.error("Error:", err.message);
  }
}

main();
