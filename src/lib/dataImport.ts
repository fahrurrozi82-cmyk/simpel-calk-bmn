import { calculateBmnRingkasanSaldoAkhir } from './calculations.ts';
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

export type ImportTargetScope = 'all' | 'calk' | 'bmn';
export type ImportMergeMode = 'merge' | 'replace';
export type CsvImportHint =
  | 'auto'
  | 'calk_lra'
  | 'calk_neraca'
  | 'calk_lo_lpe'
  | 'bmn_ringkasan'
  | 'bmn_persediaan'
  | 'bmn_aset_tetap'
  | 'bmn_rekonsiliasi';

export type ImportSectionId =
  | 'calk_lra'
  | 'calk_neraca'
  | 'calk_lo'
  | 'calk_lpe'
  | 'bmn_ringkasan'
  | 'bmn_persediaan'
  | 'bmn_aset_tetap'
  | 'bmn_rekonsiliasi'
  | 'bmn_lainnya_psp';

export interface SheetMatrix {
  name: string;
  rows: unknown[][];
}

export interface ImportChangePreview {
  sectionId: ImportSectionId;
  sectionLabel: string;
  kode: string;
  uraian: string;
  nilaiLama: number;
  nilaiBaru: number;
  selisih: number;
}

export interface ImportParseResult {
  fileName: string;
  fileType: 'xlsx' | 'csv' | 'pdf';
  pageCount?: number;
  detectedFormatLabel: string;
  detectedSections: ImportSectionId[];
  warnings: string[];
  lraPatch?: Partial<LraData>;
  neracaCurrentPatch?: Partial<NeracaValues>;
  neracaPreviousPatch?: Partial<NeracaValues>;
  loCurrentPatch?: Partial<LoValues>;
  loPreviousPatch?: Partial<LoValues>;
  lpePatch?: Partial<LpeData>;
  bmnRingkasanRows?: BmnRingkasanRow[];
  bmnPersediaanRows?: BmnPersediaanMutasiRow[];
  bmnAsetTetapRows?: BmnAsetTetapBidangRow[];
  bmnRekonsiliasiRows?: BmnRekonsiliasiRow[];
  bmnLainnyaPatch?: Partial<BmnAsetLainnyaData>;
  bmnPspPatch?: Partial<BmnPspPengelolaanData>;
  changes: ImportChangePreview[];
  calkFieldCount: number;
  bmnRowCount: number;
}

export interface ImportApplyOptions {
  selectedSections: ImportSectionId[];
  mergeMode: ImportMergeMode;
  autoSyncReconcile: boolean;
}

