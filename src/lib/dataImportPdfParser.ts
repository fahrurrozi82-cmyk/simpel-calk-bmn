import {
  buildChangesPreview,
  LO_CAT_MAP,
  NERACA_CAT_MAP,
  normalizeTextKey,
  parseIndonesianNumber,
  type CsvImportHint,
  type ImportParseResult,
  type ImportSectionId,
  type ImportTargetScope,
} from './dataImport.ts';
import type {
  BmnAsetLainnyaData,
  BmnAsetTetapBidangRow,
  BmnPersediaanMutasiRow,
  BmnPspPengelolaanData,
  BmnRekonsiliasiRow,
  BmnRingkasanRow,
  LoValues,
  LpeData,
  LraData,
  NeracaValues,
  ReportWorkspaceData,
} from './types.ts';

export interface PdfTextItemInput {
  x: number;
  y: number;
  str: string;
  width?: number;
}

export interface PdfPageLines {
  pageNumber: number;
  rows: string[][];
}

type PdfSectionContext =
  | 'unknown'
  | 'toc_skip'
  | 'narrative_skip'
  | 'lra'
  | 'neraca'
  | 'lo'
  | 'lpe'
  | 'bmn_ringkasan'
  | 'bmn_persediaan'
  | 'bmn_persediaan_t3'
  | 'bmn_aset_tetap'
  | 'bmn_rekonsiliasi'
  | 'bmn_psp';

interface ValueToken {
  value: number;
  isDash: boolean;
  isPercent: boolean;
  raw: string;
}

/**
 * Groups raw PDF text items (x, y, str, width) into ordered table rows and column cells.
 */
export function groupPdfItemsIntoRows(items: PdfTextItemInput[]): string[][] {
  const valid = items.filter((item) => item.str && item.str.trim().length > 0);
  if (valid.length === 0) return [];

  const sortedByY = [...valid].sort((a, b) => b.y - a.y || a.x - b.x);
  const yGroups: Array<{ anchorY: number; items: PdfTextItemInput[] }> = [];

  for (const item of sortedByY) {
    const lastGroup = yGroups[yGroups.length - 1];
    if (lastGroup && Math.abs(item.y - lastGroup.anchorY) <= 4.5) {
      lastGroup.items.push(item);
    } else {
      yGroups.push({ anchorY: item.y, items: [item] });
    }
  }

  const rows: string[][] = [];
  for (const group of yGroups) {
    const lineItems = [...group.items].sort((a, b) => a.x - b.x);
    const cells: string[] = [];
    let currentText = '';
    let prevEndX = -Infinity;

    for (const item of lineItems) {
      const text = item.str.trim();
      if (!text) continue;

      if (currentText === '') {
        currentText = text;
        prevEndX = item.x + (item.width ?? text.length * 4.5);
        continue;
      }

      const gap = item.x - prevEndX;
      if (gap > 7) {
        cells.push(currentText);
        currentText = text;
      } else {
        currentText = `${currentText} ${text}`;
      }
      prevEndX = Math.max(prevEndX, item.x + (item.width ?? text.length * 4.5));
    }

    if (currentText) {
      cells.push(currentText);
    }

    if (cells.length > 0) {
      rows.push(splitCombinedNumberCells(cells));
    }
  }

  return rows;
}

function splitCombinedNumberCells(cells: string[]): string[] {
  const result: string[] = [];
  for (const cell of cells) {
    const trimmed = cell.trim();
    if (!trimmed) continue;

    // Split merged Rupiah amounts like "Rp195,400,051,994 Rp195.857.158.194,"
    // or space-separated big numbers in one cell while keeping "Rp 4.033.834" intact.
    if (/rp\.?\s*[\d.,]+.*\s+rp\.?\s*[\d.,]+/i.test(trimmed)) {
      const parts = trimmed.split(/\s+(?=rp)/i);
      for (const p of parts) {
        if (p.trim()) result.push(p.trim());
      }
      continue;
    }

    result.push(trimmed);
  }
  return result;
}

