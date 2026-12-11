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

test('parseIndonesianNumber handles trailing comma from government PDF exports', () => {
  assert.equal(parseIndonesianNumber('18.684.160.613,'), 18_684_160_613);
  assert.equal(parseIndonesianNumber('Rp195.857.158.194,'), 195_857_158_194);
  assert.equal(parseIndonesianNumber('(29.994.631.247,)'), -29_994_631_247);
});

test('Real CaLK PDF parses LRA, Neraca, LO, and LPE cleanly', async () => {
  const fs = await import('node:fs');
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const { groupPdfItemsIntoRows, parsePdfPages } = await import('./dataImportPdfParser.ts');

  const data = new Uint8Array(fs.readFileSync('public/assets/aistudio/CaLK_dan_SPTJM_dfaba0ce.pdf'));
  const loadingTask = pdfjs.getDocument({ data, verbosity: 0 });
  const doc = await loadingTask.promise;
  const pages = [];
  for (let p = 1; p <= Math.min(doc.numPages, 12); p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const items = tc.items.flatMap((it) =>
      'str' in it && it.str.trim().length > 0
        ? [{ x: it.transform[4], y: it.transform[5], width: it.width, str: it.str }]
        : [],
    );
    pages.push({ pageNumber: p, rows: groupPdfItemsIntoRows(items) });
  }
  await loadingTask.destroy();

  const reports = createSeedReports();
  const triwulan = reports[1];
  const parsed = parsePdfPages({
    fileName: 'CaLK_dan_SPTJM_dfaba0ce.pdf',
    pages,
    currentReport: triwulan,
    targetScope: 'all',
  });

  assert.equal(parsed.fileType, 'pdf');
  assert.ok(parsed.detectedSections.includes('calk_lra'));
  assert.ok(parsed.detectedSections.includes('calk_neraca'));
  assert.ok(parsed.detectedSections.includes('calk_lo'));
  assert.ok(parsed.detectedSections.includes('calk_lpe'));

  assert.equal(parsed.lraPatch?.pnbpRealisasi, 4_033_834);
  assert.equal(parsed.lraPatch?.pegawaiAnggaran, 14_993_348_000);
  assert.equal(parsed.lraPatch?.pegawaiRealisasi, 10_874_211_890);
  assert.equal(parsed.lraPatch?.modalRealisasi, 150_404_500);

  assert.equal(parsed.neracaCurrentPatch?.kasBendaharaPengeluaran, 300_000_000);
  assert.equal(parsed.neracaCurrentPatch?.persediaan, 724_241_280);
  assert.equal(parsed.neracaCurrentPatch?.tanah, 36_787_450_219);
  assert.equal(parsed.neracaCurrentPatch?.akumulasiPenyusutanAt, 84_898_352_433);
  assert.equal(parsed.neracaCurrentPatch?.ekuitas, 110_617_181_283);

  assert.equal(parsed.loCurrentPatch?.pendapatanPnbpLo, 4_722_973);
  assert.equal(parsed.loCurrentPatch?.bebanPegawai, 11_324_591_535);
  assert.equal(parsed.loCurrentPatch?.bebanPenyusutanAmortisasi, 3_982_131_827);

  assert.equal(parsed.lpePatch?.ekuitasAwal, 115_096_774_210);
  assert.equal(parsed.lpePatch?.ddel, 25_515_038_320);
});

test('Real LBMN PDF parses Ringkasan BMN, Persediaan, Tabel 65, and PSP', async () => {
  const fs = await import('node:fs');
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const { groupPdfItemsIntoRows, parsePdfPages } = await import('./dataImportPdfParser.ts');

  const data = new Uint8Array(
    fs.readFileSync('public/assets/aistudio/signed_file_LAPORAN_BARANG_MILIK_NEGARA_2026_semester_1.pdf_cleaned_O3CBGYm_5aca881a.pdf'),
  );
  const loadingTask = pdfjs.getDocument({ data, verbosity: 0 });
  const doc = await loadingTask.promise;
  const pages = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const items = tc.items.flatMap((it) =>
      'str' in it && it.str.trim().length > 0
        ? [{ x: it.transform[4], y: it.transform[5], width: it.width, str: it.str }]
        : [],
    );
    pages.push({ pageNumber: p, rows: groupPdfItemsIntoRows(items) });
  }
  await loadingTask.destroy();

  const reports = createSeedReports();
  const sem1 = reports[0];
  const parsed = parsePdfPages({
    fileName: 'LBMN_Sem1_2026.pdf',
    pages,
    currentReport: sem1,
    targetScope: 'bmn',
  });

  assert.ok(parsed.detectedSections.includes('bmn_ringkasan'));
  assert.ok(parsed.detectedSections.includes('bmn_persediaan'));
  assert.ok(parsed.detectedSections.includes('bmn_rekonsiliasi'));
  assert.ok(parsed.detectedSections.includes('bmn_lainnya_psp'));

  const tanah = parsed.bmnRingkasanRows?.find((r) => r.kodeAkun === '1311');
  assert.equal(tanah?.saldoAwal, 36_787_450_219);

  const permes = parsed.bmnRingkasanRows?.find((r) => r.kodeAkun === '1321');
  assert.equal(permes?.saldoAwal, 77_892_252_696);
  assert.equal(permes?.mutasiTambah, 452_548_500);

  const rekTanah = parsed.bmnRekonsiliasiRows?.find((r) => r.kodeAkun === '1311');
  assert.equal(rekTanah?.nilaiLaporanBarang, 34_457_681_219);
  assert.equal(parsed.bmnPspPatch?.pspSudahNilai, 178_232_511_332);
  assert.equal(parsed.bmnPspPatch?.pspBelumNilai, 1_082_848_901);
});