export function normalizeTextKey(val: unknown): string {
  return String(val ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function parseIndonesianNumber(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val !== 'string') return null;
  let raw = val.trim();
  if (!raw || raw === '-' || raw === '—' || raw === 'N/A') return null;

  let isNegative = false;
  if (raw.startsWith('(') && raw.endsWith(')')) {
    isNegative = true;
    raw = raw.slice(1, -1).trim();
  }
  if (raw.startsWith('-')) {
    isNegative = true;
    raw = raw.slice(1).trim();
  }

  raw = raw.replace(/^rp\.?\s*/i, '').replace(/\s+/g, '').replace(/[.,;:]+$/, '');
  if (!raw || !/\d/.test(raw)) return null;

  // Handle Indonesian "1.425.000,50" vs US "1,425,000.50" vs integer "1.425.000"
  const lastComma = raw.lastIndexOf(',');
  const lastDot = raw.lastIndexOf('.');
  let normalized = raw;

  if (lastComma !== -1 && lastDot !== -1) {
    if (lastComma > lastDot) {
      // 1.425.000,50 -> Indonesian
      normalized = raw.replace(/\./g, '').replace(',', '.');
    } else {
      // 1,425,000.50 -> English
      normalized = raw.replace(/,/g, '');
    }
  } else if (lastDot !== -1) {
    const afterDot = raw.slice(lastDot + 1);
    if (/^\d{3}$/.test(afterDot) || (raw.match(/\./g)?.length ?? 0) > 1) {
      normalized = raw.replace(/\./g, '');
    }
  } else if (lastComma !== -1) {
    const afterComma = raw.slice(lastComma + 1);
    if (/^\d{3}$/.test(afterComma) || (raw.match(/,/g)?.length ?? 0) > 1) {
      normalized = raw.replace(/,/g, '');
    } else {
      normalized = raw.replace(',', '.');
    }
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;
  return isNegative ? -parsed : parsed;
}

export function parseCsvToMatrix(csvText: string): unknown[][] {
  const clean = csvText.replace(/^\uFEFF/, '');
  const lines = clean.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length === 0) return [];

  // Detect delimiter from first non-empty lines
  const sample = lines.slice(0, 5).join('\n');
  const semiCount = (sample.match(/;/g) ?? []).length;
  const tabCount = (sample.match(/\t/g) ?? []).length;
  const commaCount = (sample.match(/,/g) ?? []).length;
  const delimiter = tabCount > semiCount && tabCount > commaCount ? '\t' : semiCount >= commaCount ? ';' : ',';

  const matrix: unknown[][] = [];
  for (const line of lines) {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    matrix.push(cells);
  }
  return matrix;
}

export const NERACA_CAT_MAP: Array<{ cat: string; key: keyof NeracaValues; label: string; absOnly?: boolean }> = [
  { cat: 'C.1', key: 'kasBendaharaPengeluaran', label: 'Kas di Bendahara Pengeluaran' },
  { cat: 'C.2', key: 'kasBendaharaPenerimaan', label: 'Kas di Bendahara Penerimaan' },
  { cat: 'C.3', key: 'kasLainnyaSetaraKas', label: 'Kas Lainnya dan Setara Kas' },
  { cat: 'C.4', key: 'piutangBukanPajak', label: 'Piutang Bukan Pajak' },
  { cat: 'C.5', key: 'bagianLancarTpTgr', label: 'Bagian Lancar Tuntutan Perbendaharaan/TGR' },
  { cat: 'C.6', key: 'bagianLancarTpa', label: 'Bagian Lancar Tagihan Penjualan Angsuran' },
  { cat: 'C.7', key: 'penyisihanPiutangLancar', label: 'Penyisihan Piutang Tidak Tertagih - Lancar', absOnly: true },
  { cat: 'C.8', key: 'belanjaDibayarDimuka', label: 'Belanja Dibayar di Muka' },
  { cat: 'C.9', key: 'uangMukaBelanja', label: 'Uang Muka Belanja' },
  { cat: 'C.10', key: 'pendapatanMasihHarusDiterima', label: 'Pendapatan yang Masih Harus Diterima' },
  { cat: 'C.11', key: 'persediaan', label: 'Persediaan' },
  { cat: 'C.12', key: 'tagihanTpTgr', label: 'Tagihan Tuntutan Perbendaharaan/TGR' },
  { cat: 'C.13', key: 'tpaJangkaPanjang', label: 'Tagihan Penjualan Angsuran Jangka Panjang' },
  { cat: 'C.14', key: 'penyisihanPiutangJp', label: 'Penyisihan Piutang Jangka Panjang', absOnly: true },
  { cat: 'C.15', key: 'tanah', label: 'Tanah' },
  { cat: 'C.16', key: 'peralatanDanMesin', label: 'Peralatan dan Mesin' },
  { cat: 'C.17', key: 'gedungDanBangunan', label: 'Gedung dan Bangunan' },
  { cat: 'C.18', key: 'jalanIrigasiJaringan', label: 'Jalan, Irigasi, dan Jaringan' },
  { cat: 'C.19', key: 'asetTetapLainnya', label: 'Aset Tetap Lainnya' },
  { cat: 'C.20', key: 'kdp', label: 'Konstruksi Dalam Pengerjaan (KDP)' },
  { cat: 'C.21', key: 'akumulasiPenyusutanAt', label: 'Akumulasi Penyusutan Aset Tetap', absOnly: true },
  { cat: 'C.22', key: 'asetTidakBerwujud', label: 'Aset Tidak Berwujud' },
  { cat: 'C.23', key: 'asetLainLain', label: 'Aset Lain-Lain' },
  { cat: 'C.24', key: 'akumulasiAmortisasiAsetLainnya', label: 'Akumulasi Amortisasi Aset Lainnya', absOnly: true },
  { cat: 'C.25', key: 'uangMukaKppn', label: 'Uang Muka dari KPPN' },
  { cat: 'C.26', key: 'utangPihakKetiga', label: 'Utang kepada Pihak Ketiga' },
  { cat: 'C.27', key: 'utangBelumDitagihkan', label: 'Utang yang Belum Ditagihkan' },
  { cat: 'C.28', key: 'pendapatanDiterimaDimuka', label: 'Pendapatan Diterima di Muka' },
  { cat: 'C.29', key: 'bebanMasihHarusDibayar', label: 'Beban yang Masih Harus Dibayar' },
  { cat: 'C.30', key: 'ekuitas', label: 'Ekuitas' },
];

export const LO_CAT_MAP: Array<{ cat: string; key: keyof LoValues; label: string }> = [
  { cat: 'D.1', key: 'pendapatanPnbpLo', label: 'Pendapatan Negara Bukan Pajak (PNBP - LO)' },
  { cat: 'D.2', key: 'bebanPegawai', label: 'Beban Pegawai' },
  { cat: 'D.3', key: 'bebanPersediaan', label: 'Beban Persediaan' },
  { cat: 'D.4', key: 'bebanBarangJasa', label: 'Beban Barang dan Jasa' },
  { cat: 'D.5', key: 'bebanPemeliharaan', label: 'Beban Pemeliharaan' },
  { cat: 'D.6', key: 'bebanPerjalananDinas', label: 'Beban Perjalanan Dinas' },
  { cat: 'D.7', key: 'bebanBarangMasyarakat', label: 'Beban Barang untuk Diserahkan ke Masyarakat' },
  { cat: 'D.8', key: 'bebanBansos', label: 'Beban Bantuan Sosial' },
  { cat: 'D.9', key: 'bebanPenyusutanAmortisasi', label: 'Beban Penyusutan dan Amortisasi' },
  { cat: 'D.10', key: 'bebanPenyisihanPiutang', label: 'Beban Penyisihan Piutang Tak Tertagih' },
  { cat: 'D.11A', key: 'surplusPelepasanAset', label: 'Surplus/(Defisit) Pelepasan Aset Non Lancar' },
  { cat: 'D.11B', key: 'surplusNonOpsLainnya', label: 'Surplus/(Defisit) Kegiatan Non Operasional Lainnya' },
  { cat: 'D.12', key: 'posLuarBiasa', label: 'Pos Luar Biasa' },
];

function findColumnIndex(headers: string[], candidates: string[]): number {
  for (const cand of candidates) {
    const idx = headers.findIndex((h) => h.includes(cand));
    if (idx !== -1) return idx;
  }
  return -1;
}

function findHeaderRowIndex(rows: unknown[][], requiredKeywords: string[], startRow = 0): number {
  const limit = Math.min(rows.length, startRow + 30);
  for (let i = startRow; i < limit; i++) {
    const joined = (rows[i] ?? []).map(normalizeTextKey).join(' | ');
    if (requiredKeywords.some((kw) => joined.includes(kw))) {
      return i;
    }
  }
  return -1;
}

function inferBmnKelompok(code: string, uraian: string): BmnAsetTetapBidangRow['kelompok'] {
  const cleanCode = code.trim();
  const text = uraian.toLowerCase();
  if (cleanCode.startsWith('2.') || text.includes('tanah')) return 'tanah';
  if (cleanCode.startsWith('3.') || text.includes('alat') || text.includes('mesin') || text.includes('angkutan')) {
    return 'peralatan_mesin';
  }
  if (cleanCode.startsWith('4.') || text.includes('gedung') || text.includes('bangunan')) return 'gedung_bangunan';
  if (cleanCode.startsWith('5.') || text.includes('jalan') || text.includes('irigasi') || text.includes('jaringan')) {
    return 'jij';
  }
  if (cleanCode.startsWith('7.') || text.includes('konstruksi') || text.includes('kdp')) return 'kdp';
  return 'atl';
}

function parseLraRows(rows: unknown[][], result: ImportParseResult, warnings: string[]): boolean {
  const hdrIdx = findHeaderRowIndex(rows, ['uraian', 'anggaran']);
  if (hdrIdx === -1) return false;
  const headers = (rows[hdrIdx] ?? []).map(normalizeTextKey);
  const colUraian = findColumnIndex(headers, ['uraian', 'pos']);
  const colCat = findColumnIndex(headers, ['cat', 'kode']);
  const colAngg = findColumnIndex(headers, ['anggaran', 'pagu']);
  const colReal = findColumnIndex(headers, ['realisasi sekarang', 'realisasi berjalan', 'realisasi']);
  // Find comparative realisasi column (the second realisasi column or containing 'lalu' / '202')
  let colPrev = headers.findIndex(
    (h, idx) => idx !== colReal && (h.includes('lalu') || h.includes('komparatif') || h.includes('prev') || (h.includes('realisasi') && idx > colReal)),
  );
  if (colPrev === -1 && colReal !== -1 && headers.length > colReal + 2) {
    colPrev = colReal + 2;
  }

  const patch: Partial<LraData> = {};
  let matched = 0;

  for (let i = hdrIdx + 1; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const uraianRaw = String(row[colUraian] ?? '').trim();
    const uraian = uraianRaw.toLowerCase();
    const cat = colCat !== -1 ? String(row[colCat] ?? '').trim().toUpperCase() : '';
    if (!uraian && !cat) continue;
    if (uraian.includes('riwayat revisi dipa')) break;
    if (uraian.includes('jumlah ') || uraian.includes('surplus') || uraian === 'pendapatan negara bukan pajak' || uraian === 'belanja negara') {
      continue;
    }

    const angg = colAngg !== -1 ? parseIndonesianNumber(row[colAngg]) : null;
    const real = colReal !== -1 ? parseIndonesianNumber(row[colReal]) : null;
    const prev = colPrev !== -1 ? parseIndonesianNumber(row[colPrev]) : null;

    if (cat === 'B.1' || uraian.includes('penerimaan negara bukan pajak') || uraian.includes('pnbp')) {
      if (angg !== null) patch.pnbpAnggaran = angg;
      if (real !== null) patch.pnbpRealisasi = real;
      if (prev !== null) patch.pnbpPrevRealisasi = prev;
      matched++;
    } else if (cat === 'B.3' || uraian.includes('belanja pegawai') || uraian.includes('(51)')) {
      if (angg !== null) patch.pegawaiAnggaran = angg;
      if (real !== null) patch.pegawaiRealisasi = real;
      if (prev !== null) patch.pegawaiPrevRealisasi = prev;
      matched++;
    } else if (cat === 'B.4' || uraian.includes('belanja barang') || uraian.includes('(52)')) {
      if (angg !== null) patch.barangAnggaran = angg;
      if (real !== null) patch.barangRealisasi = real;
      if (prev !== null) patch.barangPrevRealisasi = prev;
      matched++;
    } else if (cat === 'B.5' || uraian.includes('belanja modal') || uraian.includes('(53)')) {
      if (angg !== null) patch.modalAnggaran = angg;
      if (real !== null) patch.modalRealisasi = real;
      if (prev !== null) patch.modalPrevRealisasi = prev;
      matched++;
    } else if (cat === 'B.6' || uraian.includes('bantuan sosial') || uraian.includes('bansos') || uraian.includes('(57)')) {
      if (angg !== null) patch.bansosAnggaran = angg;
      if (real !== null) patch.bansosRealisasi = real;
      if (prev !== null) patch.bansosPrevRealisasi = prev;
      matched++;
    }
  }

  if (matched > 0) {
    result.lraPatch = { ...(result.lraPatch ?? {}), ...patch };
    return true;
  }
  warnings.push('Lembar LRA tidak menemukan baris akun B.1–B.6 yang cocok.');
  return false;
}

function parseNeracaRows(rows: unknown[][], result: ImportParseResult, warnings: string[]): boolean {
  const hdrIdx = findHeaderRowIndex(rows, ['uraian', 'cat']);
  if (hdrIdx === -1) return false;
  const headers = (rows[hdrIdx] ?? []).map(normalizeTextKey);
  const colUraian = findColumnIndex(headers, ['uraian', 'akun']);
  const colCat = findColumnIndex(headers, ['cat', 'kode']);

  // Numeric columns: usually column 3 is current period, column 4 is comparative
  let colCur = findColumnIndex(headers, ['berjalan', 'periode ini', 'saldo akhir', 'semester', 'triwulan', 'bulan', 'tahun']);
  if (colCur === -1) {
    colCur = colCat !== -1 ? colCat + 1 : colUraian + 1;
  }
  let colPrev = headers.findIndex(
    (h, idx) => idx > colCur && (h.includes('lalu') || h.includes('komparatif') || h.includes('desember') || h.includes('202')),
  );
  if (colPrev === -1 && headers.length > colCur + 1) {
    colPrev = colCur + 1;
  }

  const curPatch: Partial<NeracaValues> = {};
  const prevPatch: Partial<NeracaValues> = {};
  let matched = 0;

  for (let i = hdrIdx + 1; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const uraianRaw = String(row[colUraian] ?? '').trim();
    const uraian = uraianRaw.toLowerCase();
    const cat = colCat !== -1 ? String(row[colCat] ?? '').trim().toUpperCase() : '';
    if (!uraian && !cat) continue;
    if (
      uraian.startsWith('jumlah ') ||
      uraian.startsWith('selisih ') ||
      uraian === 'aset lancar' ||
      uraian === 'aset tetap' ||
      uraian === 'aset lainnya' ||
      uraian === 'kewajiban jangka pendek'
    ) {
      continue;
    }

    const entry =
      NERACA_CAT_MAP.find((item) => item.cat === cat) ??
      NERACA_CAT_MAP.find((item) => {
        const lbl = item.label.toLowerCase();
        return uraian === lbl || (lbl.length > 6 && uraian.includes(lbl));
      });

    if (!entry) continue;

    const curVal = colCur !== -1 ? parseIndonesianNumber(row[colCur]) : null;
    const prevVal = colPrev !== -1 ? parseIndonesianNumber(row[colPrev]) : null;

    if (curVal !== null) {
      curPatch[entry.key] = entry.absOnly ? Math.abs(curVal) : curVal;
      matched++;
    }
    if (prevVal !== null) {
      prevPatch[entry.key] = entry.absOnly ? Math.abs(prevVal) : prevVal;
    }
  }

  if (matched > 0) {
    result.neracaCurrentPatch = { ...(result.neracaCurrentPatch ?? {}), ...curPatch };
    result.neracaPreviousPatch = { ...(result.neracaPreviousPatch ?? {}), ...prevPatch };
    return true;
  }
  warnings.push('Lembar Neraca tidak menemukan baris akun C.1–C.30 yang cocok.');
  return false;
}

function parseLoLpeRows(rows: unknown[][], result: ImportParseResult, warnings: string[]): { loMatched: boolean; lpeMatched: boolean } {
  const hdrIdx = findHeaderRowIndex(rows, ['uraian', 'cat']);
  if (hdrIdx === -1) return { loMatched: false, lpeMatched: false };

  const headers = (rows[hdrIdx] ?? []).map(normalizeTextKey);
  const colUraian = findColumnIndex(headers, ['uraian', 'pos']);
  const colCat = findColumnIndex(headers, ['cat', 'kode']);
  let colCur = findColumnIndex(headers, ['berjalan', 'periode ini', 'semester', 'triwulan', 'bulan', 'tahun']);
  if (colCur === -1) colCur = colCat !== -1 ? colCat + 1 : colUraian + 1;
  let colPrev = colCur + 1;
  if (colPrev >= headers.length) colPrev = -1;

  const loCurPatch: Partial<LoValues> = {};
  const loPrevPatch: Partial<LoValues> = {};
  const lpePatch: Partial<LpeData> = {};
  let loCount = 0;
  let lpeCount = 0;

  for (let i = hdrIdx + 1; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const uraian = String(row[colUraian] ?? '').trim().toLowerCase();
    const cat = colCat !== -1 ? String(row[colCat] ?? '').trim().toUpperCase() : '';
    if (!uraian && !cat) continue;
    if (
      uraian.startsWith('surplus / (defisit) kegiatan operasional') ||
      uraian.startsWith('surplus / (defisit) lo') ||
      uraian === 'ekuitas akhir' ||
      uraian.startsWith('selisih lpe') ||
      uraian.startsWith('uraian laporan')
    ) {
      continue;
    }

    const curVal = colCur !== -1 ? parseIndonesianNumber(row[colCur]) : null;
    const prevVal = colPrev !== -1 ? parseIndonesianNumber(row[colPrev]) : null;

    // Match LO lines
    const loEntry =
      LO_CAT_MAP.find((item) => item.cat === cat) ??
      LO_CAT_MAP.find((item) => uraian.includes(item.label.toLowerCase()));

    if (loEntry) {
      if (curVal !== null) {
        loCurPatch[loEntry.key] = curVal;
        loCount++;
      }
      if (prevVal !== null) {
        loPrevPatch[loEntry.key] = prevVal;
      }
      continue;
    }

    if (cat === 'D.11' || uraian.includes('kegiatan non operasional')) {
      if (curVal !== null) {
        loCurPatch.surplusPelepasanAset = curVal;
        loCurPatch.surplusNonOpsLainnya = 0;
        loCount++;
      }
      if (prevVal !== null) {
        loPrevPatch.surplusPelepasanAset = prevVal;
        loPrevPatch.surplusNonOpsLainnya = 0;
      }
      continue;
    }

    // Match LPE lines
    if (cat === 'E.1' || uraian === 'ekuitas awal') {
      if (curVal !== null) {
        lpePatch.ekuitasAwal = curVal;
        lpeCount++;
      }
      if (prevVal !== null) lpePatch.prevEkuitasAwal = prevVal;
    } else if (cat === 'E.3' || uraian.includes('koreksi menambah')) {
      if (curVal !== null) {
        lpePatch.koreksiKebijakan = 0;
        lpePatch.penyesuaianNilaiAset = curVal;
        lpePatch.koreksiPersediaan = 0;
        lpePatch.selisihRevaluasi = 0;
        lpePatch.koreksiAsetNonRevaluasi = 0;
        lpePatch.reklasifikasiLainnya = 0;
        lpeCount++;
      }
      if (prevVal !== null) lpePatch.prevKoreksiTotal = prevVal;
    } else if (cat === 'E.3A' || uraian.includes('koreksi kebijakan')) {
      if (curVal !== null) { lpePatch.koreksiKebijakan = curVal; lpeCount++; }
    } else if (cat === 'E.3B' || uraian.includes('penyesuaian nilai aset')) {
      if (curVal !== null) { lpePatch.penyesuaianNilaiAset = curVal; lpeCount++; }
    } else if (cat === 'E.3C' || uraian.includes('koreksi persediaan')) {
      if (curVal !== null) { lpePatch.koreksiPersediaan = curVal; lpeCount++; }
    } else if (cat === 'E.3D' || uraian.includes('selisih revaluasi')) {
      if (curVal !== null) { lpePatch.selisihRevaluasi = curVal; lpeCount++; }
    } else if (cat === 'E.3E' || uraian.includes('non-revaluasi')) {
      if (curVal !== null) { lpePatch.koreksiAsetNonRevaluasi = curVal; lpeCount++; }
    } else if (cat === 'E.3F' || uraian.includes('reklasifikasi')) {
      if (curVal !== null) { lpePatch.reklasifikasiLainnya = curVal; lpeCount++; }
    } else if (cat === 'E.4' || uraian.includes('transaksi antar entitas')) {
      if (curVal !== null) {
        lpePatch.ddel = curVal;
        lpePatch.dkel = 0;
        lpePatch.transferMasuk = 0;
        lpePatch.transferKeluar = 0;
        lpePatch.pengesahanHibah = 0;
        lpeCount++;
      }
      if (prevVal !== null) lpePatch.prevAntarEntitasTotal = prevVal;
    } else if (cat === 'E.4A' || uraian.includes('ditagihkan ke entitas lain') || uraian === 'ddel') {
      if (curVal !== null) { lpePatch.ddel = curVal; lpeCount++; }
    } else if (cat === 'E.4B' || uraian.includes('diterima dari entitas lain') || uraian === 'dkel') {
      if (curVal !== null) { lpePatch.dkel = curVal; lpeCount++; }
    } else if (cat === 'E.4C' || uraian.includes('transfer masuk')) {
      if (curVal !== null) { lpePatch.transferMasuk = curVal; lpeCount++; }
    } else if (cat === 'E.4D' || uraian.includes('transfer keluar')) {
      if (curVal !== null) { lpePatch.transferKeluar = curVal; lpeCount++; }
    } else if (cat === 'E.4E' || uraian.includes('hibah')) {
      if (curVal !== null) { lpePatch.pengesahanHibah = curVal; lpeCount++; }
    }
  }

  if (loCount > 0) {
    result.loCurrentPatch = { ...(result.loCurrentPatch ?? {}), ...loCurPatch };
    result.loPreviousPatch = { ...(result.loPreviousPatch ?? {}), ...loPrevPatch };
  }
  if (lpeCount > 0) {
    result.lpePatch = { ...(result.lpePatch ?? {}), ...lpePatch };
  }
  if (loCount === 0 && lpeCount === 0) {
    warnings.push('Lembar LO & LPE tidak menemukan pos D.1–E.4 yang cocok.');
  }
  return { loMatched: loCount > 0, lpeMatched: lpeCount > 0 };
}

function parseBmnRingkasanRows(rows: unknown[][], result: ImportParseResult): boolean {
  const hdrIdx = findHeaderRowIndex(rows, ['kode akun', 'uraian bmn', 'saldo awal']);
  if (hdrIdx === -1) return false;

  const headers = (rows[hdrIdx] ?? []).map(normalizeTextKey);
  if (!headers.some((h) => h.includes('kode akun') || h.includes('uraian bmn') || h.includes('kelompok'))) {
    return false;
  }

  const colKode = findColumnIndex(headers, ['kode akun', 'kode']);
  const colUraian = findColumnIndex(headers, ['uraian']);
  const colKel = findColumnIndex(headers, ['kelompok', 'kategori']);
  const colAwal = findColumnIndex(headers, ['saldo awal']);
  const colTambah = findColumnIndex(headers, ['mutasi tambah', 'tambah']);
  const colKurang = findColumnIndex(headers, ['mutasi kurang', 'kurang']);

  const parsed: BmnRingkasanRow[] = [];
  for (let i = hdrIdx + 1; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const kode = colKode !== -1 ? String(row[colKode] ?? '').trim() : '';
    const uraian = colUraian !== -1 ? String(row[colUraian] ?? '').trim() : '';
    if (!kode && !uraian) break;
    if (kode.toUpperCase() === 'TOTAL' || uraian.toLowerCase().startsWith('total intrakomptabel')) break;
    if (kode.toUpperCase().includes('KODE BRG')) break;

    const saldoAwal = colAwal !== -1 ? (parseIndonesianNumber(row[colAwal]) ?? 0) : 0;
    const mutasiTambah = colTambah !== -1 ? (parseIndonesianNumber(row[colTambah]) ?? 0) : 0;
    const mutasiKurang = colKurang !== -1 ? (parseIndonesianNumber(row[colKurang]) ?? 0) : 0;
    const kelRaw = colKel !== -1 ? String(row[colKel] ?? '').trim().toLowerCase() : '';
    const kategori: BmnRingkasanRow['kategori'] =
      kelRaw.includes('persediaan') || kode === '1171'
        ? 'persediaan'
        : kelRaw.includes('ekstra') || kode.includes('EK')
          ? 'ekstrakomptabel'
          : 'intrakomptabel';

    parsed.push({
      id: `imp-ring-${kode || i}`,
      kodeAkun: kode,
      uraianAkun: uraian || kode,
      kategori,
      saldoAwal,
      mutasiTambah,
      mutasiKurang,
    });
  }

  if (parsed.length > 0) {
    result.bmnRingkasanRows = parsed;
    return true;
  }
  return false;
}

function parseBmnPersediaanRows(rows: unknown[][], result: ImportParseResult): boolean {
  const hdrIdx = findHeaderRowIndex(rows, ['kode brg', 'kode barang', 'pembelian', 'm02']);
  if (hdrIdx === -1) return false;

  const headers = (rows[hdrIdx] ?? []).map(normalizeTextKey);
  const colKode = findColumnIndex(headers, ['kode brg', 'kode barang', 'kode']);
  const colUraian = findColumnIndex(headers, ['uraian']);
  const colAwal = findColumnIndex(headers, ['saldo awal']);
  const colBeli = findColumnIndex(headers, ['pembelian', 'm02']);
  const colTfMasuk = findColumnIndex(headers, ['transfer masuk', 'm03', 'masuk lain']);
  const colHibah = findColumnIndex(headers, ['hibah masuk', 'm04']);
  const colPakai = findColumnIndex(headers, ['pemakaian', 'k01']);
  const colTfKeluar = findColumnIndex(headers, ['transfer keluar', 'k02']);
  const colHapus = findColumnIndex(headers, ['penghapusan', 'k04']);
  const colOpname = findColumnIndex(headers, ['opname', 'penyesuaian']);

  const parsed: BmnPersediaanMutasiRow[] = [];
  for (let i = hdrIdx + 1; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const kode = colKode !== -1 ? String(row[colKode] ?? '').trim() : '';
    const uraian = colUraian !== -1 ? String(row[colUraian] ?? '').trim() : '';
    if (!kode && !uraian) continue;
    if (kode.toUpperCase() === 'TOTAL' || uraian.toLowerCase().startsWith('jumlah ')) break;

    parsed.push({
      id: `imp-pers-${kode || i}`,
      kodeBarang: kode,
      uraian: uraian || kode,
      saldoAwal: colAwal !== -1 ? (parseIndonesianNumber(row[colAwal]) ?? 0) : 0,
      pembelianM02: colBeli !== -1 ? (parseIndonesianNumber(row[colBeli]) ?? 0) : 0,
      transferMasukM03: colTfMasuk !== -1 ? (parseIndonesianNumber(row[colTfMasuk]) ?? 0) : 0,
      hibahMasukM04: colHibah !== -1 ? (parseIndonesianNumber(row[colHibah]) ?? 0) : 0,
      pemakaianK01: colPakai !== -1 ? (parseIndonesianNumber(row[colPakai]) ?? 0) : 0,
      transferKeluarK02: colTfKeluar !== -1 ? (parseIndonesianNumber(row[colTfKeluar]) ?? 0) : 0,
      penghapusanK04: colHapus !== -1 ? (parseIndonesianNumber(row[colHapus]) ?? 0) : 0,
      penyesuaianOpname: colOpname !== -1 ? (parseIndonesianNumber(row[colOpname]) ?? 0) : 0,
    });
  }

  if (parsed.length > 0) {
    result.bmnPersediaanRows = parsed;
    return true;
  }
  return false;
}

function parseBmnAsetTetapRows(rows: unknown[][], result: ImportParseResult): boolean {
  const hdrIdx = findHeaderRowIndex(rows, ['kode bidang', 'uraian bidang', 'akum. penyusutan', 'akumulasi penyusutan']);
  if (hdrIdx === -1) return false;

  const headers = (rows[hdrIdx] ?? []).map(normalizeTextKey);
  const colKode = findColumnIndex(headers, ['kode bidang', 'bidang', 'kode']);
  const colUraian = findColumnIndex(headers, ['uraian bidang', 'uraian']);
  const colKel = findColumnIndex(headers, ['kelompok']);
  const colQtyAwal = findColumnIndex(headers, ['kuantitas awal', 'unit awal']);
  const colQtyAkhir = findColumnIndex(headers, ['kuantitas akhir', 'unit akhir', 'unit']);
  const colNilaiAwal = findColumnIndex(headers, ['nilai awal', 'saldo awal']);
  const colTambah = findColumnIndex(headers, ['mutasi tambah', 'tambah']);
  const colKurang = findColumnIndex(headers, ['mutasi kurang', 'kurang']);
  const colMutasiNeto = findColumnIndex(headers, ['mutasi neto']);
  const colAkum = findColumnIndex(headers, ['akumulasi penyusutan', 'akum. penyusutan']);
  const colBaik = findColumnIndex(headers, ['baik']);
  const colRr = findColumnIndex(headers, ['rusak ringan']);
  const colRb = findColumnIndex(headers, ['rusak berat']);

  const parsed: BmnAsetTetapBidangRow[] = [];
  for (let i = hdrIdx + 1; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const kode = colKode !== -1 ? String(row[colKode] ?? '').trim() : '';
    const uraian = colUraian !== -1 ? String(row[colUraian] ?? '').trim() : '';
    if (!kode && !uraian) break;
    if (kode.toUpperCase() === 'TABEL 65' || kode.toUpperCase() === 'TOTAL') break;

    const mutNeto = colMutasiNeto !== -1 ? (parseIndonesianNumber(row[colMutasiNeto]) ?? 0) : 0;
    const tambah = colTambah !== -1 ? (parseIndonesianNumber(row[colTambah]) ?? 0) : mutNeto > 0 ? mutNeto : 0;
    const kurang = colKurang !== -1 ? (parseIndonesianNumber(row[colKurang]) ?? 0) : mutNeto < 0 ? Math.abs(mutNeto) : 0;

    const kelRaw = colKel !== -1 ? String(row[colKel] ?? '').trim().toLowerCase() : '';
    const kelompok: BmnAsetTetapBidangRow['kelompok'] =
      kelRaw === 'tanah' ||
      kelRaw === 'peralatan_mesin' ||
      kelRaw === 'gedung_bangunan' ||
      kelRaw === 'jij' ||
      kelRaw === 'atl' ||
      kelRaw === 'kdp'
        ? kelRaw
        : inferBmnKelompok(kode, uraian);

    const qtyAkhir = colQtyAkhir !== -1 ? (parseIndonesianNumber(row[colQtyAkhir]) ?? 0) : 0;
    parsed.push({
      id: `imp-at-${kode || i}`,
      kodeBidang: kode,
      uraianBidang: uraian || kode,
      kelompok,
      kuantitasAwal: colQtyAwal !== -1 ? (parseIndonesianNumber(row[colQtyAwal]) ?? qtyAkhir) : qtyAkhir,
      kuantitasAkhir: qtyAkhir,
      nilaiAwal: colNilaiAwal !== -1 ? (parseIndonesianNumber(row[colNilaiAwal]) ?? 0) : 0,
      mutasiTambah: tambah,
      mutasiKurang: kurang,
      akumulasiPenyusutan: colAkum !== -1 ? Math.abs(parseIndonesianNumber(row[colAkum]) ?? 0) : 0,
      kondisiBaik: colBaik !== -1 ? (parseIndonesianNumber(row[colBaik]) ?? qtyAkhir) : qtyAkhir,
      kondisiRusakRingan: colRr !== -1 ? (parseIndonesianNumber(row[colRr]) ?? 0) : 0,
      kondisiRusakBerat: colRb !== -1 ? (parseIndonesianNumber(row[colRb]) ?? 0) : 0,
    });
  }

  if (parsed.length > 0) {
    result.bmnAsetTetapRows = parsed;
    return true;
  }
  return false;
}

function parseBmnRekonsiliasiRows(rows: unknown[][], result: ImportParseResult): boolean {
  const hdrIdx = findHeaderRowIndex(rows, ['laporan barang', 'laporan keuangan']);
  if (hdrIdx === -1) return false;

  const headers = (rows[hdrIdx] ?? []).map(normalizeTextKey);
  const colKode = findColumnIndex(headers, ['kode']);
  const colUraian = findColumnIndex(headers, ['uraian']);
  const colBrg = findColumnIndex(headers, ['laporan barang']);
  const colKeu = findColumnIndex(headers, ['laporan keuangan']);
  const colKet = findColumnIndex(headers, ['keterangan', 'penjelasan']);

  const parsed: BmnRekonsiliasiRow[] = [];
  for (let i = hdrIdx + 1; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const kode = colKode !== -1 ? String(row[colKode] ?? '').trim() : '';
    const uraian = colUraian !== -1 ? String(row[colUraian] ?? '').trim() : '';
    if (!kode && !uraian) break;
    if (kode.toUpperCase() === 'TOTAL' || uraian.toLowerCase().startsWith('jumlah rekonsiliasi')) break;

    parsed.push({
      id: `imp-rek-${kode || i}`,
      kodeAkun: kode,
      uraian: uraian || kode,
      nilaiLaporanBarang: colBrg !== -1 ? (parseIndonesianNumber(row[colBrg]) ?? 0) : 0,
      nilaiLaporanKeuangan: colKeu !== -1 ? (parseIndonesianNumber(row[colKeu]) ?? 0) : 0,
      penjelasanSelisih: colKet !== -1 ? String(row[colKet] ?? '').trim() : '',
    });
  }

  if (parsed.length > 0) {
    result.bmnRekonsiliasiRows = parsed;
    return true;
  }
  return false;
}

function parseBmnLainnyaPspRows(rows: unknown[][], result: ImportParseResult): boolean {
  const hdrIdx = findHeaderRowIndex(rows, ['kode parameter', 'parameter', 'nilai', 'tabel 67']);
  const start = hdrIdx === -1 ? 0 : hdrIdx + 1;
  const headers = hdrIdx !== -1 ? (rows[hdrIdx] ?? []).map(normalizeTextKey) : [];
  const colKey = headers.length ? findColumnIndex(headers, ['kode', 'parameter', 'key']) : 0;
  const colVal = headers.length ? findColumnIndex(headers, ['nilai', 'jumlah', 'value']) : 2;
  const colNote = headers.length ? findColumnIndex(headers, ['catatan', 'keterangan']) : 3;

  const lainnyaPatch: Partial<BmnAsetLainnyaData> = {};
  const pspPatch: Partial<BmnPspPengelolaanData> = {};
  let count = 0;

  const numKeysLainnya: Array<keyof BmnAsetLainnyaData> = [
    'kemitraanPihakKetiga',
    'asetTakBerwujudBruto',
    'akumulasiAmortisasiAtb',
    'asetDihentikanOperasionalBruto',
    'akumulasiPenyusutanDihentikan',
    'unitDihentikan',
    'ekstrakomptabelBruto',
    'akumulasiPenyusutanEkstra',
  ];
  const numKeysPsp: Array<keyof BmnPspPengelolaanData> = [
    'pspSudahUnit',
    'pspSudahNilai',
    'pspBelumUnit',
    'pspBelumNilai',
    'penggunaanNilai',
    'pemanfaatanNilai',
    'pemindahtangananNilai',
    'penghapusanNilai',
    'bmnIdleNilai',
    'rusakBeratUnit',
    'rusakBeratNilai',
    'hilangUnit',
    'temuanBpkImbNup',
  ];

  for (let i = start; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const keyRaw = String(row[colKey === -1 ? 0 : colKey] ?? '').trim();
    if (!keyRaw) continue;
    const valRaw = row[colVal === -1 ? 2 : colVal];
    const num = parseIndonesianNumber(valRaw);
    const note = colNote !== -1 ? String(row[colNote] ?? '').trim() : '';

    const matchedLainnya = numKeysLainnya.find((k) => k.toLowerCase() === keyRaw.toLowerCase());
    if (matchedLainnya && num !== null) {
      (lainnyaPatch as Record<string, number>)[matchedLainnya] = num;
      count++;
      continue;
    }

    const matchedPsp = numKeysPsp.find((k) => k.toLowerCase() === keyRaw.toLowerCase());
    if (matchedPsp && num !== null) {
      (pspPatch as Record<string, number>)[matchedPsp] = num;
      count++;
      continue;
    }

    // Also support exported PSP-01..BPK-01 codes from BMN_AsetTetap_Rekon_PSP
    const upper = keyRaw.toUpperCase();
    const unitExport = parseIndonesianNumber(row[2]);
    const nilaiExport = parseIndonesianNumber(row[3]);
    const noteExport = String(row[6] ?? note).trim();
    if (upper === 'PSP-01') {
      if (unitExport !== null) pspPatch.pspSudahUnit = unitExport;
      if (nilaiExport !== null) pspPatch.pspSudahNilai = nilaiExport;
      count++;
    } else if (upper === 'PSP-02') {
      if (unitExport !== null) pspPatch.pspBelumUnit = unitExport;
      if (nilaiExport !== null) pspPatch.pspBelumNilai = nilaiExport;
      if (noteExport) pspPatch.catatanPsp = noteExport;
      count++;
    } else if (upper === 'KEL-01' && nilaiExport !== null) {
      pspPatch.pemanfaatanNilai = nilaiExport;
      count++;
    } else if (upper === 'RB-01') {
      if (unitExport !== null) pspPatch.rusakBeratUnit = unitExport;
      if (nilaiExport !== null) pspPatch.rusakBeratNilai = nilaiExport;
      if (noteExport) pspPatch.langkahStrategis = noteExport;
      count++;
    } else if (upper === 'BPK-01') {
      if (unitExport !== null) pspPatch.temuanBpkImbNup = unitExport;
      if (noteExport) pspPatch.tindakLanjutBpk = noteExport;
      count++;
    }
  }

  if (count > 0) {
    if (Object.keys(lainnyaPatch).length > 0) {
      result.bmnLainnyaPatch = { ...(result.bmnLainnyaPatch ?? {}), ...lainnyaPatch };
    }
    if (Object.keys(pspPatch).length > 0) {
      result.bmnPspPatch = { ...(result.bmnPspPatch ?? {}), ...pspPatch };
    }
    return true;
  }
  return false;
}

export function buildChangesPreview(
  current: ReportWorkspaceData,
  parsed: ImportParseResult,
): ImportChangePreview[] {
  const changes: ImportChangePreview[] = [];

  if (parsed.lraPatch) {
    const lraFields: Array<{ key: keyof LraData; kode: string; label: string }> = [
      { key: 'pnbpAnggaran', kode: 'B.1-A', label: 'PNBP — Anggaran' },
      { key: 'pnbpRealisasi', kode: 'B.1-R', label: 'PNBP — Realisasi' },
      { key: 'pegawaiAnggaran', kode: 'B.3-A', label: 'Belanja Pegawai (51) — Anggaran' },
      { key: 'pegawaiRealisasi', kode: 'B.3-R', label: 'Belanja Pegawai (51) — Realisasi' },
      { key: 'barangAnggaran', kode: 'B.4-A', label: 'Belanja Barang (52) — Anggaran' },
      { key: 'barangRealisasi', kode: 'B.4-R', label: 'Belanja Barang (52) — Realisasi' },
      { key: 'modalAnggaran', kode: 'B.5-A', label: 'Belanja Modal (53) — Anggaran' },
      { key: 'modalRealisasi', kode: 'B.5-R', label: 'Belanja Modal (53) — Realisasi' },
      { key: 'bansosAnggaran', kode: 'B.6-A', label: 'Belanja Bansos (57) — Anggaran' },
      { key: 'bansosRealisasi', kode: 'B.6-R', label: 'Belanja Bansos (57) — Realisasi' },
    ];
    for (const f of lraFields) {
      const nextVal = parsed.lraPatch[f.key];
      if (typeof nextVal === 'number') {
        const oldVal = Number(current.lra[f.key] ?? 0);
        changes.push({
          sectionId: 'calk_lra',
          sectionLabel: 'CaLK — I. LRA',
          kode: f.kode,
          uraian: f.label,
          nilaiLama: oldVal,
          nilaiBaru: nextVal,
          selisih: nextVal - oldVal,
        });
      }
    }
  }

  if (parsed.neracaCurrentPatch) {
    for (const item of NERACA_CAT_MAP) {
      const nextVal = parsed.neracaCurrentPatch[item.key];
      if (typeof nextVal === 'number') {
        const oldVal = current.neraca.current[item.key];
        changes.push({
          sectionId: 'calk_neraca',
          sectionLabel: 'CaLK — II. Neraca',
          kode: item.cat,
          uraian: item.label,
          nilaiLama: oldVal,
          nilaiBaru: nextVal,
          selisih: nextVal - oldVal,
        });
      }
    }
  }

  if (parsed.loCurrentPatch) {
    for (const item of LO_CAT_MAP) {
      const nextVal = parsed.loCurrentPatch[item.key];
      if (typeof nextVal === 'number') {
        const oldVal = current.lo.current[item.key];
        changes.push({
          sectionId: 'calk_lo',
          sectionLabel: 'CaLK — III. LO',
          kode: item.cat,
          uraian: item.label,
          nilaiLama: oldVal,
          nilaiBaru: nextVal,
          selisih: nextVal - oldVal,
        });
      }
    }
  }

  if (parsed.lpePatch) {
    const lpeMap: Array<{ key: keyof LpeData; kode: string; label: string }> = [
      { key: 'ekuitasAwal', kode: 'E.1', label: 'Ekuitas Awal' },
      { key: 'koreksiKebijakan', kode: 'E.3a', label: 'Koreksi Perubahan Kebijakan Akuntansi' },
      { key: 'penyesuaianNilaiAset', kode: 'E.3b', label: 'Penyesuaian Nilai Aset / Koreksi Ekuitas' },
      { key: 'koreksiPersediaan', kode: 'E.3c', label: 'Koreksi Nilai Persediaan' },
      { key: 'selisihRevaluasi', kode: 'E.3d', label: 'Selisih Revaluasi Aset Tetap' },
      { key: 'ddel', kode: 'E.4a', label: 'Ditagihkan ke Entitas Lain (DDEL)' },
      { key: 'dkel', kode: 'E.4b', label: 'Diterima dari Entitas Lain (DKEL)' },
      { key: 'transferMasuk', kode: 'E.4c', label: 'Transfer Masuk BMN' },
      { key: 'transferKeluar', kode: 'E.4d', label: 'Transfer Keluar BMN' },
      { key: 'pengesahanHibah', kode: 'E.4e', label: 'Pengesahan Hibah Langsung' },
    ];
    for (const f of lpeMap) {
      const nextVal = parsed.lpePatch[f.key];
      if (typeof nextVal === 'number') {
        const oldVal = Number(current.lpe[f.key] ?? 0);
        changes.push({
          sectionId: 'calk_lpe',
          sectionLabel: 'CaLK — IV. LPE',
          kode: f.kode,
          uraian: f.label,
          nilaiLama: oldVal,
          nilaiBaru: nextVal,
          selisih: nextVal - oldVal,
        });
      }
    }
  }

  if (parsed.bmnRingkasanRows) {
    for (const row of parsed.bmnRingkasanRows) {
      const existing = current.bmnRingkasan.find((r) => r.kodeAkun === row.kodeAkun);
      const oldEnd = existing ? calculateBmnRingkasanSaldoAkhir(existing) : 0;
      const newEnd = calculateBmnRingkasanSaldoAkhir(row);
      changes.push({
        sectionId: 'bmn_ringkasan',
        sectionLabel: 'BMN — Ringkasan',
        kode: row.kodeAkun,
        uraian: `${row.uraianAkun} (Saldo Akhir)`,
        nilaiLama: oldEnd,
        nilaiBaru: newEnd,
        selisih: newEnd - oldEnd,
      });
    }
  }

  if (parsed.bmnPersediaanRows) {
    for (const row of parsed.bmnPersediaanRows) {
      const existing = current.bmnPersediaan.find((r) => r.kodeBarang === row.kodeBarang);
      const oldEnd = existing
        ? existing.saldoAwal + existing.pembelianM02 + existing.transferMasukM03 + existing.hibahMasukM04 - existing.pemakaianK01 - existing.transferKeluarK02 - existing.penghapusanK04 + existing.penyesuaianOpname
        : 0;
      const newEnd =
        row.saldoAwal + row.pembelianM02 + row.transferMasukM03 + row.hibahMasukM04 - row.pemakaianK01 - row.transferKeluarK02 - row.penghapusanK04 + row.penyesuaianOpname;
      changes.push({
        sectionId: 'bmn_persediaan',
        sectionLabel: 'BMN — Persediaan',
        kode: row.kodeBarang,
        uraian: row.uraian,
        nilaiLama: oldEnd,
        nilaiBaru: newEnd,
        selisih: newEnd - oldEnd,
      });
    }
  }

  if (parsed.bmnAsetTetapRows) {
    for (const row of parsed.bmnAsetTetapRows) {
      const existing = current.bmnAsetTetap.find((r) => r.kodeBidang === row.kodeBidang);
      const oldEnd = existing ? existing.nilaiAwal + existing.mutasiTambah - existing.mutasiKurang : 0;
      const newEnd = row.nilaiAwal + row.mutasiTambah - row.mutasiKurang;
      changes.push({
        sectionId: 'bmn_aset_tetap',
        sectionLabel: 'BMN — Aset Tetap',
        kode: row.kodeBidang,
        uraian: row.uraianBidang,
        nilaiLama: oldEnd,
        nilaiBaru: newEnd,
        selisih: newEnd - oldEnd,
      });
    }
  }

  if (parsed.bmnRekonsiliasiRows) {
    for (const row of parsed.bmnRekonsiliasiRows) {
      const existing = current.bmnRekonsiliasi.find((r) => r.kodeAkun === row.kodeAkun);
      const oldVal = existing ? existing.nilaiLaporanBarang : 0;
      changes.push({
        sectionId: 'bmn_rekonsiliasi',
        sectionLabel: 'BMN — Tabel 65',
        kode: row.kodeAkun,
        uraian: `${row.uraian} (Lap. Barang)`,
        nilaiLama: oldVal,
        nilaiBaru: row.nilaiLaporanBarang,
        selisih: row.nilaiLaporanBarang - oldVal,
      });
    }
  }

  if (parsed.bmnLainnyaPatch || parsed.bmnPspPatch) {
    if (parsed.bmnPspPatch?.pspSudahNilai !== undefined) {
      changes.push({
        sectionId: 'bmn_lainnya_psp',
        sectionLabel: 'BMN — Aset Lainnya & PSP',
        kode: 'PSP-01',
        uraian: 'Nilai BMN Sudah PSP',
        nilaiLama: current.bmnPsp.pspSudahNilai,
        nilaiBaru: parsed.bmnPspPatch.pspSudahNilai,
        selisih: parsed.bmnPspPatch.pspSudahNilai - current.bmnPsp.pspSudahNilai,
      });
    }
    if (parsed.bmnLainnyaPatch?.asetDihentikanOperasionalBruto !== undefined) {
      changes.push({
        sectionId: 'bmn_lainnya_psp',
        sectionLabel: 'BMN — Aset Lainnya & PSP',
        kode: '166112',
        uraian: 'BMN Dihentikan dari Operasional (Bruto)',
        nilaiLama: current.bmnLainnya.asetDihentikanOperasionalBruto,
        nilaiBaru: parsed.bmnLainnyaPatch.asetDihentikanOperasionalBruto,
        selisih:
          parsed.bmnLainnyaPatch.asetDihentikanOperasionalBruto -
          current.bmnLainnya.asetDihentikanOperasionalBruto,
      });
    }
  }

  return changes;
}

export function parseImportMatrices(params: {
  fileName: string;
  fileType: 'xlsx' | 'csv';
  sheets: SheetMatrix[];
  currentReport: ReportWorkspaceData;
  csvHint?: CsvImportHint;
  targetScope?: ImportTargetScope;
}): ImportParseResult {
  const { fileName, fileType, sheets, currentReport, csvHint = 'auto', targetScope = 'all' } = params;
  const warnings: string[] = [];

  const result: ImportParseResult = {
    fileName,
    fileType,
    detectedFormatLabel: fileType === 'xlsx' ? 'Workbook Excel CaLK & BMN' : 'File CSV/TSV Data Dukung',
    detectedSections: [],
    warnings,
    changes: [],
    calkFieldCount: 0,
    bmnRowCount: 0,
  };

  for (const sheet of sheets) {
    const name = sheet.name.toLowerCase();
    const flatSample = sheet.rows.slice(0, 15).flat().map(normalizeTextKey).join(' ');

    const allowCalk = targetScope === 'all' || targetScope === 'calk';
    const allowBmn = targetScope === 'all' || targetScope === 'bmn';

    if (fileType === 'csv' && csvHint !== 'auto') {
      if (csvHint === 'calk_lra' && allowCalk) parseLraRows(sheet.rows, result, warnings);
      else if (csvHint === 'calk_neraca' && allowCalk) parseNeracaRows(sheet.rows, result, warnings);
      else if (csvHint === 'calk_lo_lpe' && allowCalk) parseLoLpeRows(sheet.rows, result, warnings);
      else if (csvHint === 'bmn_ringkasan' && allowBmn) parseBmnRingkasanRows(sheet.rows, result);
      else if (csvHint === 'bmn_persediaan' && allowBmn) parseBmnPersediaanRows(sheet.rows, result);
      else if (csvHint === 'bmn_aset_tetap' && allowBmn) parseBmnAsetTetapRows(sheet.rows, result);
      else if (csvHint === 'bmn_rekonsiliasi' && allowBmn) parseBmnRekonsiliasiRows(sheet.rows, result);
      continue;
    }

    // Multi-sheet or auto-detection
    if (allowCalk && (name.includes('lra') || (flatSample.includes('anggaran') && flatSample.includes('b.1')))) {
      parseLraRows(sheet.rows, result, warnings);
    }
    if (allowCalk && (name.includes('neraca') || flatSample.includes('c.1') || flatSample.includes('aset lancar'))) {
      parseNeracaRows(sheet.rows, result, warnings);
    }
    if (
      allowCalk &&
      (name.includes('lo') || name.includes('lpe') || flatSample.includes('d.1') || flatSample.includes('e.1'))
    ) {
      parseLoLpeRows(sheet.rows, result, warnings);
    }
    if (
      allowBmn &&
      (name.includes('ringkasan') || flatSample.includes('kode akun') || flatSample.includes('mutasi tambah'))
    ) {
      parseBmnRingkasanRows(sheet.rows, result);
    }
    if (
      allowBmn &&
      (name.includes('persediaan') || flatSample.includes('m02') || flatSample.includes('kode brg') || flatSample.includes('kode barang'))
    ) {
      parseBmnPersediaanRows(sheet.rows, result);
    }
    if (
      allowBmn &&
      (name.includes('asettetap') || name.includes('aset_tetap') || flatSample.includes('kode bidang') || flatSample.includes('uraian bidang bmn'))
    ) {
      parseBmnAsetTetapRows(sheet.rows, result);
    }
    if (
      allowBmn &&
      (name.includes('rekon') || name.includes('tabel 65') || (flatSample.includes('laporan barang') && flatSample.includes('laporan keuangan')))
    ) {
      parseBmnRekonsiliasiRows(sheet.rows, result);
    }
    if (
      allowBmn &&
      (name.includes('lainnya') || name.includes('psp') || flatSample.includes('tabel 67') || flatSample.includes('psp-01'))
    ) {
      parseBmnLainnyaPspRows(sheet.rows, result);
    }
  }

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
    result.detectedFormatLabel = 'Format Tidak Dikenali';
    warnings.push(
      'Tidak ada tabel CaLK atau BMN yang terpetakan. Gunakan Template Resmi SIMPEL atau pastikan header kolom sesuai standar SAKTI/SIMAK-BMN.',
    );
  } else {
    const hasCalk = sections.some((s) => s.startsWith('calk_'));
    const hasBmn = sections.some((s) => s.startsWith('bmn_'));
    result.detectedFormatLabel =
      hasCalk && hasBmn
        ? 'Data Dukung Terpadu (CaLK + CaLBMN)'
        : hasCalk
          ? 'Data Dukung Laporan Keuangan (CaLK)'
          : 'Data Dukung Laporan BMN (CaLBMN)';
  }

  return result;
}

