import ExcelJS from 'exceljs';
import {
  calculateAsetTetapRowAkhir,
  calculateBmnRingkasanSaldoAkhir,
  calculateBmnSummary,
  calculateLoSummary,
  calculateLpeSummary,
  calculateLraSummary,
  calculateNeracaSummary,
  calculatePersediaanRowAkhir,
  formatPeriodLabel,
} from '../lib/calculations.ts';
import type { ReportWorkspaceData, SatkerProfile } from '../lib/types.ts';

const NAVY_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF002060' },
};

const KKP_BLUE_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF9BC2E6' },
};

const YELLOW_HEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFFFFF00' },
};

const AMBER_TOTAL_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFFFC000' },
};

const SUBTLE_GRAY_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF1F5F9' },
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FF334155' } },
  left: { style: 'thin', color: { argb: 'FF334155' } },
  bottom: { style: 'thin', color: { argb: 'FF334155' } },
  right: { style: 'thin', color: { argb: 'FF334155' } },
};

const IDR_NUM_FMT = '#,##0;(#,##0);"-"';
const PCT_NUM_FMT = '0.00"%"';

function styleHeaderBanner(
  sheet: ExcelJS.Worksheet,
  maxColLetter: string,
  title: string,
  subtitle: string,
  endingText: string,
) {
  sheet.mergeCells(`A1:${maxColLetter}1`);
  sheet.getCell('A1').value = title;
  sheet.getCell('A1').font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getCell('A1').fill = NAVY_FILL;
  sheet.getCell('A1').alignment = { vertical: 'middle', horizontal: 'center' };
  sheet.getRow(1).height = 26;

  sheet.mergeCells(`A2:${maxColLetter}2`);
  sheet.getCell('A2').value = subtitle;
  sheet.getCell('A2').font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF0F172A' } };
  sheet.getCell('A2').alignment = { vertical: 'middle', horizontal: 'center' };
  sheet.getRow(2).height = 20;

  sheet.mergeCells(`A3:${maxColLetter}3`);
  sheet.getCell('A3').value = `${endingText} (Dalam Rupiah)`;
  sheet.getCell('A3').font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF334155' } };
  sheet.getCell('A3').alignment = { vertical: 'middle', horizontal: 'center' };
  sheet.getRow(3).height = 18;
}

function applyRowStyle(
  row: ExcelJS.Row,
  colCount: number,
  options?: { fill?: ExcelJS.Fill; bold?: boolean; numCols?: number[]; pctCols?: number[] },
) {
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.border = THIN_BORDER;
    cell.font = {
      name: 'Calibri',
      size: 10,
      bold: options?.bold ?? false,
      color: { argb: 'FF0F172A' },
    };
    if (options?.fill) {
      cell.fill = options.fill;
    }
    if (options?.numCols?.includes(c)) {
      cell.numFmt = IDR_NUM_FMT;
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
    } else if (options?.pctCols?.includes(c)) {
      cell.numFmt = PCT_NUM_FMT;
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
    } else {
      cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    }
  }
}

