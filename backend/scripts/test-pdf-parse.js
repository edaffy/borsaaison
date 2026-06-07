import { PDFParse } from 'pdf-parse';

const url = 'https://disclosures-clerk.house.gov/public_disc/ptr-pdfs/2026/20034201.pdf';
const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
const buf = Buffer.from(await res.arrayBuffer());
const parser = new PDFParse({ data: buf });
const text = await parser.getText();
console.log(text.text?.slice?.(0, 2500) || text);
await parser.destroy();
