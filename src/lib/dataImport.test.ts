import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyImportToReport,
  parseCsvToMatrix,
  parseImportMatrices,
  parseIndonesianNumber,
} from './dataImport.ts';
import { buildTemplateDataDukungWorkbook, readXlsxToMatrices } from './dataImportExcel.ts';
import { createSeedReports, DEFAULT_SATKER_PROFILE } from './seedData.ts';

test('parseIndonesianNumber handles Rupiah, accounting parentheses, thousand dots, and decimals', () => {
  assert.equal(parseIndonesianNumber('Rp 1.425.000.000'), 1_425_000_000);
  assert.equal(parseIndonesianNumber('(48.730.000.000)'), -48_730_000_000);
  assert.equal(parseIndonesianNumber('1.250.500,75'), 1_250_500.75);
  assert.equal(parseIndonesianNumber('1,250,500.75'), 1_250_500.75);
  assert.equal(parseIndonesianNumber('-'), null);
  assert.equal(parseIndonesianNumber(450000), 450000);
});

test('parseCsvToMatrix and parseImportMatrices update BMN Tabel 65 Rekonsiliasi', () => {
  const reports = createSeedReports();
  const triwulan = reports[1]; // Triwulan III

  const csv = [
    '\uFEFFKode;Uraian Akun Rekonsiliasi;Laporan Barang;Laporan Keuangan;Penjelasan Selisih',
    '1171;Persediaan (Barang Konsumsi & Suku Cadang);512.000.000;512.000.000;Sudah direkonsiliasi',
    '1321;Peralatan dan Mesin;59.100.000.000;59.100.000.000;Sesuai SAKTI',
  ].join('\n');

  const matrix = parseCsvToMatrix(csv);
  const parsed = parseImportMatrices({
    fileName: 'rekon_t65.csv',
    fileType: 'csv',
    sheets: [{ name: 'rekon_t65.csv', rows: matrix }],
    currentReport: triwulan,
    csvHint: 'auto',
    targetScope: 'bmn',
  });

  assert.ok(parsed.detectedSections.includes('bmn_rekonsiliasi'));
  assert.equal(parsed.bmnRekonsiliasiRows?.length, 2);

  const updated = applyImportToReport(triwulan, parsed, {
    selectedSections: ['bmn_rekonsiliasi'],
    mergeMode: 'merge',
    autoSyncReconcile: false,
  });

  const row1171 = updated.bmnRekonsiliasi.find((r) => r.kodeAkun === '1171');
  assert.equal(row1171?.nilaiLaporanBarang, 512_000_000);
  assert.equal(row1171?.nilaiLaporanKeuangan, 512_000_000);
});

test('Full Excel template round-trip parses CaLK & BMN sheets and updates report cleanly', async () => {
  const reports = createSeedReports();
  const sem1 = reports[0];
  const buffer = await buildTemplateDataDukungWorkbook(sem1, DEFAULT_SATKER_PROFILE);
  const sheets = await readXlsxToMatrices(buffer);

  assert.equal(sheets.length, 8);

  // Simulate user editing Belanja Barang realisasi in CaLK_LRA & Akum Penyusutan in CaLK_Neraca (negative notation)
  const lraSheet = sheets.find((s) => s.name === 'CaLK_LRA')!;
  const barangRow = lraSheet.rows.find((r) => String(r[0]) === 'B.4')!;
  barangRow[3] = 12_100_000_000;

  const neracaSheet = sheets.find((s) => s.name === 'CaLK_Neraca')!;
  const akmRow = neracaSheet.rows.find((r) => String(r[0]) === 'C.21')!;
  akmRow[2] = -49_000_000_000;

  const persSheet = sheets.find((s) => s.name === 'BMN_Persediaan')!;
  persSheet.rows[1][3] = 95_000_000; // pembelianM02 changed

  const parsed = parseImportMatrices({
    fileName: 'data_dukung_edit.xlsx',
    fileType: 'xlsx',
    sheets,
    currentReport: sem1,
    targetScope: 'all',
  });

  assert.ok(parsed.detectedSections.includes('calk_lra'));
  assert.ok(parsed.detectedSections.includes('calk_neraca'));
  assert.ok(parsed.detectedSections.includes('bmn_persediaan'));
  assert.equal(parsed.lraPatch?.barangRealisasi, 12_100_000_000);
  // Contra-asset stored as positive magnitude
  assert.equal(parsed.neracaCurrentPatch?.akumulasiPenyusutanAt, 49_000_000_000);

  const updated = applyImportToReport(sem1, parsed, {
    selectedSections: parsed.detectedSections,
    mergeMode: 'merge',
    autoSyncReconcile: true,
  });

  assert.equal(updated.lra.barangRealisasi, 12_100_000_000);
  assert.equal(updated.neraca.current.akumulasiPenyusutanAt, 49_000_000_000);
  assert.equal(updated.bmnPersediaan[0].pembelianM02, 95_000_000);
  const rek137 = updated.bmnRekonsiliasi.find((r) => r.kodeAkun === '137');
  assert.equal(rek137?.nilaiLaporanKeuangan, 49_000_000_000);
});

test('targetScope strictly filters CaLK vs BMN parsing', async () => {
  const reports = createSeedReports();
  const sem1 = reports[0];
  const buffer = await buildTemplateDataDukungWorkbook(sem1, DEFAULT_SATKER_PROFILE);
  const sheets = await readXlsxToMatrices(buffer);

  const calkOnly = parseImportMatrices({
    fileName: 'all.xlsx',
    fileType: 'xlsx',
    sheets,
    currentReport: sem1,
    targetScope: 'calk',
  });
  assert.ok(calkOnly.detectedSections.every((s) => s.startsWith('calk_')));

  const bmnOnly = parseImportMatrices({
    fileName: 'all.xlsx',
    fileType: 'xlsx',
    sheets,
    currentReport: sem1,
    targetScope: 'bmn',
  });
  assert.ok(bmnOnly.detectedSections.every((s) => s.startsWith('bmn_')));
});