export async function exportReportToExcel(
  report: ReportWorkspaceData,
  satker: SatkerProfile,
): Promise<string> {
  const wb = new ExcelJS.Workbook();
  wb.creator = satker.namaSatker;
  wb.created = new Date();

  const periodInfo = formatPeriodLabel(report.periodType, report.periodValue, report.fiscalYear);
  const lraSum = calculateLraSummary(report.lra);
  const neracaSum = calculateNeracaSummary(report.neraca);
  const loSum = calculateLoSummary(report.lo);
  const lpeSum = calculateLpeSummary(
    report.lpe,
    loSum.current.surplusDefisitLo,
    loSum.previous.surplusDefisitLo,
    neracaSum.current.ekuitas,
  );
  const bmnSum = calculateBmnSummary({
    ringkasan: report.bmnRingkasan,
    persediaan: report.bmnPersediaan,
    asetTetap: report.bmnAsetTetap,
    lainnya: report.bmnLainnya,
    rekonsiliasi: report.bmnRekonsiliasi,
    psp: report.bmnPsp,
  });

  // 1. SHEET IDENTITAS & SPTJM
  const wsId = wb.addWorksheet('Identitas_SPTJM');
  wsId.columns = [
    { width: 32 },
    { width: 65 },
  ];
  styleHeaderBanner(
    wsId,
    'B',
    `${satker.kementerian.toUpperCase()} — ${satker.namaSatker.toUpperCase()}`,
    `LAPORAN CaLK & BMN ${periodInfo.formalTitleSuffix}`,
    periodInfo.endingDateText,
  );

  const idRows: Array<[string, string | number]> = [
    ['Kode Satuan Kerja', satker.kodeSatker],
    ['Nama Satuan Kerja', satker.namaSatker],
    ['Unit Eselon I', satker.unitEselon1],
    ['Kode Wilayah / UAKPA', satker.kodeWilayah],
    ['Alamat Kantor', `${satker.alamat}, ${satker.kota}`],
    ['Email & Telepon', `${satker.email} / ${satker.telepon}`],
    ['Periode Pelaporan', `${periodInfo.periodKindBadge} — ${periodInfo.shortLabel}`],
    ['Nomor SPTJM', report.identitas.nomorSptjm || '-'],
    ['Tanggal Penetapan Laporan', report.identitas.tanggalLaporan],
    ['Kuasa Pengguna Anggaran (KPA)', `${satker.kpaNama} (NIP. ${satker.kpaNip})`],
    ['Pejabat Pembuat Komitmen (PPK)', `${satker.ppkNama} (NIP. ${satker.ppkNip})`],
    ['Bendahara Pengeluaran', `${satker.bendaharaNama} (NIP. ${satker.bendaharaNip})`],
    ['Operator SIMAK-BMN / SAKTI', `${satker.operatorBmnNama} (NIP. ${satker.operatorBmnNip})`],
    ['Kata Pengantar', report.identitas.kataPengantar],
    ['Pernyataan Tanggung Jawab (SPTJM)', report.identitas.pernyataanTanggungJawab],
    ['Ringkasan Eksekutif', report.identitas.ringkasanNarasi],
    ['Kebijakan Akuntansi Pokok', report.identitas.kebijakanAkuntansi],
  ];

  idRows.forEach((pair, idx) => {
    const r = wsId.addRow(pair);
    r.getCell(1).font = { name: 'Calibri', size: 10, bold: true };
    r.getCell(1).fill = SUBTLE_GRAY_FILL;
    r.getCell(1).border = THIN_BORDER;
    r.getCell(2).font = { name: 'Calibri', size: 10 };
    r.getCell(2).border = THIN_BORDER;
    r.getCell(2).alignment = { wrapText: true, vertical: 'top' };
    if (idx >= 13) r.height = 48;
  });

  // 2. SHEET I. LRA & DIPA
  const wsLra = wb.addWorksheet('I_LRA');
  wsLra.columns = [
    { width: 42 },
    { width: 10 },
    { width: 20 },
    { width: 20 },
    { width: 12 },
    { width: 20 },
  ];
  styleHeaderBanner(
    wsLra,
    'F',
    `${satker.namaSatker.toUpperCase()} — LAPORAN REALISASI ANGGARAN`,
    periodInfo.formalTitleSuffix,
    periodInfo.endingDateText,
  );
  wsLra.addRow([]);
  const lraHdr1 = wsLra.addRow([
    'URAIAN',
    'CAT.',
    `TA ${report.fiscalYear} ANGGARAN`,
    `TA ${report.fiscalYear} REALISASI`,
    '% THDP ANGG',
    `TA ${report.identitas.tahunSebelumnya} REALISASI`,
  ]);
  applyRowStyle(lraHdr1, 6, { fill: YELLOW_HEADER_FILL, bold: true });
  lraHdr1.alignment = { horizontal: 'center', vertical: 'middle' };

  const lraRows: Array<[string, string, number, number, number, number, boolean?]> = [
    ['PENDAPATAN NEGARA BUKAN PAJAK', '', 0, 0, 0, 0, true],
    ['Penerimaan Negara Bukan Pajak (PNBP)', 'B.1', report.lra.pnbpAnggaran, report.lra.pnbpRealisasi, lraSum.persenPendapatan, report.lra.pnbpPrevRealisasi],
    ['JUMLAH PENDAPATAN', '', lraSum.totalPendapatanAnggaran, lraSum.totalPendapatanRealisasi, lraSum.persenPendapatan, lraSum.totalPendapatanPrev, true],
    ['BELANJA NEGARA', 'B.2', 0, 0, 0, 0, true],
    ['Belanja Pegawai (51)', 'B.3', report.lra.pegawaiAnggaran, report.lra.pegawaiRealisasi, lraSum.persenPegawai, report.lra.pegawaiPrevRealisasi],
    ['Belanja Barang (52)', 'B.4', report.lra.barangAnggaran, report.lra.barangRealisasi, lraSum.persenBarang, report.lra.barangPrevRealisasi],
    ['Belanja Modal (53)', 'B.5', report.lra.modalAnggaran, report.lra.modalRealisasi, lraSum.persenModal, report.lra.modalPrevRealisasi],
    ['Belanja Bantuan Sosial (57)', 'B.6', report.lra.bansosAnggaran, report.lra.bansosRealisasi, lraSum.persenBansos, report.lra.bansosPrevRealisasi],
    ['JUMLAH BELANJA', '', lraSum.totalBelanjaAnggaran, lraSum.totalBelanjaRealisasi, lraSum.persenBelanja, lraSum.totalBelanjaPrev, true],
    ['SURPLUS / (DEFISIT) LRA', '', lraSum.totalPendapatanAnggaran - lraSum.totalBelanjaAnggaran, lraSum.surplusDefisitAnggaranLra, 0, lraSum.totalPendapatanPrev - lraSum.totalBelanjaPrev, true],
  ];

  lraRows.forEach((item) => {
    const isHdrOnly = item[6] && item[2] === 0 && item[3] === 0 && item[0] !== 'SURPLUS / (DEFISIT) LRA' && item[0] !== 'JUMLAH PENDAPATAN' && item[0] !== 'JUMLAH BELANJA';
    const row = wsLra.addRow(
      isHdrOnly ? [item[0], item[1], '', '', '', ''] : [item[0], item[1], item[2], item[3], item[4], item[5]],
    );
    applyRowStyle(row, 6, {
      fill: item[6] ? (isHdrOnly ? KKP_BLUE_FILL : AMBER_TOTAL_FILL) : undefined,
      bold: Boolean(item[6]),
      numCols: isHdrOnly ? [] : [3, 4, 6],
      pctCols: isHdrOnly ? [] : [5],
    });
  });

  if (report.lra.revisiDipa.length > 0) {
    wsLra.addRow([]);
    const dTitle = wsLra.addRow(['RIWAYAT REVISI DIPA', '', '', '', '', '']);
    applyRowStyle(dTitle, 6, { fill: KKP_BLUE_FILL, bold: true });
    const dHdr = wsLra.addRow(['Revisi Ke', 'Tanggal', 'Nomor SP DIPA', 'Digital Stamp', 'Pagu Anggaran', '']);
    applyRowStyle(dHdr, 6, { fill: YELLOW_HEADER_FILL, bold: true });
    report.lra.revisiDipa.forEach((d) => {
      const r = wsLra.addRow([d.revisiKe, d.tanggal, d.nomorSpDipa, d.digitalStamp, d.paguAnggaran, '']);
      applyRowStyle(r, 6, { numCols: [5] });
    });
  }

  // 3. SHEET II. NERACA
  const wsNer = wb.addWorksheet('II_Neraca');
  wsNer.columns = [{ width: 46 }, { width: 10 }, { width: 22 }, { width: 22 }];
  styleHeaderBanner(
    wsNer,
    'D',
    `${satker.namaSatker.toUpperCase()} — NERACA`,
    periodInfo.formalTitleSuffix,
    periodInfo.endingDateText,
  );
  wsNer.addRow([]);
  const nHdr = wsNer.addRow([
    'URAIAN AKUN',
    'CAT.',
    periodInfo.shortLabel,
    periodInfo.comparativeDateText,
  ]);
  applyRowStyle(nHdr, 4, { fill: YELLOW_HEADER_FILL, bold: true });

  const c = report.neraca.current;
  const p = report.neraca.previous;
  const neracaItems: Array<[string, string, number | null, number | null, 'section' | 'total' | 'item']> = [
    ['ASET LANCAR', '', null, null, 'section'],
    ['Kas di Bendahara Pengeluaran', 'C.1', c.kasBendaharaPengeluaran, p.kasBendaharaPengeluaran, 'item'],
    ['Kas di Bendahara Penerimaan', 'C.2', c.kasBendaharaPenerimaan, p.kasBendaharaPenerimaan, 'item'],
    ['Kas Lainnya dan Setara Kas', 'C.3', c.kasLainnyaSetaraKas, p.kasLainnyaSetaraKas, 'item'],
    ['Piutang Bukan Pajak', 'C.4', c.piutangBukanPajak, p.piutangBukanPajak, 'item'],
    ['Bagian Lancar Tuntutan Perbendaharaan/TGR', 'C.5', c.bagianLancarTpTgr, p.bagianLancarTpTgr, 'item'],
    ['Bagian Lancar Tagihan Penjualan Angsuran', 'C.6', c.bagianLancarTpa, p.bagianLancarTpa, 'item'],
    ['Penyisihan Piutang Tidak Tertagih - Lancar', 'C.7', -c.penyisihanPiutangLancar, -p.penyisihanPiutangLancar, 'item'],
    ['Belanja Dibayar di Muka', 'C.8', c.belanjaDibayarDimuka, p.belanjaDibayarDimuka, 'item'],
    ['Uang Muka Belanja', 'C.9', c.uangMukaBelanja, p.uangMukaBelanja, 'item'],
    ['Pendapatan yang Masih Harus Diterima', 'C.10', c.pendapatanMasihHarusDiterima, p.pendapatanMasihHarusDiterima, 'item'],
    ['Persediaan', 'C.11', c.persediaan, p.persediaan, 'item'],
    ['Jumlah Aset Lancar', '', neracaSum.current.jumlahAsetLancar, neracaSum.previous.jumlahAsetLancar, 'total'],
    ['PIUTANG JANGKA PANJANG (NETO)', 'C.12-14', neracaSum.current.jumlahPiutangJpNeto, neracaSum.previous.jumlahPiutangJpNeto, 'total'],
    ['ASET TETAP', '', null, null, 'section'],
    ['Tanah', 'C.15', c.tanah, p.tanah, 'item'],
    ['Peralatan dan Mesin', 'C.16', c.peralatanDanMesin, p.peralatanDanMesin, 'item'],
    ['Gedung dan Bangunan', 'C.17', c.gedungDanBangunan, p.gedungDanBangunan, 'item'],
    ['Jalan, Irigasi, dan Jaringan', 'C.18', c.jalanIrigasiJaringan, p.jalanIrigasiJaringan, 'item'],
    ['Aset Tetap Lainnya', 'C.19', c.asetTetapLainnya, p.asetTetapLainnya, 'item'],
    ['Konstruksi Dalam Pengerjaan (KDP)', 'C.20', c.kdp, p.kdp, 'item'],
    ['Akumulasi Penyusutan Aset Tetap', 'C.21', -c.akumulasiPenyusutanAt, -p.akumulasiPenyusutanAt, 'item'],
    ['Jumlah Aset Tetap Neto', '', neracaSum.current.asetTetapNeto, neracaSum.previous.asetTetapNeto, 'total'],
    ['ASET LAINNYA', '', null, null, 'section'],
    ['Aset Tidak Berwujud', 'C.22', c.asetTidakBerwujud, p.asetTidakBerwujud, 'item'],
    ['Aset Lain-Lain', 'C.23', c.asetLainLain, p.asetLainLain, 'item'],
    ['Akumulasi Penyusutan/Amortisasi Aset Lainnya', 'C.24', -c.akumulasiAmortisasiAsetLainnya, -p.akumulasiAmortisasiAsetLainnya, 'item'],
    ['Jumlah Aset Lainnya Neto', '', neracaSum.current.asetLainnyaNeto, neracaSum.previous.asetLainnyaNeto, 'total'],
    ['JUMLAH ASET', '', neracaSum.current.jumlahAset, neracaSum.previous.jumlahAset, 'total'],
    ['KEWAJIBAN JANGKA PENDEK', '', null, null, 'section'],
    ['Uang Muka dari KPPN', 'C.25', c.uangMukaKppn, p.uangMukaKppn, 'item'],
    ['Utang kepada Pihak Ketiga', 'C.26', c.utangPihakKetiga, p.utangPihakKetiga, 'item'],
    ['Utang yang Belum Ditagihkan', 'C.27', c.utangBelumDitagihkan, p.utangBelumDitagihkan, 'item'],
    ['Pendapatan Diterima di Muka', 'C.28', c.pendapatanDiterimaDimuka, p.pendapatanDiterimaDimuka, 'item'],
    ['Beban yang Masih Harus Dibayar', 'C.29', c.bebanMasihHarusDibayar, p.bebanMasihHarusDibayar, 'item'],
    ['Jumlah Kewajiban Jangka Pendek', '', neracaSum.current.jumlahKewajiban, neracaSum.previous.jumlahKewajiban, 'total'],
    ['EKUITAS', 'C.30', c.ekuitas, p.ekuitas, 'total'],
    ['JUMLAH KEWAJIBAN DAN EKUITAS', '', neracaSum.current.jumlahKewajibanDanEkuitas, neracaSum.previous.jumlahKewajibanDanEkuitas, 'total'],
    ['SELISIH BALANCE (ASET - KEWAJIBAN - EKUITAS)', '', neracaSum.current.selisihBalance, neracaSum.previous.selisihBalance, 'total'],
  ];

  neracaItems.forEach(([label, cat, curVal, prevVal, kind]) => {
    const row = wsNer.addRow([label, cat, curVal ?? '', prevVal ?? '']);
    applyRowStyle(row, 4, {
      fill: kind === 'section' ? KKP_BLUE_FILL : kind === 'total' ? AMBER_TOTAL_FILL : undefined,
      bold: kind !== 'item',
      numCols: kind === 'section' ? [] : [3, 4],
    });
  });

  // 4. SHEET III. LO & IV. LPE
  const wsLoLpe = wb.addWorksheet('III_LO_&_IV_LPE');
  wsLoLpe.columns = [{ width: 46 }, { width: 10 }, { width: 22 }, { width: 22 }];
  styleHeaderBanner(
    wsLoLpe,
    'D',
    `${satker.namaSatker.toUpperCase()} — LAPORAN OPERASIONAL & PERUBAHAN EKUITAS`,
    periodInfo.formalTitleSuffix,
    periodInfo.endingDateText,
  );
  wsLoLpe.addRow([]);
  const loHdr = wsLoLpe.addRow(['URAIAN LAPORAN OPERASIONAL (LO)', 'CAT.', periodInfo.shortLabel, periodInfo.comparativeDateText]);
  applyRowStyle(loHdr, 4, { fill: YELLOW_HEADER_FILL, bold: true });

  const loCur = report.lo.current;
  const loPrev = report.lo.previous;
  const loRows: Array<[string, string, number, number, boolean?]> = [
    ['Pendapatan Negara Bukan Pajak (PNBP - LO)', 'D.1', loCur.pendapatanPnbpLo, loPrev.pendapatanPnbpLo],
    ['Beban Pegawai', 'D.2', loCur.bebanPegawai, loPrev.bebanPegawai],
    ['Beban Persediaan', 'D.3', loCur.bebanPersediaan, loPrev.bebanPersediaan],
    ['Beban Barang dan Jasa', 'D.4', loCur.bebanBarangJasa, loPrev.bebanBarangJasa],
    ['Beban Pemeliharaan', 'D.5', loCur.bebanPemeliharaan, loPrev.bebanPemeliharaan],
    ['Beban Perjalanan Dinas', 'D.6', loCur.bebanPerjalananDinas, loPrev.bebanPerjalananDinas],
    ['Beban Barang untuk Diserahkan ke Masyarakat', 'D.7', loCur.bebanBarangMasyarakat, loPrev.bebanBarangMasyarakat],
    ['Beban Bantuan Sosial', 'D.8', loCur.bebanBansos, loPrev.bebanBansos],
    ['Beban Penyusutan dan Amortisasi', 'D.9', loCur.bebanPenyusutanAmortisasi, loPrev.bebanPenyusutanAmortisasi],
    ['Beban Penyisihan Piutang Tak Tertagih', 'D.10', loCur.bebanPenyisihanPiutang, loPrev.bebanPenyisihanPiutang],
    ['SURPLUS / (DEFISIT) KEGIATAN OPERASIONAL', '', loSum.current.surplusDefisitOperasional, loSum.previous.surplusDefisitOperasional, true],
    ['Surplus / (Defisit) Kegiatan Non Operasional', 'D.11', loSum.current.jumlahNonOperasional, loSum.previous.jumlahNonOperasional],
    ['Pos Luar Biasa', 'D.12', loCur.posLuarBiasa, loPrev.posLuarBiasa],
    ['SURPLUS / (DEFISIT) LO', '', loSum.current.surplusDefisitLo, loSum.previous.surplusDefisitLo, true],
  ];
  loRows.forEach(([u, cat, v1, v2, isTot]) => {
    const r = wsLoLpe.addRow([u, cat, v1, v2]);
    applyRowStyle(r, 4, { fill: isTot ? AMBER_TOTAL_FILL : undefined, bold: Boolean(isTot), numCols: [3, 4] });
  });

  wsLoLpe.addRow([]);
  const lpeHdr = wsLoLpe.addRow(['URAIAN LAPORAN PERUBAHAN EKUITAS (LPE)', 'CAT.', periodInfo.shortLabel, periodInfo.comparativeDateText]);
  applyRowStyle(lpeHdr, 4, { fill: YELLOW_HEADER_FILL, bold: true });
  const lpeRows: Array<[string, string, number, number, boolean?]> = [
    ['Ekuitas Awal', 'E.1', report.lpe.ekuitasAwal, report.lpe.prevEkuitasAwal],
    ['Surplus / (Defisit) LO', 'E.2', loSum.current.surplusDefisitLo, loSum.previous.surplusDefisitLo],
    ['Koreksi Menambah / (Mengurangi) Ekuitas', 'E.3', lpeSum.totalKoreksiEkuitas, report.lpe.prevKoreksiTotal],
    ['Transaksi Antar Entitas (DDEL - DKEL + Transfer + Hibah)', 'E.4', lpeSum.totalAntarEntitas, report.lpe.prevAntarEntitasTotal],
    ['EKUITAS AKHIR', 'E.5', lpeSum.ekuitasAkhir, lpeSum.prevEkuitasAkhir, true],
    ['Selisih LPE vs Ekuitas Neraca (C.30)', '', lpeSum.selisihLpeVsNeraca, 0, true],
  ];
  lpeRows.forEach(([u, cat, v1, v2, isTot]) => {
    const r = wsLoLpe.addRow([u, cat, v1, v2]);
    applyRowStyle(r, 4, { fill: isTot ? AMBER_TOTAL_FILL : undefined, bold: Boolean(isTot), numCols: [3, 4] });
  });

  // 5. SHEET BMN RINGKASAN & PERSEDIAAN
  const wsBmn1 = wb.addWorksheet('BMN_Ringkasan_Persediaan');
  wsBmn1.columns = [{ width: 14 }, { width: 42 }, { width: 16 }, { width: 20 }, { width: 20 }, { width: 20 }, { width: 20 }];
  styleHeaderBanner(
    wsBmn1,
    'G',
    `${satker.namaSatker.toUpperCase()} — LAPORAN BARANG MILIK NEGARA (LBMN)`,
    `TABEL RINGKASAN BMN & MUTASI PERSEDIAAN ${periodInfo.formalTitleSuffix}`,
    periodInfo.endingDateText,
  );
  wsBmn1.addRow([]);
  const b1Hdr = wsBmn1.addRow(['KODE AKUN', 'URAIAN BMN', 'KELOMPOK', 'SALDO AWAL', 'MUTASI TAMBAH', 'MUTASI KURANG', 'SALDO AKHIR']);
  applyRowStyle(b1Hdr, 7, { fill: KKP_BLUE_FILL, bold: true });

  report.bmnRingkasan.forEach((rowItem) => {
    const endVal = calculateBmnRingkasanSaldoAkhir(rowItem);
    const r = wsBmn1.addRow([
      rowItem.kodeAkun,
      rowItem.uraianAkun,
      rowItem.kategori.toUpperCase(),
      rowItem.saldoAwal,
      rowItem.mutasiTambah,
      rowItem.mutasiKurang,
      endVal,
    ]);
    applyRowStyle(r, 7, { numCols: [4, 5, 6, 7] });
  });
  const totIntraRow = wsBmn1.addRow([
    'TOTAL',
    'Total Intrakomptabel (Tidak Termasuk Persediaan & Ekstra)',
    'INTRAKOMPTABEL',
    bmnSum.totalIntrakomptabelAwal,
    '',
    '',
    bmnSum.totalIntrakomptabelAkhir,
  ]);
  applyRowStyle(totIntraRow, 7, { fill: AMBER_TOTAL_FILL, bold: true, numCols: [4, 7] });

  wsBmn1.addRow([]);
  const pHdr = wsBmn1.addRow(['KODE BRG', 'URAIAN PERSEDIAAN (SAKTI)', 'SALDO AWAL', 'PEMBELIAN (M02)', 'MASUK LAIN (M03/04)', 'PEMAKAIAN/KELUAR', 'SALDO AKHIR']);
  applyRowStyle(pHdr, 7, { fill: YELLOW_HEADER_FILL, bold: true });
  report.bmnPersediaan.forEach((pRow) => {
    const r = wsBmn1.addRow([
      pRow.kodeBarang,
      pRow.uraian,
      pRow.saldoAwal,
      pRow.pembelianM02,
      pRow.transferMasukM03 + pRow.hibahMasukM04,
      pRow.pemakaianK01 + pRow.transferKeluarK02 + pRow.penghapusanK04 - pRow.penyesuaianOpname,
      calculatePersediaanRowAkhir(pRow),
    ]);
    applyRowStyle(r, 7, { numCols: [3, 4, 5, 6, 7] });
  });

  // 6. SHEET BMN ASET TETAP, REKONSILIASI (TABEL 65) & PSP (TABEL 67-68)
  const wsBmn2 = wb.addWorksheet('BMN_AsetTetap_Rekon_PSP');
  wsBmn2.columns = [{ width: 14 }, { width: 42 }, { width: 12 }, { width: 20 }, { width: 20 }, { width: 20 }, { width: 28 }];
  styleHeaderBanner(
    wsBmn2,
    'G',
    `${satker.namaSatker.toUpperCase()} — ASET TETAP & REKONSILIASI BMN`,
    `TABEL 64 PENYUSUTAN, TABEL 65 REKONSILIASI & TABEL 67-68 PSP ${periodInfo.formalTitleSuffix}`,
    periodInfo.endingDateText,
  );
  wsBmn2.addRow([]);
  const atHdr = wsBmn2.addRow(['BIDANG', 'URAIAN BIDANG BMN', 'UNIT AKHIR', 'NILAI AWAL', 'MUTASI NETO', 'NILAI AKHIR BRUTO', 'AKUM. PENYUSUTAN']);
  applyRowStyle(atHdr, 7, { fill: KKP_BLUE_FILL, bold: true });
  report.bmnAsetTetap.forEach((at) => {
    const r = wsBmn2.addRow([
      at.kodeBidang,
      at.uraianBidang,
      at.kuantitasAkhir,
      at.nilaiAwal,
      at.mutasiTambah - at.mutasiKurang,
      calculateAsetTetapRowAkhir(at),
      at.akumulasiPenyusutan,
    ]);
    applyRowStyle(r, 7, { numCols: [3, 4, 5, 6, 7] });
  });

  wsBmn2.addRow([]);
  const rekTitle = wsBmn2.addRow(['TABEL 65', 'PERBANDINGAN NILAI BMN DALAM LAPORAN BARANG VS LAPORAN KEUANGAN', '', '', '', '', '']);
  applyRowStyle(rekTitle, 7, { fill: NAVY_FILL, bold: true });
  rekTitle.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
  rekTitle.getCell(2).font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };

  const rekHdr = wsBmn2.addRow(['KODE', 'URAIAN AKUN REKONSILIASI', '', 'LAPORAN BARANG', 'LAPORAN KEUANGAN', 'SELISIH', 'KETERANGAN']);
  applyRowStyle(rekHdr, 7, { fill: YELLOW_HEADER_FILL, bold: true });
  report.bmnRekonsiliasi.forEach((rk) => {
    const sel = rk.nilaiLaporanBarang - rk.nilaiLaporanKeuangan;
    const r = wsBmn2.addRow([
      rk.kodeAkun,
      rk.uraian,
      '',
      rk.nilaiLaporanBarang,
      rk.nilaiLaporanKeuangan,
      sel,
      rk.penjelasanSelisih,
    ]);
    applyRowStyle(r, 7, { numCols: [4, 5, 6] });
  });
  const totRek = wsBmn2.addRow([
    'TOTAL',
    'Jumlah Rekonsiliasi BMN vs Laporan Keuangan',
    '',
    bmnSum.totalNilaiBarangRekon,
    bmnSum.totalNilaiKeuanganRekon,
    bmnSum.totalSelisihRekon,
    bmnSum.rekonMismatchCount === 0 ? 'REKONSILIASI NIHIL SELISIH' : `${bmnSum.rekonMismatchCount} POS BERSELISIH`,
  ]);
  applyRowStyle(totRek, 7, { fill: AMBER_TOTAL_FILL, bold: true, numCols: [4, 5, 6] });

  wsBmn2.addRow([]);
  const pspHdr = wsBmn2.addRow(['TABEL 67-68', 'RINGKASAN PSP, PENGELOLAAN BMN & TEMUAN BPK', 'UNIT', 'NILAI (RP)', '', '', 'CATATAN']);
  applyRowStyle(pspHdr, 7, { fill: KKP_BLUE_FILL, bold: true });
  const pspRows: Array<[string, string, number, number, string]> = [
    ['PSP-01', 'BMN Sudah Ditetapkan Status Penggunaan (PSP)', report.bmnPsp.pspSudahUnit, report.bmnPsp.pspSudahNilai, `${bmnSum.pspPersenUnit}% unit`],
    ['PSP-02', 'BMN Belum Ditetapkan Status Penggunaan (PSP)', report.bmnPsp.pspBelumUnit, report.bmnPsp.pspBelumNilai, report.bmnPsp.catatanPsp],
    ['KEL-01', 'Pemanfaatan BMN', 0, report.bmnPsp.pemanfaatanNilai, 'Sewa/Kerjasama Pemanfaatan'],
    ['RB-01', 'BMN Kondisi Rusak Berat / Usulan Penghapusan', report.bmnPsp.rusakBeratUnit, report.bmnPsp.rusakBeratNilai, report.bmnPsp.langkahStrategis],
    ['BPK-01', 'Tindak Lanjut Temuan BPK (IMB/PBG)', report.bmnPsp.temuanBpkImbNup, 0, report.bmnPsp.tindakLanjutBpk],
  ];
  pspRows.forEach((pItem) => {
    const r = wsBmn2.addRow([pItem[0], pItem[1], pItem[2], pItem[3], '', '', pItem[4]]);
    applyRowStyle(r, 7, { numCols: [3, 4] });
  });

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const slug = periodInfo.shortLabel.replace(/[^a-zA-Z0-9]+/g, '_');
  const filename = `Laporan_CaLK_BMN_${satker.kodeSatker}_${slug}.xlsx`;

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
