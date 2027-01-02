import { inflateRawSync } from "node:zlib";

export type CellValue = string | number | boolean | Date | null;

export interface SheetData {
  name: string;
  cells: Map<string, CellValue>;
}

function readUInt16(buf: Buffer, offset: number): number {
  return buf.readUInt16LE(offset);
}

function readUInt32(buf: Buffer, offset: number): number {
  return buf.readUInt32LE(offset);
}

function findEocd(buf: Buffer): number {
  for (let i = buf.length - 22; i >= 0; i -= 1) {
    if (readUInt32(buf, i) === 0x06054b50) return i;
  }
  throw new Error("Invalid xlsx: missing zip directory");
}

function inflate(data: Buffer, method: number): Buffer {
  if (method === 0) return data;
  if (method === 8) return inflateRawSync(data);
  throw new Error(`Unsupported zip compression ${method}`);
}

export function unzipXlsx(buf: Buffer): Map<string, Buffer> {
  const eocd = findEocd(buf);
  const count = readUInt16(buf, eocd + 10);
  let offset = readUInt32(buf, eocd + 16);
  const files = new Map<string, Buffer>();

  for (let i = 0; i < count; i += 1) {
    if (readUInt32(buf, offset) !== 0x02014b50) {
      throw new Error("Invalid xlsx: bad central directory");
    }
    const method = readUInt16(buf, offset + 10);
    const compressed = readUInt32(buf, offset + 20);
    const nameLen = readUInt16(buf, offset + 28);
    const extraLen = readUInt16(buf, offset + 30);
    const commentLen = readUInt16(buf, offset + 32);
    const localOffset = readUInt32(buf, offset + 42);
    const name = buf.subarray(offset + 46, offset + 46 + nameLen).toString("utf8");
    const localNameLen = readUInt16(buf, localOffset + 26);
    const localExtraLen = readUInt16(buf, localOffset + 28);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const payload = buf.subarray(dataStart, dataStart + compressed);
    files.set(name, inflate(payload, method));
    offset += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

function decodeXml(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, code) => String.fromCharCode(parseInt(code, 16)))
    .replace(/&amp;/g, "&");
}

function textOf(xml: string, tag: string): string[] {
  const out: string[] = [];
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "g");
  let match: RegExpExecArray | null;
  while ((match = re.exec(xml))) out.push(decodeXml(match[1]));
  return out;
}

function parseSharedStrings(xml: string | undefined): string[] {
  if (!xml) return [];
  const items: string[] = [];
  const re = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(xml))) {
    items.push(textOf(match[1], "t").join(""));
  }
  return items;
}

function excelSerialToDate(serial: number): Date {
  const utc = Date.UTC(1899, 11, 30) + Math.round(serial * 86400000);
  return new Date(utc);
}

function parseSheet(xml: string, shared: string[]): Map<string, CellValue> {
  const cells = new Map<string, CellValue>();
  const re = /<c\b([^>]*)>([\s\S]*?)<\/c>|<c\b([^>]*)\/>/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(xml))) {
    const attrs = match[1] ?? match[3] ?? "";
    const body = match[2] ?? "";
    const ref = /r="([^"]+)"/.exec(attrs)?.[1];
    if (!ref) continue;
    const type = /t="([^"]+)"/.exec(attrs)?.[1] ?? "";
    if (/<f[\s>]/.test(body)) continue;
    if (type === "inlineStr") {
      cells.set(ref, textOf(body, "t").join(""));
      continue;
    }
    const raw = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body)?.[1];
    if (raw == null) continue;
    const value = decodeXml(raw);
    if (type === "s") {
      cells.set(ref, shared[Number(value)] ?? "");
    } else if (type === "b") {
      cells.set(ref, value === "1");
    } else if (type === "str" || type === "e") {
      cells.set(ref, value);
    } else {
      const num = Number(value);
      cells.set(ref, Number.isFinite(num) ? num : value);
    }
  }
  return cells;
}

function workbookSheets(files: Map<string, Buffer>): Array<{ name: string; path: string }> {
  const workbook = files.get("xl/workbook.xml")?.toString("utf8");
  const rels = files.get("xl/_rels/workbook.xml.rels")?.toString("utf8");
  if (!workbook || !rels) throw new Error("Invalid xlsx: missing workbook");
  const relMap = new Map<string, string>();
  const relRe = /<Relationship\b([^>]*)\/>/g;
  let match: RegExpExecArray | null;
  while ((match = relRe.exec(rels))) {
    const id = /Id="([^"]+)"/.exec(match[1])?.[1];
    const target = /Target="([^"]+)"/.exec(match[1])?.[1];
    if (id && target) relMap.set(id, target.replace(/^\//, "").replace(/^xl\//, "xl/"));
  }
  const sheets: Array<{ name: string; path: string }> = [];
  const sheetRe = /<sheet\b([^>]*)\/>/g;
  while ((match = sheetRe.exec(workbook))) {
    const name = /name="([^"]+)"/.exec(match[1])?.[1];
    const rid = /r:id="([^"]+)"/.exec(match[1])?.[1];
    if (!name || !rid) continue;
    const target = relMap.get(rid);
    if (!target) continue;
    const path = target.startsWith("xl/") ? target : `xl/${target}`;
    sheets.push({ name: decodeXml(name), path });
  }
  return sheets;
}

export function readXlsx(buf: Buffer): SheetData[] {
  const files = unzipXlsx(buf);
  const shared = parseSharedStrings(files.get("xl/sharedStrings.xml")?.toString("utf8"));
  return workbookSheets(files).map((sheet) => {
    const xml = files.get(sheet.path)?.toString("utf8");
    if (!xml) throw new Error(`Invalid xlsx: missing ${sheet.path}`);
    return { name: sheet.name, cells: parseSheet(xml, shared) };
  });
}

export function cell(sheet: SheetData, ref: string): CellValue {
  return sheet.cells.get(ref) ?? null;
}

export function cellString(sheet: SheetData, ref: string): string {
  const value = cell(sheet, ref);
  if (value == null) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).trim();
}

export function cellNumber(sheet: SheetData, ref: string): number | null {
  const value = cell(sheet, ref);
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

export function cellDate(sheet: SheetData, ref: string): string | null {
  const value = cell(sheet, ref);
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "number" && value > 20000 && value < 80000) {
    return excelSerialToDate(value).toISOString().slice(0, 10);
  }
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  return null;
}

export function colLetter(index: number): string {
  let n = index;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}
