import ExcelJS from 'exceljs';
import { formatPeriodLabel } from './calculations.ts';
import type { SheetMatrix } from './dataImport.ts';
import type { ReportWorkspaceData, SatkerProfile } from './types.ts';

function extractCellScalar(raw: ExcelJS.CellValue): unknown {
  if (raw === null || raw === undefined) return '';
  if (typeof raw === 'object') {
    if ('result' in raw && raw.result !== undefined) {
      return raw.result;
    }
    if ('richText' in raw && Array.isArray(raw.richText)) {
      return raw.richText.map((r) => r.text).join('');
    }
    if ('text' in raw && typeof raw.text === 'string') {
      return raw.text;
    }
    if (raw instanceof Date) {
      return raw.toISOString().slice(0, 10);
    }
  }
  return raw;
}

export async function readXlsxToMatrices(buffer: ArrayBuffer): Promise<SheetMatrix[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const sheets: SheetMatrix[] = [];

  wb.eachSheet((ws) => {
    const rows: unknown[][] = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const vals: unknown[] = [];
      const count = row.cellCount;
      for (let c = 1; c <= count; c++) {
        vals.push(extractCellScalar(row.getCell(c).value));
      }
      rows.push(vals);
    });
    sheets.push({ name: ws.name, rows });
  });

  return sheets;
}

const HDR_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF1E3A8A' },
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
};

function styleHeaderRow(row: ExcelJS.Row, colCount: number) {
  row.height = 24;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.fill = HDR_FILL;
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.border = THIN_BORDER;
    cell.alignment = { vertical: 'middle', horizontal: c <= 2 ? 'left' : 'center', wrapText: true };
  }
}

function styleDataRow(row: ExcelJS.Row, colCount: number, numCols: number[]) {
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.border = THIN_BORDER;
    cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } };
    if (numCols.includes(c)) {
      cell.numFmt = '#,##0;(#,##0);0';
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
    } else {
      cell.alignment = { vertical: 'middle', horizontal: 'left' };
    }
  }
}