export function applyImportToReport(
  report: ReportWorkspaceData,
  parsed: ImportParseResult,
  options: ImportApplyOptions,
): ReportWorkspaceData {
  const next = structuredClone(report);
  const selected = new Set(options.selectedSections);

  if (selected.has('calk_lra') && parsed.lraPatch) {
    next.lra = { ...next.lra, ...parsed.lraPatch };
  }

  if (selected.has('calk_neraca')) {
    if (parsed.neracaCurrentPatch) {
      next.neraca.current = { ...next.neraca.current, ...parsed.neracaCurrentPatch };
    }
    if (parsed.neracaPreviousPatch) {
      next.neraca.previous = { ...next.neraca.previous, ...parsed.neracaPreviousPatch };
    }
  }

  if (selected.has('calk_lo')) {
    if (parsed.loCurrentPatch) {
      next.lo.current = { ...next.lo.current, ...parsed.loCurrentPatch };
    }
    if (parsed.loPreviousPatch) {
      next.lo.previous = { ...next.lo.previous, ...parsed.loPreviousPatch };
    }
  }

  if (selected.has('calk_lpe') && parsed.lpePatch) {
    next.lpe = { ...next.lpe, ...parsed.lpePatch };
  }

  if (selected.has('bmn_ringkasan') && parsed.bmnRingkasanRows) {
    if (options.mergeMode === 'replace') {
      next.bmnRingkasan = parsed.bmnRingkasanRows;
    } else {
      const merged = [...next.bmnRingkasan];
      for (const imp of parsed.bmnRingkasanRows) {
        const idx = merged.findIndex((r) => r.kodeAkun === imp.kodeAkun);
        if (idx !== -1) {
          merged[idx] = { ...merged[idx], ...imp, id: merged[idx].id };
        } else {
          merged.push(imp);
        }
      }
      next.bmnRingkasan = merged;
    }
  }

  if (selected.has('bmn_persediaan') && parsed.bmnPersediaanRows) {
    if (options.mergeMode === 'replace') {
      next.bmnPersediaan = parsed.bmnPersediaanRows;
    } else {
      const merged = [...next.bmnPersediaan];
      for (const imp of parsed.bmnPersediaanRows) {
        const idx = merged.findIndex((r) => r.kodeBarang === imp.kodeBarang);
        if (idx !== -1) {
          merged[idx] = { ...merged[idx], ...imp, id: merged[idx].id };
        } else {
          merged.push(imp);
        }
      }
      next.bmnPersediaan = merged;
    }
  }

  if (selected.has('bmn_aset_tetap') && parsed.bmnAsetTetapRows) {
    if (options.mergeMode === 'replace') {
      next.bmnAsetTetap = parsed.bmnAsetTetapRows;
    } else {
      const merged = [...next.bmnAsetTetap];
      for (const imp of parsed.bmnAsetTetapRows) {
        const idx = merged.findIndex((r) => r.kodeBidang === imp.kodeBidang);
        if (idx !== -1) {
          merged[idx] = { ...merged[idx], ...imp, id: merged[idx].id };
        } else {
          merged.push(imp);
        }
      }
      next.bmnAsetTetap = merged;
    }
  }

  if (selected.has('bmn_rekonsiliasi') && parsed.bmnRekonsiliasiRows) {
    if (options.mergeMode === 'replace') {
      next.bmnRekonsiliasi = parsed.bmnRekonsiliasiRows;
    } else {
      const merged = [...next.bmnRekonsiliasi];
      for (const imp of parsed.bmnRekonsiliasiRows) {
        const idx = merged.findIndex((r) => r.kodeAkun === imp.kodeAkun);
        if (idx !== -1) {
          merged[idx] = { ...merged[idx], ...imp, id: merged[idx].id };
        } else {
          merged.push(imp);
        }
      }
      next.bmnRekonsiliasi = merged;
    }
  }

  if (selected.has('bmn_lainnya_psp')) {
    if (parsed.bmnLainnyaPatch) {
      next.bmnLainnya = { ...next.bmnLainnya, ...parsed.bmnLainnyaPatch };
    }
    if (parsed.bmnPspPatch) {
      next.bmnPsp = { ...next.bmnPsp, ...parsed.bmnPspPatch };
    }
  }

  if (options.autoSyncReconcile) {
    // Sinkronkan Nilai Laporan Keuangan pada Tabel 65 dari Neraca Berjalan
    const keuByAkun: Record<string, number> = {
      '1171': next.neraca.current.persediaan,
      '1311': next.neraca.current.tanah,
      '1321': next.neraca.current.peralatanDanMesin,
      '1331': next.neraca.current.gedungDanBangunan,
      '1341': next.neraca.current.jalanIrigasiJaringan,
      '1351': next.neraca.current.asetTetapLainnya,
      '1361': next.neraca.current.kdp,
      '137': next.neraca.current.akumulasiPenyusutanAt,
      '1621': next.neraca.current.asetTidakBerwujud,
      '166112': next.neraca.current.asetLainLain,
    };
    const ringMap = new Map<string, number>();
    for (const r of next.bmnRingkasan) {
      ringMap.set(r.kodeAkun, calculateBmnRingkasanSaldoAkhir(r));
    }
    const totalAkumAt = next.bmnAsetTetap.reduce((s, r) => s + r.akumulasiPenyusutan, 0);

    next.bmnRekonsiliasi = next.bmnRekonsiliasi.map((row) => {
      const updated = { ...row };
      if (keuByAkun[row.kodeAkun] !== undefined) {
        updated.nilaiLaporanKeuangan = keuByAkun[row.kodeAkun];
      }
      if (row.kodeAkun === '137' && totalAkumAt > 0) {
        updated.nilaiLaporanBarang = totalAkumAt;
      } else if (ringMap.has(row.kodeAkun)) {
        updated.nilaiLaporanBarang = ringMap.get(row.kodeAkun)!;
      }
      if (Math.round(updated.nilaiLaporanBarang - updated.nilaiLaporanKeuangan) === 0) {
        updated.penjelasanSelisih = 'Sesuai (Nihil Selisih)';
      }
      return updated;
    });
  }

  next.updatedAtIso = new Date().toISOString();
  return next;
}