function parseCellValueToken(rawCell: string): ValueToken | null {
  const trimmed = rawCell.trim();
  if (!trimmed) return null;

  if (trimmed === '-' || trimmed === '–' || trimmed === '—' || trimmed === '(0)') {
    return { value: 0, isDash: true, isPercent: false, raw: trimmed };
  }

  if (/^(?:rp\.?|#value!|#ref!|#n\/a)$/i.test(trimmed)) {
    return null;
  }

  if (trimmed.endsWith('%')) {
    const pct = parseIndonesianNumber(trimmed.slice(0, -1));
    if (pct !== null) {
      return { value: pct, isDash: false, isPercent: true, raw: trimmed };
    }
  }

  // Standalone small decimal percentage such as "72,53" or "0,00" or "99,94"
  if (/^\d{1,3},\d{1,2}$/.test(trimmed)) {
    const num = parseIndonesianNumber(trimmed);
    if (num !== null) {
      return { value: num, isDash: false, isPercent: true, raw: trimmed };
    }
  }

  const num = parseIndonesianNumber(trimmed);
  if (num !== null) {
    return { value: num, isDash: false, isPercent: false, raw: trimmed };
  }

  return null;
}

function extractValueTokensFromRow(cells: string[], startIndex = 0): ValueToken[] {
  const tokens: ValueToken[] = [];
  for (let i = startIndex; i < cells.length; i++) {
    const tok = parseCellValueToken(cells[i]);
    if (tok) {
      tokens.push(tok);
    }
  }
  return tokens;
}

function extractRowText(cells: string[]): string {
  return cells
    .filter((c) => {
      const trimmed = c.trim();
      if (!trimmed || trimmed === '-' || trimmed === '–' || trimmed === '—') return false;
      if (/^rp\.?$/i.test(trimmed)) return false;
      if (parseCellValueToken(trimmed) !== null) return false;
      return true;
    })
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectPageOrLineContext(
  pageRows: string[][],
  prevContext: PdfSectionContext,
): PdfSectionContext {
  const topLines = pageRows.slice(0, 12).map((r) => normalizeTextKey(r.join(' '))).join(' | ');
  const fullPage = pageRows.map((r) => normalizeTextKey(r.join(' '))).join(' | ');

  if (
    topLines.includes('daftar isi') ||
    topLines.includes('daftar tabel') ||
    topLines.includes('daftar gambar')
  ) {
    return 'toc_skip';
  }

  if (
    topLines.includes('ringkasan laporan keuangan') ||
    topLines.includes('kata pengantar') ||
    topLines.includes('pernyataan tanggung jawab')
  ) {
    return 'narrative_skip';
  }

  if (
    topLines.includes('i. laporan realisasi anggaran') ||
    (topLines.includes('laporan realisasi anggaran') && (fullPage.includes('b.1') || fullPage.includes('anggaran')))
  ) {
    return 'lra';
  }

  if (
    topLines.includes('ii. neraca') ||
    (topLines.includes('neraca') && (fullPage.includes('c.1') || fullPage.includes('aset lancar')))
  ) {
    return 'neraca';
  }

  if (
    topLines.includes('iii. laporan operasional') ||
    (topLines.includes('laporan operasional') && (fullPage.includes('d.1') || fullPage.includes('beban pegawai')))
  ) {
    return 'lo';
  }

  if (
    topLines.includes('iv. laporan perubahan ekuitas') ||
    (topLines.includes('laporan perubahan ekuitas') && (fullPage.includes('e.1') || fullPage.includes('ekuitas awal')))
  ) {
    return 'lpe';
  }

  if (
    fullPage.includes('tabel 65') ||
    (fullPage.includes('laporan barang') && fullPage.includes('laporan keuangan'))
  ) {
    return 'bmn_rekonsiliasi';
  }

  if (
    fullPage.includes('tabel 1.') ||
    fullPage.includes('tabel 63.') ||
    fullPage.includes('ringkasan & mutasi persediaan') ||
    (fullPage.includes('kode') && fullPage.includes('uraian akun bmn'))
  ) {
    return 'bmn_ringkasan';
  }

  if (fullPage.includes('tabel 2.') || fullPage.includes('rincian mutasi persediaan (sakti')) {
    return 'bmn_persediaan';
  }

  if (fullPage.includes('tabel 3.') && fullPage.includes('jenis transaksi')) {
    return 'bmn_persediaan_t3';
  }

  if (fullPage.includes('aset tetap per bidang') || (fullPage.includes('kode bidang') && fullPage.includes('nilai bruto'))) {
    return 'bmn_aset_tetap';
  }

  if (fullPage.includes('tabel 67') || fullPage.includes('penetapan status penggunaan bmn')) {
    return 'bmn_psp';
  }

  if (prevContext === 'toc_skip' || prevContext === 'narrative_skip') {
    return prevContext;
  }

  return prevContext;
}

function findInlineSectionSwitch(lineText: string, currentCtx: PdfSectionContext): PdfSectionContext {
  const lower = normalizeTextKey(lineText);

  if (lower.includes('tabel 65') || (lower.includes('laporan barang') && lower.includes('laporan keuangan') && !lower.includes('catatan atas'))) {
    return 'bmn_rekonsiliasi';
  }
  if (lower.includes('tabel 1.') || lower.includes('tabel 63.') || lower.includes('laporan barang milik negara (lbmn) — ringkasan')) {
    return 'bmn_ringkasan';
  }
  if (lower.includes('tabel 2.') || lower.includes('rincian mutasi persediaan (sakti')) {
    return 'bmn_persediaan';
  }
  if (lower.includes('tabel 3.') && lower.includes('transaksi')) {
    return 'bmn_persediaan_t3';
  }
  if (lower.includes('aset tetap per bidang')) {
    return 'bmn_aset_tetap';
  }
  if (lower.includes('tabel 67') || lower.includes('penetapan status penggunaan bmn')) {
    return 'bmn_psp';
  }
  if (lower.includes('i. laporan realisasi anggaran')) {
    return 'lra';
  }
  if (lower.includes('ii. neraca')) {
    return 'neraca';
  }
  if (lower.includes('iii. laporan operasional')) {
    return 'lo';
  }
  if (lower.includes('iv. laporan perubahan ekuitas')) {
    return 'lpe';
  }
  if (lower.includes('v. catatan atas laporan keuangan') || lower.includes('a. penjelasan umum')) {
    return 'narrative_skip';
  }
  if (lower.includes('riwayat revisi dipa')) {
    return 'narrative_skip';
  }
  return currentCtx;
}

function findCatCodeInRow(cells: string[]): string {
  for (const cell of cells) {
    const clean = cell.trim().toUpperCase();
    if (/^[BCDE]\.\d+(?:\.\d+|[A-B])?(?:-\d+)?$/.test(clean)) {
      return clean;
    }
  }
  return '';
}

function findAccountCodeInRow(cells: string[]): string {
  for (const cell of cells) {
    const clean = cell.trim().toUpperCase();
    if (/^(?:1171|1311|1321|1331|1341|134111|134112|34112|134113|1351|1361|1621|166112|1661|1321-EK|117111|117114|137)$/.test(clean)) {
      return clean === '34112' ? '134112' : clean;
    }
  }
  return '';
}

function getNumericSliceAfterLabel(cells: string[]): ValueToken[] {
  // Find first cell that is a label/uraian/cat/kode, then extract value tokens after the last label cell
  // before values begin (ignoring leading row numbers like "1", "2").
  let lastTextIdx = -1;
  for (let i = 0; i < cells.length; i++) {
    const trimmed = cells[i].trim();
    if (!trimmed) continue;
    const isCat = /^[BCDE]\.\d+(?:\.\d+|[A-B])?(?:-\d+)?$/i.test(trimmed);
    const isCode = /^(?:1171|1311|1321|1331|1341|134111|134112|34112|134113|1351|1361|1621|166112|1661|1321-EK|117111|117114|137|\d\.\d{2}(?:[-&]\s*\d\.\d{2})?)$/i.test(trimmed);
    const tok = parseCellValueToken(trimmed);
    if (isCat || isCode || (tok === null && !/^rp\.?$/i.test(trimmed))) {
      lastTextIdx = i;
    }
  }
  return extractValueTokensFromRow(cells, Math.max(0, lastTextIdx + 1));
}

function parseLraPdfLine(cells: string[], lraPatch: Partial<LraData>): boolean {
  const cat = findCatCodeInRow(cells);
  const text = extractRowText(cells).toLowerCase();
  if (!cat && !text) return false;
  if (text.includes('jumlah ') || text.includes('surplus') || text === 'pendapatan' || text === 'belanja') {
    return false;
  }

  const tokens = getNumericSliceAfterLabel(cells);
  if (tokens.length === 0) return false;

  // Separate non-percent Rupiah columns from % column
  const rupiahVals: number[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    // Skip % column (either explicit %, decimal like 72,53, or index 2 when 4 tokens)
    if (t.isPercent) continue;
    if (tokens.length >= 4 && i === 2 && t.value >= 0 && t.value <= 200) continue;
    rupiahVals.push(t.value);
  }
  if (rupiahVals.length === 0) return false;

  const angg = rupiahVals[0];
  const real = rupiahVals.length >= 2 ? rupiahVals[1] : undefined;
  const prev = rupiahVals.length >= 3 ? rupiahVals[2] : undefined;

  if (cat === 'B.1' || text.includes('penerimaan negara bukan pajak') || text.includes('pnbp')) {
    if (angg !== undefined) lraPatch.pnbpAnggaran = angg;
    if (real !== undefined) lraPatch.pnbpRealisasi = real;
    if (prev !== undefined) lraPatch.pnbpPrevRealisasi = prev;
    return true;
  }
  if (cat === 'B.3' || text.includes('belanja pegawai') || text.includes('(51)')) {
    if (angg !== undefined) lraPatch.pegawaiAnggaran = angg;
    if (real !== undefined) lraPatch.pegawaiRealisasi = real;
    if (prev !== undefined) lraPatch.pegawaiPrevRealisasi = prev;
    return true;
  }
  if (cat === 'B.4' || text.includes('belanja barang') || text.includes('(52)')) {
    if (angg !== undefined) lraPatch.barangAnggaran = angg;
    if (real !== undefined) lraPatch.barangRealisasi = real;
    if (prev !== undefined) lraPatch.barangPrevRealisasi = prev;
    return true;
  }
  if (cat === 'B.5' || text.includes('belanja modal') || text.includes('(53)')) {
    if (angg !== undefined) lraPatch.modalAnggaran = angg;
    if (real !== undefined) lraPatch.modalRealisasi = real;
    if (prev !== undefined) lraPatch.modalPrevRealisasi = prev;
    return true;
  }
  if (cat === 'B.6' || text.includes('bantuan sosial') || text.includes('bansos') || text.includes('(57)')) {
    if (angg !== undefined) lraPatch.bansosAnggaran = angg;
    if (real !== undefined) lraPatch.bansosRealisasi = real;
    if (prev !== undefined) lraPatch.bansosPrevRealisasi = prev;
    return true;
  }
  return false;
}

function parseNeracaPdfLine(
  cells: string[],
  curPatch: Partial<NeracaValues>,
  prevPatch: Partial<NeracaValues>,
): boolean {
  const cat = findCatCodeInRow(cells);
  const text = extractRowText(cells).toLowerCase();
  if (!cat && !text) return false;
  if (
    text.startsWith('jumlah ') ||
    text === 'aset' ||
    text === 'aset lancar' ||
    text === 'aset tetap' ||
    text === 'aset lainnya' ||
    text === 'piutang jangka panjang' ||
    text === 'kewajiban' ||
    text === 'kewajiban jangka pendek'
  ) {
    return false;
  }

  const tokens = getNumericSliceAfterLabel(cells).filter((t) => !t.isPercent);
  if (tokens.length === 0) return false;

  const entry =
    NERACA_CAT_MAP.find((item) => item.cat === cat) ??
    NERACA_CAT_MAP.find((item) => {
      const lbl = item.label.toLowerCase();
      return (
        text === lbl ||
        (lbl.length > 5 && text.includes(lbl)) ||
        (item.cat === 'C.7' && text.includes('penyisihan piutang') && text.includes('lancar')) ||
        (item.cat === 'C.14' && text.includes('penyisihan piutang') && text.includes('jangka panjang')) ||
        (item.cat === 'C.24' && text.includes('amortisasi') && text.includes('aset lainnya')) ||
        (item.cat === 'C.27' && text.includes('utang yang belum ditagihkan'))
      );
    });

  if (!entry) return false;

  const curVal = tokens[0]?.value;
  const prevVal = tokens.length >= 2 ? tokens[1].value : undefined;
  if (curVal !== undefined) {
    curPatch[entry.key] = entry.absOnly ? Math.abs(curVal) : curVal;
  }
  if (prevVal !== undefined) {
    prevPatch[entry.key] = entry.absOnly ? Math.abs(prevVal) : prevVal;
  }
  return curVal !== undefined;
}

function parseLoOrLpePdfLine(
  cells: string[],
  loCur: Partial<LoValues>,
  loPrev: Partial<LoValues>,
  lpePatch: Partial<LpeData>,
): 'lo' | 'lpe' | null {
  const cat = findCatCodeInRow(cells);
  const text = extractRowText(cells).toLowerCase();
  if (!cat && !text) return null;
  if (
    text.startsWith('jumlah ') ||
    text.startsWith('surplus / (defisit) dari kegiatan') ||
    text.startsWith('surplus (defisit) dari kegiatan') ||
    text.startsWith('surplus/defisit lo') ||
    text.startsWith('surplus / (defisit) lo') ||
    text === 'ekuitas akhir' ||
    text === 'pendapatan' ||
    text === 'beban' ||
    text.includes('koreksi yang menambah/mengurangi ekuitas')
  ) {
    return null;
  }

  const tokens = getNumericSliceAfterLabel(cells).filter((t) => !t.isPercent);
  if (tokens.length === 0) return null;

  const curVal = tokens[0]?.value;
  const prevVal = tokens.length >= 2 ? tokens[1].value : undefined;

  // Check LO items
  const loEntry =
    LO_CAT_MAP.find((item) => item.cat === cat) ??
    LO_CAT_MAP.find((item) => {
      const lbl = item.label.toLowerCase();
      return (
        text === lbl ||
        text.includes(lbl) ||
        (item.cat === 'D.1' && text.includes('penerimaan negara bukan pajak')) ||
        (item.cat === 'D.7' && text.includes('diserahkan') && text.includes('masyarakat')) ||
        (item.cat === 'D.10' && text.includes('penyisihan piutang')) ||
        (item.cat === 'D.11A' && text.includes('pelepasan aset')) ||
        (item.cat === 'D.11B' && text.includes('kegiatan non operasional lainnya')) ||
        (item.cat === 'D.12' && text.includes('beban luar biasa'))
      );
    });

  if (loEntry && curVal !== undefined) {
    loCur[loEntry.key] = curVal;
    if (prevVal !== undefined) loPrev[loEntry.key] = prevVal;
    return 'lo';
  }

  // Check LPE items
  if ((cat === 'E.1' || text === 'ekuitas awal') && curVal !== undefined) {
    lpePatch.ekuitasAwal = curVal;
    if (prevVal !== undefined) lpePatch.prevEkuitasAwal = prevVal;
    return 'lpe';
  }
  if ((cat === 'E.3.1' || cat === 'E.3A' || text.includes('perubahan kebijakan')) && curVal !== undefined) {
    lpePatch.koreksiKebijakan = curVal;
    return 'lpe';
  }
  if ((cat === 'E.3.2' || cat === 'E.3B' || text.includes('penyesuaian nilai aset')) && curVal !== undefined) {
    lpePatch.penyesuaianNilaiAset = curVal;
    return 'lpe';
  }
  if ((cat === 'E.3.3' || cat === 'E.3C' || text.includes('koreksi nilai persediaan')) && curVal !== undefined) {
    lpePatch.koreksiPersediaan = curVal;
    return 'lpe';
  }
  if ((cat === 'E.3.4' || cat === 'E.3D' || text.includes('selisih revaluasi')) && curVal !== undefined) {
    lpePatch.selisihRevaluasi = curVal;
    return 'lpe';
  }
  if ((cat === 'E.3.5' || cat === 'E.3E' || text.includes('non revaluasi') || text.includes('non-revaluasi')) && curVal !== undefined) {
    lpePatch.koreksiAsetNonRevaluasi = curVal;
    return 'lpe';
  }
  if ((cat === 'E.3.6' || cat === 'E.3F' || text.includes('koreksi reklasifikasi')) && curVal !== undefined) {
    lpePatch.reklasifikasiLainnya = curVal;
    return 'lpe';
  }
  if ((cat === 'E.4' || text.includes('transaksi antar entitas')) && curVal !== undefined) {
    lpePatch.ddel = curVal;
    lpePatch.dkel = 0;
    lpePatch.transferMasuk = 0;
    lpePatch.transferKeluar = 0;
    lpePatch.pengesahanHibah = 0;
    if (prevVal !== undefined) lpePatch.prevAntarEntitasTotal = prevVal;
    return 'lpe';
  }
  if ((cat === 'E.4A' || text.includes('ditagihkan ke entitas lain')) && curVal !== undefined) {
    lpePatch.ddel = curVal;
    return 'lpe';
  }
  if ((cat === 'E.4B' || text.includes('diterima dari entitas lain')) && curVal !== undefined) {
    lpePatch.dkel = curVal;
    return 'lpe';
  }
  if ((cat === 'E.4C' || text.includes('transfer masuk')) && curVal !== undefined) {
    lpePatch.transferMasuk = curVal;
    return 'lpe';
  }
  if ((cat === 'E.4D' || text.includes('transfer keluar')) && curVal !== undefined) {
    lpePatch.transferKeluar = curVal;
    return 'lpe';
  }
  if ((cat === 'E.4E' || text.includes('pengesahan hibah')) && curVal !== undefined) {
    lpePatch.pengesahanHibah = curVal;
    return 'lpe';
  }

  return null;
}

/**
 * Parses extracted PDF page rows into an ImportParseResult compatible with applyImportToReport.
 */
export function parsePdfPages(params: {
  fileName: string;
  pages: PdfPageLines[];
  currentReport: ReportWorkspaceData;
  targetScope?: ImportTargetScope;
  csvHint?: CsvImportHint;
}): ImportParseResult {
  const { fileName, pages, currentReport, targetScope = 'all', csvHint = 'auto' } = params;
  const warnings: string[] = [];

  const allowCalk = targetScope === 'all' || targetScope === 'calk';
  const allowBmn = targetScope === 'all' || targetScope === 'bmn';

  const result: ImportParseResult = {
    fileName,
    fileType: 'pdf',
    pageCount: pages.length,
    detectedFormatLabel: `Dokumen PDF (${pages.length} halaman)`,
    detectedSections: [],
    warnings,
    changes: [],
    calkFieldCount: 0,
    bmnRowCount: 0,
  };

  const lraPatch: Partial<LraData> = {};
  const neracaCur: Partial<NeracaValues> = {};
  const neracaPrev: Partial<NeracaValues> = {};
  const loCur: Partial<LoValues> = {};
  const loPrev: Partial<LoValues> = {};
  const lpePatch: Partial<LpeData> = {};

  const ringkasanMap = new Map<string, BmnRingkasanRow>();
  let ringkasanEkstraMode = false;
  let ringkasanIsSimpelFormat = false;
  let jijAwal = 0;
  let jijAkhir = 0;

  const persediaanMap = new Map<string, BmnPersediaanMutasiRow>();
  const persediaanT3: Partial<BmnPersediaanMutasiRow> = {};
  const asetTetapRows: BmnAsetTetapBidangRow[] = [];

  const rekonMap = new Map<string, BmnRekonsiliasiRow>();
  let rekonJijBrg = 0;
  let rekonJijKeu = 0;
  let rekonAkumBrg = 0;
  let rekonAkumKeu = 0;
  let rekonAtbBrg = 0;
  let rekonAtbKeu = 0;

  const lainnyaPatch: Partial<BmnAsetLainnyaData> = {};
  const pspPatch: Partial<BmnPspPengelolaanData> = {};

  let ctx: PdfSectionContext = 'unknown';

  for (const page of pages) {
    const pageCtx = detectPageOrLineContext(page.rows, ctx);
    if (pageCtx !== ctx && pageCtx === 'bmn_ringkasan') {
      jijAwal = 0;
      jijAkhir = 0;
      ringkasanEkstraMode = false;
      ringkasanIsSimpelFormat = false;
    }
    ctx = pageCtx;
    if (ctx === 'toc_skip') continue;

    for (const cells of page.rows) {
      const joined = cells.join(' ');
      const lower = normalizeTextKey(joined);
      const nextCtx = findInlineSectionSwitch(joined, ctx);
      if (nextCtx !== ctx && nextCtx === 'bmn_ringkasan') {
        jijAwal = 0;
        jijAkhir = 0;
        ringkasanEkstraMode = false;
        ringkasanIsSimpelFormat =
          lower.includes('ringkasan & mutasi persediaan') ||
          (lower.includes('mutasi tambah') && lower.includes('mutasi kurang'));
      }
      ctx = nextCtx;

      if (ctx === 'toc_skip' || ctx === 'narrative_skip') continue;
      if (lower.includes('catatan atas laporan') && lower.includes('merupakan bagian')) continue;

      if (ctx === 'bmn_ringkasan' && lower.includes('mutasi tambah') && lower.includes('mutasi kurang')) {
        ringkasanIsSimpelFormat = true;
      }
      if (ctx === 'bmn_ringkasan' && (lower.includes('naik/(turun)') || lower.includes('periode sebelumnya'))) {
        ringkasanIsSimpelFormat = false;
      }

      // Track extra vs intra in BMN Ringkasan
      if (ctx === 'bmn_ringkasan') {
        if (lower.includes('bmn ekstrakomptabel') || lower.includes('ekstrakomptabel')) {
          if (!lower.includes('perubahan nilai bmn') && !lower.includes('total')) {
            ringkasanEkstraMode = true;
          }
        } else if (lower.includes('bmn intrakomptabel') || lower.includes('aset lancar')) {
          ringkasanEkstraMode = false;
        }
      }

      // 1. CaLK LRA
      if (allowCalk && (csvHint === 'auto' || csvHint === 'calk_lra') && ctx === 'lra') {
        parseLraPdfLine(cells, lraPatch);
        continue;
      }

      // 2. CaLK Neraca
      if (allowCalk && (csvHint === 'auto' || csvHint === 'calk_neraca') && ctx === 'neraca') {
        parseNeracaPdfLine(cells, neracaCur, neracaPrev);
        continue;
      }

      // 3. CaLK LO / LPE
      if (
        allowCalk &&
        (csvHint === 'auto' || csvHint === 'calk_lo_lpe') &&
        (ctx === 'lo' || ctx === 'lpe')
      ) {
        parseLoOrLpePdfLine(cells, loCur, loPrev, lpePatch);
        continue;
      }

      // 4. BMN Ringkasan (Tabel 1 / Tabel 63 / SIMPEL Ringkasan)
      if (allowBmn && (csvHint === 'auto' || csvHint === 'bmn_ringkasan') && ctx === 'bmn_ringkasan') {
        const kode = findAccountCodeInRow(cells);
        if (!kode) continue;
        const text = extractRowText(cells);
        const tokens = getNumericSliceAfterLabel(cells).filter((t) => !t.isPercent);
        if (tokens.length < 2) continue;

        let saldoAwal = 0;
        let mutasiTambah = 0;
        let mutasiKurang = 0;

        if (ringkasanIsSimpelFormat && tokens.length >= 3) {
          saldoAwal = tokens[0].value;
          mutasiTambah = tokens[1].value;
          mutasiKurang = tokens[2].value;
        } else {
          // Tabel 1 / Tabel 63 format: [Periode Sebelumnya, Periode Pelaporan, Naik/(Turun), %]
          saldoAwal = tokens[0].value;
          const saldoAkhir = tokens[1].value;
          const delta = saldoAkhir - saldoAwal;
          mutasiTambah = delta > 0 ? delta : 0;
          mutasiKurang = delta < 0 ? Math.abs(delta) : 0;
        }

        if (kode === '134111' || kode === '134112' || kode === '134113') {
          jijAwal += saldoAwal;
          jijAkhir += saldoAwal + mutasiTambah - mutasiKurang;
          continue;
        }

        const mappedKode =
          ringkasanEkstraMode && kode === '1321'
            ? '1321-EK'
            : kode === '1661'
              ? '166112'
              : kode;
        const kategori: BmnRingkasanRow['kategori'] =
          mappedKode === '1171'
            ? 'persediaan'
            : mappedKode.includes('EK') || ringkasanEkstraMode
              ? 'ekstrakomptabel'
              : 'intrakomptabel';

        ringkasanMap.set(mappedKode, {
          id: `pdf-ring-${mappedKode}`,
          kodeAkun: mappedKode,
          uraianAkun:
            text ||
            currentReport.bmnRingkasan.find((r) => r.kodeAkun === mappedKode)?.uraianAkun ||
            mappedKode,
          kategori,
          saldoAwal,
          mutasiTambah,
          mutasiKurang,
        });
        continue;
      }

      // 5. BMN Persediaan (Tabel 2 or SIMPEL Persediaan)
      if (allowBmn && (csvHint === 'auto' || csvHint === 'bmn_persediaan')) {
        if (ctx === 'bmn_persediaan') {
          const kode = findAccountCodeInRow(cells);
          if (kode === '117111' || kode === '117114') {
            const tokens = getNumericSliceAfterLabel(cells).filter((t) => !t.isPercent);
            if (tokens.length >= 3) {
              const saldoAwal = tokens[0].value;
              const masuk = tokens[1].value;
              const keluar = tokens[2].value;
              const text = extractRowText(cells);
              persediaanMap.set(kode, {
                id: `pdf-pers-${kode}`,
                kodeBarang: kode,
                uraian:
                  text ||
                  currentReport.bmnPersediaan.find((p) => p.kodeBarang === kode)?.uraian ||
                  kode,
                saldoAwal,
                pembelianM02: masuk,
                transferMasukM03: 0,
                hibahMasukM04: 0,
                pemakaianK01: keluar,
                transferKeluarK02: 0,
                penghapusanK04: 0,
                penyesuaianOpname: 0,
              });
            }
          }
          continue;
        }
        if (ctx === 'bmn_persediaan_t3') {
          const tokens = getNumericSliceAfterLabel(cells).filter((t) => !t.isPercent);
          if (tokens.length > 0) {
            const val = tokens[tokens.length - 1].value;
            if (lower.includes('saldo awal')) persediaanT3.saldoAwal = val;
            else if (lower.includes('m02') || lower.includes('pembelian')) persediaanT3.pembelianM02 = val;
            else if (lower.includes('m03') || lower.includes('transfer masuk')) persediaanT3.transferMasukM03 = val;
            else if (lower.includes('m04') || lower.includes('hibah masuk')) persediaanT3.hibahMasukM04 = val;
            else if (lower.includes('k01') || lower.includes('pemakaian')) persediaanT3.pemakaianK01 = val;
            else if (lower.includes('k02') || lower.includes('tranfer keluar') || lower.includes('transfer keluar')) {
              persediaanT3.transferKeluarK02 = val;
            } else if (lower.includes('k04') || lower.includes('barang usang') || lower.includes('penghapusan')) {
              persediaanT3.penghapusanK04 = val;
            }
          }
          continue;
        }
      }

      // 6. BMN Aset Tetap per Bidang (SIMPEL PDF)
      if (allowBmn && (csvHint === 'auto' || csvHint === 'bmn_aset_tetap') && ctx === 'bmn_aset_tetap') {
        const bidangCell = cells.find((c) => /^\d\.\d{2}/.test(c.trim()));
        if (bidangCell) {
          const tokens = getNumericSliceAfterLabel(cells).filter((t) => !t.isPercent);
          if (tokens.length >= 2) {
            const unit = tokens[0].value;
            const nilaiAkhir = tokens[1].value;
            const akum = tokens[2]?.value ?? 0;
            const code = bidangCell.trim();
            const uraian = extractRowText(cells);
            const kelompok: BmnAsetTetapBidangRow['kelompok'] =
              code.startsWith('2.')
                ? 'tanah'
                : code.startsWith('3.')
                  ? 'peralatan_mesin'
                  : code.startsWith('4.')
                    ? 'gedung_bangunan'
                    : code.startsWith('5.')
                      ? 'jij'
                      : code.startsWith('7.')
                        ? 'kdp'
                        : 'atl';
            asetTetapRows.push({
              id: `pdf-at-${code}`,
              kodeBidang: code,
              uraianBidang: uraian || code,
              kelompok,
              kuantitasAwal: unit,
              kuantitasAkhir: unit,
              nilaiAwal: nilaiAkhir,
              mutasiTambah: 0,
              mutasiKurang: 0,
              akumulasiPenyusutan: Math.abs(akum),
              kondisiBaik: unit,
              kondisiRusakRingan: 0,
              kondisiRusakBerat: 0,
            });
          }
        }
        continue;
      }

      // 7. BMN Rekonsiliasi Tabel 65 (Official LBMN PDF & SIMPEL PDF)
      if (allowBmn && (csvHint === 'auto' || csvHint === 'bmn_rekonsiliasi') && ctx === 'bmn_rekonsiliasi') {
        if (lower.startsWith('total') || lower.includes('catatan atas laporan')) continue;
        const explicitKode = findAccountCodeInRow(cells);
        const tokens = getNumericSliceAfterLabel(cells).filter((t) => !t.isPercent);
        if (tokens.length < 2) continue;

        const brg = tokens[0].value;
        const keu = tokens[1].value;
        const text = extractRowText(cells).toLowerCase();

        if (explicitKode) {
          rekonMap.set(explicitKode, {
            id: `pdf-rek-${explicitKode}`,
            kodeAkun: explicitKode,
            uraian:
              currentReport.bmnRekonsiliasi.find((r) => r.kodeAkun === explicitKode)?.uraian ??
              extractRowText(cells),
            nilaiLaporanBarang: explicitKode === '137' ? Math.abs(brg) : brg,
            nilaiLaporanKeuangan: explicitKode === '137' ? Math.abs(keu) : keu,
            penjelasanSelisih:
              Math.round(brg - keu) === 0 ? 'Sesuai (Nihil Selisih)' : 'Perlu cek selisih',
          });
          continue;
        }

        // Official LBMN Tabel 65 uses "No | Uraian Neraca | Laporan Barang | Laporan Keuangan | Selisih"
        if (text.includes('akumulasi penyusutan')) {
          rekonAkumBrg += Math.abs(brg);
          rekonAkumKeu += Math.abs(keu);
        } else if (
          text.includes('jalan dan jembatan') ||
          text.includes('irigasi') ||
          text.includes('jaringan')
        ) {
          rekonJijBrg += brg;
          rekonJijKeu += keu;
        } else if (
          text.includes('hak cipta') ||
          text.includes('paten') ||
          text.includes('software') ||
          text.includes('lisensi') ||
          text.includes('hasil kajian') ||
          text.includes('aset tak berwujud')
        ) {
          rekonAtbBrg += brg;
          rekonAtbKeu += keu;
        } else if (text.includes('persediaan')) {
          rekonMap.set('1171', {
            id: 'pdf-rek-1171',
            kodeAkun: '1171',
            uraian: 'Persediaan (Barang Konsumsi & Suku Cadang)',
            nilaiLaporanBarang: brg,
            nilaiLaporanKeuangan: keu,
            penjelasanSelisih: Math.round(brg - keu) === 0 ? 'Sesuai (Nihil Selisih)' : 'Perlu cek selisih',
          });
        } else if (text === 'tanah') {
          rekonMap.set('1311', {
            id: 'pdf-rek-1311',
            kodeAkun: '1311',
            uraian: 'Tanah',
            nilaiLaporanBarang: brg,
            nilaiLaporanKeuangan: keu,
            penjelasanSelisih: Math.round(brg - keu) === 0 ? 'Sesuai (Nihil Selisih)' : 'Perlu cek selisih',
          });
        } else if (text.includes('peralatan dan mesin')) {
          rekonMap.set('1321', {
            id: 'pdf-rek-1321',
            kodeAkun: '1321',
            uraian: 'Peralatan dan Mesin',
            nilaiLaporanBarang: brg,
            nilaiLaporanKeuangan: keu,
            penjelasanSelisih: Math.round(brg - keu) === 0 ? 'Sesuai (Nihil Selisih)' : 'Perlu cek selisih',
          });
        } else if (text.includes('gedung dan bangunan')) {
          rekonMap.set('1331', {
            id: 'pdf-rek-1331',
            kodeAkun: '1331',
            uraian: 'Gedung dan Bangunan',
            nilaiLaporanBarang: brg,
            nilaiLaporanKeuangan: keu,
            penjelasanSelisih: Math.round(brg - keu) === 0 ? 'Sesuai (Nihil Selisih)' : 'Perlu cek selisih',
          });
        } else if (text.includes('aset tetap lainnya')) {
          rekonMap.set('1351', {
            id: 'pdf-rek-1351',
            kodeAkun: '1351',
            uraian: 'Aset Tetap Lainnya',
            nilaiLaporanBarang: brg,
            nilaiLaporanKeuangan: keu,
            penjelasanSelisih: Math.round(brg - keu) === 0 ? 'Sesuai (Nihil Selisih)' : 'Perlu cek selisih',
          });
        } else if (text.includes('konstruksi dalam pengerjaan')) {
          rekonMap.set('1361', {
            id: 'pdf-rek-1361',
            kodeAkun: '1361',
            uraian: 'Konstruksi Dalam Pengerjaan (KDP)',
            nilaiLaporanBarang: brg,
            nilaiLaporanKeuangan: keu,
            penjelasanSelisih: Math.round(brg - keu) === 0 ? 'Sesuai (Nihil Selisih)' : 'Perlu cek selisih',
          });
        } else if (text.includes('tidak digunakan')) {
          rekonMap.set('166112', {
            id: 'pdf-rek-166112',
            kodeAkun: '166112',
            uraian: 'Aset Lain-Lain (BMN Dihentikan dari Operasional)',
            nilaiLaporanBarang: brg,
            nilaiLaporanKeuangan: keu,
            penjelasanSelisih: Math.round(brg - keu) === 0 ? 'Sesuai (Nihil Selisih)' : 'Perlu cek selisih',
          });
        }
        continue;
      }

      // 8. BMN PSP Tabel 67
      if (allowBmn && csvHint === 'auto' && ctx === 'bmn_psp') {
        if (lower.startsWith('total')) {
          const tokens = getNumericSliceAfterLabel(cells).filter((t) => !t.isPercent);
          if (tokens.length >= 2) {
            pspPatch.pspSudahNilai = tokens[0].value;
            pspPatch.pspBelumNilai = tokens[1].value;
          }
        } else if (lower.includes('tabel 68')) {
          ctx = 'narrative_skip';
        }
      }
    }
  }

  // Finalize aggregated Jalan, Irigasi dan Jaringan (1341) in Ringkasan
  if ((jijAwal > 0 || jijAkhir > 0) && !ringkasanMap.has('1341')) {
    const delta = jijAkhir - jijAwal;
    ringkasanMap.set('1341', {
      id: 'pdf-ring-1341',
      kodeAkun: '1341',
      uraianAkun: 'Jalan, Irigasi dan Jaringan',
      kategori: 'intrakomptabel',
      saldoAwal: jijAwal,
      mutasiTambah: delta > 0 ? delta : 0,
      mutasiKurang: delta < 0 ? Math.abs(delta) : 0,
    });
  }

  // Finalize aggregated Tabel 65 rows (1341, 137, 1621)
  if ((rekonJijBrg > 0 || rekonJijKeu > 0) && !rekonMap.has('1341')) {
    rekonMap.set('1341', {
      id: 'pdf-rek-1341',
      kodeAkun: '1341',
      uraian: 'Jalan, Irigasi dan Jaringan',
      nilaiLaporanBarang: rekonJijBrg,
      nilaiLaporanKeuangan: rekonJijKeu,
      penjelasanSelisih: Math.round(rekonJijBrg - rekonJijKeu) === 0 ? 'Sesuai (Nihil Selisih)' : 'Perlu cek selisih',
    });
  }
  if ((rekonAkumBrg > 0 || rekonAkumKeu > 0) && !rekonMap.has('137')) {
    rekonMap.set('137', {
      id: 'pdf-rek-137',
      kodeAkun: '137',
      uraian: 'Akumulasi Penyusutan Aset Tetap (Kredit)',
      nilaiLaporanBarang: rekonAkumBrg,
      nilaiLaporanKeuangan: rekonAkumKeu,
      penjelasanSelisih: Math.round(rekonAkumBrg - rekonAkumKeu) === 0 ? 'Sesuai (Nihil Selisih)' : 'Perlu cek selisih',
    });
  }
  if ((rekonAtbBrg > 0 || rekonAtbKeu > 0 || rekonMap.size > 0) && !rekonMap.has('1621')) {
    rekonMap.set('1621', {
      id: 'pdf-rek-1621',
      kodeAkun: '1621',
      uraian: 'Aset Tak Berwujud',
      nilaiLaporanBarang: rekonAtbBrg,
      nilaiLaporanKeuangan: rekonAtbKeu,
      penjelasanSelisih: Math.round(rekonAtbBrg - rekonAtbKeu) === 0 ? 'Sesuai (Nihil Selisih)' : 'Perlu cek selisih',
    });
  }

  // Fallback Tabel 3 single summary row into persediaan if Tabel 2 wasn't present
  if (persediaanMap.size === 0 && Object.keys(persediaanT3).length > 0 && persediaanT3.saldoAwal !== undefined) {
    persediaanMap.set('117111', {
      id: 'pdf-pers-117111',
      kodeBarang: '117111',
      uraian: 'Persediaan (Rekapitulasi Transaksi SAKTI)',
      saldoAwal: persediaanT3.saldoAwal ?? 0,
      pembelianM02: persediaanT3.pembelianM02 ?? 0,
      transferMasukM03: persediaanT3.transferMasukM03 ?? 0,
      hibahMasukM04: persediaanT3.hibahMasukM04 ?? 0,
      pemakaianK01: persediaanT3.pemakaianK01 ?? 0,
      transferKeluarK02: persediaanT3.transferKeluarK02 ?? 0,
      penghapusanK04: persediaanT3.penghapusanK04 ?? 0,
      penyesuaianOpname: 0,
    });
  }

  if (Object.keys(lraPatch).length > 0) result.lraPatch = lraPatch;
  if (Object.keys(neracaCur).length > 0) {
    result.neracaCurrentPatch = neracaCur;
    if (Object.keys(neracaPrev).length > 0) result.neracaPreviousPatch = neracaPrev;
  }
  if (Object.keys(loCur).length > 0) {
    result.loCurrentPatch = loCur;
    if (Object.keys(loPrev).length > 0) result.loPreviousPatch = loPrev;
  }
  if (Object.keys(lpePatch).length > 0) result.lpePatch = lpePatch;
  if (ringkasanMap.size > 0) result.bmnRingkasanRows = [...ringkasanMap.values()];
  if (persediaanMap.size > 0) result.bmnPersediaanRows = [...persediaanMap.values()];
  if (asetTetapRows.length > 0) result.bmnAsetTetapRows = asetTetapRows;
  if (rekonMap.size > 0) result.bmnRekonsiliasiRows = [...rekonMap.values()];
  if (Object.keys(lainnyaPatch).length > 0) result.bmnLainnyaPatch = lainnyaPatch;
  if (Object.keys(pspPatch).length > 0) result.bmnPspPatch = pspPatch;

  const sections: ImportSectionId[] = [];
  if (result.lraPatch && Object.keys(result.lraPatch).length > 0) sections.push('calk_lra');
  if (result.neracaCurrentPatch && Object.keys(result.neracaCurrentPatch).length > 0) sections.push('calk_neraca');
  if (result.loCurrentPatch && Object.keys(result.loCurrentPatch).length > 0) sections.push('calk_lo');
  if (result.lpePatch && Object.keys(result.lpePatch).length > 0) sections.push('calk_lpe');
  if (result.bmnRingkasanRows?.length) sections.push('bmn_ringkasan');
  if (result.bmnPersediaanRows?.length) sections.push('bmn_persediaan');
  if (result.bmnAsetTetapRows?.length) sections.push('bmn_aset_tetap');
  if (result.bmnRekonsiliasiRows?.length) sections.push('bmn_rekonsiliasi');
  if (result.bmnLainnyaPatch || result.bmnPspPatch) sections.push('bmn_lainnya_psp');

  result.detectedSections = sections;
  result.changes = buildChangesPreview(currentReport, result);
  result.calkFieldCount =
    Object.keys(result.lraPatch ?? {}).length +
    Object.keys(result.neracaCurrentPatch ?? {}).length +
    Object.keys(result.loCurrentPatch ?? {}).length +
    Object.keys(result.lpePatch ?? {}).length;
  result.bmnRowCount =
    (result.bmnRingkasanRows?.length ?? 0) +
    (result.bmnPersediaanRows?.length ?? 0) +
    (result.bmnAsetTetapRows?.length ?? 0) +
    (result.bmnRekonsiliasiRows?.length ?? 0);

  if (sections.length === 0) {
    result.detectedFormatLabel = `PDF Tidak Terpetakan (${pages.length} halaman)`;
    warnings.push(
      'Tidak ditemukan tabel CaLK (LRA/Neraca/LO/LPE) atau tabel BMN (Ringkasan/Persediaan/Tabel 65) berbasis teks di dalam berkas PDF ini. Pastikan PDF bukan hasil pindaian gambar (scan).',
    );
  } else {
    const hasCalk = sections.some((s) => s.startsWith('calk_'));
    const hasBmn = sections.some((s) => s.startsWith('bmn_'));
    result.detectedFormatLabel =
      hasCalk && hasBmn
        ? `PDF CaLK & CaLBMN Terpadu (${pages.length} hal.)`
        : hasCalk
          ? `PDF Laporan Keuangan / CaLK (${pages.length} hal.)`
          : `PDF Laporan BMN / CaLBMN (${pages.length} hal.)`;
  }

  return result;
}