export async function buildTemplateDataDukungWorkbook(
  report: ReportWorkspaceData,
  satker: SatkerProfile,
): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = satker.namaSatker;
  wb.created = new Date();

  const pInfo = formatPeriodLabel(report.periodType, report.periodValue, report.fiscalYear);

  // 1. CaLK_LRA
  const wsLra = wb.addWorksheet('CaLK_LRA');
  wsLra.columns = [{ width: 10 }, { width: 40 }, { width: 20 }, { width: 20 }, { width: 20 }];
  wsLra.addRow([`TEMPLATE DATA DUKUNG LRA — ${satker.namaSatker} (${pInfo.shortLabel})`]);
  const lraHdr = wsLra.addRow(['Cat.', 'Uraian Pos LRA', 'Anggaran', 'Realisasi Berjalan', 'Realisasi Tahun Lalu']);
  styleHeaderRow(lraHdr, 5);
  const lraData: Array<[string, string, number, number, number]> = [
    ['B.1', 'Penerimaan Negara Bukan Pajak (PNBP)', report.lra.pnbpAnggaran, report.lra.pnbpRealisasi, report.lra.pnbpPrevRealisasi],
    ['B.3', 'Belanja Pegawai (51)', report.lra.pegawaiAnggaran, report.lra.pegawaiRealisasi, report.lra.pegawaiPrevRealisasi],
    ['B.4', 'Belanja Barang (52)', report.lra.barangAnggaran, report.lra.barangRealisasi, report.lra.barangPrevRealisasi],
    ['B.5', 'Belanja Modal (53)', report.lra.modalAnggaran, report.lra.modalRealisasi, report.lra.modalPrevRealisasi],
    ['B.6', 'Belanja Bantuan Sosial (57)', report.lra.bansosAnggaran, report.lra.bansosRealisasi, report.lra.bansosPrevRealisasi],
  ];
  lraData.forEach((d) => {
    const r = wsLra.addRow(d);
    styleDataRow(r, 5, [3, 4, 5]);
  });

  // 2. CaLK_Neraca
  const wsNer = wb.addWorksheet('CaLK_Neraca');
  wsNer.columns = [{ width: 10 }, { width: 46 }, { width: 22 }, { width: 22 }];
  wsNer.addRow([`TEMPLATE DATA DUKUNG NERACA — ${satker.namaSatker} (${pInfo.shortLabel})`]);
  const nerHdr = wsNer.addRow(['Cat.', 'Uraian Akun Neraca', 'Saldo Berjalan', 'Saldo Komparatif Tahun Lalu']);
  styleHeaderRow(nerHdr, 4);
  const nc = report.neraca.current;
  const np = report.neraca.previous;
  const nerData: Array<[string, string, number, number]> = [
    ['C.1', 'Kas di Bendahara Pengeluaran', nc.kasBendaharaPengeluaran, np.kasBendaharaPengeluaran],
    ['C.2', 'Kas di Bendahara Penerimaan', nc.kasBendaharaPenerimaan, np.kasBendaharaPenerimaan],
    ['C.3', 'Kas Lainnya dan Setara Kas', nc.kasLainnyaSetaraKas, np.kasLainnyaSetaraKas],
    ['C.4', 'Piutang Bukan Pajak', nc.piutangBukanPajak, np.piutangBukanPajak],
    ['C.5', 'Bagian Lancar Tuntutan Perbendaharaan/TGR', nc.bagianLancarTpTgr, np.bagianLancarTpTgr],
    ['C.6', 'Bagian Lancar Tagihan Penjualan Angsuran', nc.bagianLancarTpa, np.bagianLancarTpa],
    ['C.7', 'Penyisihan Piutang Tidak Tertagih - Lancar', nc.penyisihanPiutangLancar, np.penyisihanPiutangLancar],
    ['C.8', 'Belanja Dibayar di Muka', nc.belanjaDibayarDimuka, np.belanjaDibayarDimuka],
    ['C.9', 'Uang Muka Belanja', nc.uangMukaBelanja, np.uangMukaBelanja],
    ['C.10', 'Pendapatan yang Masih Harus Diterima', nc.pendapatanMasihHarusDiterima, np.pendapatanMasihHarusDiterima],
    ['C.11', 'Persediaan', nc.persediaan, np.persediaan],
    ['C.12', 'Tagihan Tuntutan Perbendaharaan/TGR', nc.tagihanTpTgr, np.tagihanTpTgr],
    ['C.13', 'Tagihan Penjualan Angsuran Jangka Panjang', nc.tpaJangkaPanjang, np.tpaJangkaPanjang],
    ['C.14', 'Penyisihan Piutang Jangka Panjang', nc.penyisihanPiutangJp, np.penyisihanPiutangJp],
    ['C.15', 'Tanah', nc.tanah, np.tanah],
    ['C.16', 'Peralatan dan Mesin', nc.peralatanDanMesin, np.peralatanDanMesin],
    ['C.17', 'Gedung dan Bangunan', nc.gedungDanBangunan, np.gedungDanBangunan],
    ['C.18', 'Jalan, Irigasi, dan Jaringan', nc.jalanIrigasiJaringan, np.jalanIrigasiJaringan],
    ['C.19', 'Aset Tetap Lainnya', nc.asetTetapLainnya, np.asetTetapLainnya],
    ['C.20', 'Konstruksi Dalam Pengerjaan (KDP)', nc.kdp, np.kdp],
    ['C.21', 'Akumulasi Penyusutan Aset Tetap', nc.akumulasiPenyusutanAt, np.akumulasiPenyusutanAt],
    ['C.22', 'Aset Tidak Berwujud', nc.asetTidakBerwujud, np.asetTidakBerwujud],
    ['C.23', 'Aset Lain-Lain', nc.asetLainLain, np.asetLainLain],
    ['C.24', 'Akumulasi Amortisasi Aset Lainnya', nc.akumulasiAmortisasiAsetLainnya, np.akumulasiAmortisasiAsetLainnya],
    ['C.25', 'Uang Muka dari KPPN', nc.uangMukaKppn, np.uangMukaKppn],
    ['C.26', 'Utang kepada Pihak Ketiga', nc.utangPihakKetiga, np.utangPihakKetiga],
    ['C.27', 'Utang yang Belum Ditagihkan', nc.utangBelumDitagihkan, np.utangBelumDitagihkan],
    ['C.28', 'Pendapatan Diterima di Muka', nc.pendapatanDiterimaDimuka, np.pendapatanDiterimaDimuka],
    ['C.29', 'Beban yang Masih Harus Dibayar', nc.bebanMasihHarusDibayar, np.bebanMasihHarusDibayar],
    ['C.30', 'Ekuitas', nc.ekuitas, np.ekuitas],
  ];
  nerData.forEach((d) => {
    const r = wsNer.addRow(d);
    styleDataRow(r, 4, [3, 4]);
  });

  // 3. CaLK_LO_LPE
  const wsLoLpe = wb.addWorksheet('CaLK_LO_LPE');
  wsLoLpe.columns = [{ width: 10 }, { width: 48 }, { width: 22 }, { width: 22 }];
  wsLoLpe.addRow([`TEMPLATE DATA DUKUNG LO & LPE — ${satker.namaSatker}`]);
  const loHdr = wsLoLpe.addRow(['Cat.', 'Uraian Pos LO & LPE', 'Nilai Berjalan', 'Nilai Komparatif Tahun Lalu']);
  styleHeaderRow(loHdr, 4);
  const lc = report.lo.current;
  const lp = report.lo.previous;
  const loLpeData: Array<[string, string, number, number]> = [
    ['D.1', 'Pendapatan Negara Bukan Pajak (PNBP - LO)', lc.pendapatanPnbpLo, lp.pendapatanPnbpLo],
    ['D.2', 'Beban Pegawai', lc.bebanPegawai, lp.bebanPegawai],
    ['D.3', 'Beban Persediaan', lc.bebanPersediaan, lp.bebanPersediaan],
    ['D.4', 'Beban Barang dan Jasa', lc.bebanBarangJasa, lp.bebanBarangJasa],
    ['D.5', 'Beban Pemeliharaan', lc.bebanPemeliharaan, lp.bebanPemeliharaan],
    ['D.6', 'Beban Perjalanan Dinas', lc.bebanPerjalananDinas, lp.bebanPerjalananDinas],
    ['D.7', 'Beban Barang untuk Diserahkan ke Masyarakat', lc.bebanBarangMasyarakat, lp.bebanBarangMasyarakat],
    ['D.8', 'Beban Bantuan Sosial', lc.bebanBansos, lp.bebanBansos],
    ['D.9', 'Beban Penyusutan dan Amortisasi', lc.bebanPenyusutanAmortisasi, lp.bebanPenyusutanAmortisasi],
    ['D.10', 'Beban Penyisihan Piutang Tak Tertagih', lc.bebanPenyisihanPiutang, lp.bebanPenyisihanPiutang],
    ['D.11A', 'Surplus/(Defisit) Pelepasan Aset Non Lancar', lc.surplusPelepasanAset, lp.surplusPelepasanAset],
    ['D.11B', 'Surplus/(Defisit) Kegiatan Non Operasional Lainnya', lc.surplusNonOpsLainnya, lp.surplusNonOpsLainnya],
    ['D.12', 'Pos Luar Biasa', lc.posLuarBiasa, lp.posLuarBiasa],
    ['E.1', 'Ekuitas Awal', report.lpe.ekuitasAwal, report.lpe.prevEkuitasAwal],
    ['E.3A', 'Koreksi Perubahan Kebijakan Akuntansi', report.lpe.koreksiKebijakan, 0],
    ['E.3B', 'Penyesuaian Nilai Aset', report.lpe.penyesuaianNilaiAset, 0],
    ['E.3C', 'Koreksi Nilai Persediaan', report.lpe.koreksiPersediaan, 0],
    ['E.3D', 'Selisih Revaluasi Aset Tetap', report.lpe.selisihRevaluasi, 0],
    ['E.4A', 'Ditagihkan ke Entitas Lain (DDEL)', report.lpe.ddel, 0],
    ['E.4B', 'Diterima dari Entitas Lain (DKEL)', report.lpe.dkel, 0],
    ['E.4C', 'Transfer Masuk BMN', report.lpe.transferMasuk, 0],
    ['E.4D', 'Transfer Keluar BMN', report.lpe.transferKeluar, 0],
    ['E.4E', 'Pengesahan Hibah Langsung', report.lpe.pengesahanHibah, 0],
  ];
  loLpeData.forEach((d) => {
    const r = wsLoLpe.addRow(d);
    styleDataRow(r, 4, [3, 4]);
  });

  // 4. BMN_Ringkasan
  const wsRing = wb.addWorksheet('BMN_Ringkasan');
  wsRing.columns = [{ width: 14 }, { width: 42 }, { width: 18 }, { width: 20 }, { width: 20 }, { width: 20 }];
  const ringHdr = wsRing.addRow(['Kode Akun', 'Uraian BMN', 'Kelompok', 'Saldo Awal', 'Mutasi Tambah', 'Mutasi Kurang']);
  styleHeaderRow(ringHdr, 6);
  report.bmnRingkasan.forEach((item) => {
    const r = wsRing.addRow([
      item.kodeAkun,
      item.uraianAkun,
      item.kategori,
      item.saldoAwal,
      item.mutasiTambah,
      item.mutasiKurang,
    ]);
    styleDataRow(r, 6, [4, 5, 6]);
  });

  // 5. BMN_Persediaan
  const wsPers = wb.addWorksheet('BMN_Persediaan');
  wsPers.columns = [
    { width: 16 }, { width: 34 }, { width: 16 }, { width: 16 }, { width: 16 },
    { width: 16 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 16 },
  ];
  const persHdr = wsPers.addRow([
    'Kode Barang', 'Uraian Persediaan', 'Saldo Awal', 'Pembelian M02', 'Transfer Masuk M03',
    'Hibah Masuk M04', 'Pemakaian K01', 'Transfer Keluar K02', 'Penghapusan K04', 'Penyesuaian Opname',
  ]);
  styleHeaderRow(persHdr, 10);
  report.bmnPersediaan.forEach((item) => {
    const r = wsPers.addRow([
      item.kodeBarang,
      item.uraian,
      item.saldoAwal,
      item.pembelianM02,
      item.transferMasukM03,
      item.hibahMasukM04,
      item.pemakaianK01,
      item.transferKeluarK02,
      item.penghapusanK04,
      item.penyesuaianOpname,
    ]);
    styleDataRow(r, 10, [3, 4, 5, 6, 7, 8, 9, 10]);
  });

  // 6. BMN_AsetTetap
  const wsAt = wb.addWorksheet('BMN_AsetTetap');
  wsAt.columns = [
    { width: 14 }, { width: 34 }, { width: 16 }, { width: 14 }, { width: 14 }, { width: 18 },
    { width: 18 }, { width: 18 }, { width: 18 }, { width: 12 }, { width: 14 }, { width: 14 },
  ];
  const atHdr = wsAt.addRow([
    'Kode Bidang', 'Uraian Bidang BMN', 'Kelompok', 'Kuantitas Awal', 'Kuantitas Akhir',
    'Nilai Awal', 'Mutasi Tambah', 'Mutasi Kurang', 'Akumulasi Penyusutan',
    'Kondisi Baik', 'Rusak Ringan', 'Rusak Berat',
  ]);
  styleHeaderRow(atHdr, 12);
  report.bmnAsetTetap.forEach((item) => {
    const r = wsAt.addRow([
      item.kodeBidang,
      item.uraianBidang,
      item.kelompok,
      item.kuantitasAwal,
      item.kuantitasAkhir,
      item.nilaiAwal,
      item.mutasiTambah,
      item.mutasiKurang,
      item.akumulasiPenyusutan,
      item.kondisiBaik,
      item.kondisiRusakRingan,
      item.kondisiRusakBerat,
    ]);
    styleDataRow(r, 12, [4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  // 7. BMN_Rekonsiliasi_T65
  const wsRek = wb.addWorksheet('BMN_Rekonsiliasi_T65');
  wsRek.columns = [{ width: 14 }, { width: 42 }, { width: 22 }, { width: 22 }, { width: 36 }];
  const rekHdr = wsRek.addRow(['Kode', 'Uraian Akun Rekonsiliasi', 'Laporan Barang', 'Laporan Keuangan', 'Penjelasan Selisih']);
  styleHeaderRow(rekHdr, 5);
  report.bmnRekonsiliasi.forEach((item) => {
    const r = wsRek.addRow([
      item.kodeAkun,
      item.uraian,
      item.nilaiLaporanBarang,
      item.nilaiLaporanKeuangan,
      item.penjelasanSelisih,
    ]);
    styleDataRow(r, 5, [3, 4]);
  });

  // 8. BMN_Lainnya_PSP
  const wsPsp = wb.addWorksheet('BMN_Lainnya_PSP');
  wsPsp.columns = [{ width: 32 }, { width: 42 }, { width: 20 }];
  const pspHdr = wsPsp.addRow(['Kode Parameter', 'Uraian Aset Lainnya & PSP', 'Nilai']);
  styleHeaderRow(pspHdr, 3);
  const pspRows: Array<[string, string, number]> = [
    ['kemitraanPihakKetiga', 'Kemitraan dengan Pihak Ketiga (Rp)', report.bmnLainnya.kemitraanPihakKetiga],
    ['asetTakBerwujudBruto', 'Aset Tak Berwujud Bruto (Rp)', report.bmnLainnya.asetTakBerwujudBruto],
    ['akumulasiAmortisasiAtb', 'Akumulasi Amortisasi ATB (Rp)', report.bmnLainnya.akumulasiAmortisasiAtb],
    ['asetDihentikanOperasionalBruto', 'BMN Dihentikan dari Operasional Bruto (Rp)', report.bmnLainnya.asetDihentikanOperasionalBruto],
    ['akumulasiPenyusutanDihentikan', 'Akumulasi Penyusutan BMN Dihentikan (Rp)', report.bmnLainnya.akumulasiPenyusutanDihentikan],
    ['unitDihentikan', 'Jumlah Unit BMN Dihentikan', report.bmnLainnya.unitDihentikan],
    ['ekstrakomptabelBruto', 'BMN Ekstrakomptabel Bruto (Rp)', report.bmnLainnya.ekstrakomptabelBruto],
    ['akumulasiPenyusutanEkstra', 'Akumulasi Penyusutan Ekstrakomptabel (Rp)', report.bmnLainnya.akumulasiPenyusutanEkstra],
    ['pspSudahUnit', 'BMN Sudah Ditetapkan Status Penggunaan (Unit)', report.bmnPsp.pspSudahUnit],
    ['pspSudahNilai', 'BMN Sudah Ditetapkan Status Penggunaan (Rp)', report.bmnPsp.pspSudahNilai],
    ['pspBelumUnit', 'BMN Belum Ditetapkan Status Penggunaan (Unit)', report.bmnPsp.pspBelumUnit],
    ['pspBelumNilai', 'BMN Belum Ditetapkan Status Penggunaan (Rp)', report.bmnPsp.pspBelumNilai],
    ['pemanfaatanNilai', 'Nilai BMN dalam Pemanfaatan (Rp)', report.bmnPsp.pemanfaatanNilai],
    ['rusakBeratUnit', 'BMN Kondisi Rusak Berat (Unit)', report.bmnPsp.rusakBeratUnit],
    ['rusakBeratNilai', 'BMN Kondisi Rusak Berat (Rp)', report.bmnPsp.rusakBeratNilai],
    ['temuanBpkImbNup', 'Temuan BPK IMB/PBG (NUP)', report.bmnPsp.temuanBpkImbNup],
  ];
  pspRows.forEach((d) => {
    const r = wsPsp.addRow(d);
    styleDataRow(r, 3, [3]);
  });

  const rawBuffer = await wb.xlsx.writeBuffer();
  return rawBuffer instanceof ArrayBuffer
    ? rawBuffer
    : Uint8Array.from(rawBuffer as Uint8Array).buffer;
}

export async function downloadTemplateDataDukungExcel(
  report: ReportWorkspaceData,
  satker: SatkerProfile,
): Promise<string> {
  const buffer = await buildTemplateDataDukungWorkbook(report, satker);
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const pInfo = formatPeriodLabel(report.periodType, report.periodValue, report.fiscalYear);
  const slug = pInfo.shortLabel.replace(/[^a-zA-Z0-9]+/g, '_');
  const filename = `Template_Data_Dukung_CaLK_BMN_${satker.kodeSatker}_${slug}.xlsx`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return filename;
}

export function downloadTemplateCsvSample(
  report: ReportWorkspaceData,
  satker: SatkerProfile,
): string {
  const lines: string[] = [
    'Kode;Uraian Akun Rekonsiliasi;Laporan Barang;Laporan Keuangan;Penjelasan Selisih',
    ...report.bmnRekonsiliasi.map(
      (r) =>
        `${r.kodeAkun};${r.uraian};${r.nilaiLaporanBarang};${r.nilaiLaporanKeuangan};${r.penjelasanSelisih || 'Sesuai'}`,
    ),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const filename = `Template_CSV_Tabel65_BMN_${satker.kodeSatker}.csv`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
