import {
  calculateBmnSummary,
  calculateLoSummary,
  calculateLpeSummary,
  calculateLraSummary,
  calculateNeracaSummary,
  formatRupiah,
} from './calculations.ts';
import type { ModuleKey, ReportWorkspaceData, SatkerProfile } from './types.ts';

export type ProgressStatus = 'lengkap' | 'sebagian' | 'kosong' | 'perlu_perbaikan';

export interface ModuleProgressItem {
  moduleKey: ModuleKey;
  code: string;
  label: string;
  group: 'CaLK' | 'BMN';
  completedChecks: number;
  totalChecks: number;
  percent: number;
  status: ProgressStatus;
  missingItems: string[];
}

export interface ValidationAlert {
  id: string;
  severity: 'error' | 'warning';
  moduleKey: ModuleKey;
  title: string;
  description: string;
  amountDiff?: number;
}

export interface ReportProgressSummary {
  overallPercent: number;
  calkPercent: number;
  bmnPercent: number;
  completedModules: number;
  totalModules: number;
  isReadyToExport: boolean;
  isNeracaBalanced: boolean;
  isLpeReconciled: boolean;
  rekonMismatchCount: number;
  moduleProgress: ModuleProgressItem[];
  validationAlerts: ValidationAlert[];
}

interface CheckRule {
  label: string;
  passed: boolean;
}

function evaluateModule(
  moduleKey: ModuleKey,
  code: string,
  label: string,
  group: 'CaLK' | 'BMN',
  checks: CheckRule[],
  hasError = false,
): ModuleProgressItem {
  const totalChecks = checks.length;
  const completedChecks = checks.filter((c) => c.passed).length;
  const missingItems = checks.filter((c) => !c.passed).map((c) => c.label);
  const percent = totalChecks === 0 ? 100 : Math.round((completedChecks / totalChecks) * 100);

  let status: ProgressStatus = 'sebagian';
  if (hasError) {
    status = 'perlu_perbaikan';
  } else if (completedChecks === 0) {
    status = 'kosong';
  } else if (completedChecks === totalChecks) {
    status = 'lengkap';
  }

  return {
    moduleKey,
    code,
    label,
    group,
    completedChecks,
    totalChecks,
    percent,
    status,
    missingItems,
  };
}

export function evaluateReportProgress(
  report: ReportWorkspaceData,
  satker: SatkerProfile,
): ReportProgressSummary {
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

  const alerts: ValidationAlert[] = [];

  if (!neracaSum.current.isBalanced) {
    alerts.push({
      id: 'neraca-unbalanced',
      severity: 'error',
      moduleKey: 'calk_neraca',
      title: 'Neraca Tidak Seimbang (Unbalanced)',
      description: `Total Aset (${formatRupiah(neracaSum.current.jumlahAset)}) tidak sama dengan Kewajiban + Ekuitas (${formatRupiah(neracaSum.current.jumlahKewajibanDanEkuitas)}). Selisih: ${formatRupiah(neracaSum.current.selisihBalance)}.`,
      amountDiff: neracaSum.current.selisihBalance,
    });
  }

  if (!lpeSum.isReconciledWithNeraca) {
    alerts.push({
      id: 'lpe-neraca-mismatch',
      severity: 'error',
      moduleKey: 'calk_lpe',
      title: 'Ekuitas Akhir LPE Tidak Sama dengan Ekuitas Neraca',
      description: `Ekuitas Akhir LPE (${formatRupiah(lpeSum.ekuitasAkhir)}) berbeda ${formatRupiah(lpeSum.selisihLpeVsNeraca)} terhadap Ekuitas Neraca C.30 (${formatRupiah(neracaSum.current.ekuitas)}).`,
      amountDiff: lpeSum.selisihLpeVsNeraca,
    });
  }

  if (lraSum.paguMinusPos.length > 0) {
    alerts.push({
      id: 'lra-pagu-minus',
      severity: 'warning',
      moduleKey: 'calk_lra',
      title: 'Indikasi Pagu Minus pada Realisasi LRA',
      description: `Realisasi melebihi pagu anggaran pada pos: ${lraSum.paguMinusPos.join(', ')}. Pastikan revisi DIPA dan penjelasan F.1 telah dicatat.`,
    });
  }

  if (bmnSum.rekonMismatchCount > 0) {
    alerts.push({
      id: 'bmn-rekon-mismatch',
      severity: 'error',
      moduleKey: 'bmn_rekonsiliasi',
      title: `${bmnSum.rekonMismatchCount} Pos Rekonsiliasi BMN vs Laporan Keuangan Berselisih`,
      description: `Total selisih Laporan Barang terhadap Laporan Keuangan sebesar ${formatRupiah(bmnSum.totalSelisihRekon)}. Periksa Tabel 65 sebelum ekspor.`,
      amountDiff: bmnSum.totalSelisihRekon,
    });
  }

  const persediaanDiff = Math.round(
    bmnSum.totalMutasiPersediaanAkhir - report.neraca.current.persediaan,
  );
  if (persediaanDiff !== 0) {
    alerts.push({
      id: 'persediaan-neraca-mismatch',
      severity: 'warning',
      moduleKey: 'bmn_persediaan',
      title: 'Saldo Mutasi Persediaan BMN Berbeda dengan Neraca C.11',
      description: `Saldo Akhir rincian mutasi persediaan (${formatRupiah(bmnSum.totalMutasiPersediaanAkhir)}) berbeda ${formatRupiah(persediaanDiff)} terhadap Persediaan di Neraca (${formatRupiah(report.neraca.current.persediaan)}).`,
      amountDiff: persediaanDiff,
    });
  }

  const asetTetapDiff = Math.round(
    bmnSum.totalAsetTetapBrutoAkhir - neracaSum.current.asetTetapBruto,
  );
  if (asetTetapDiff !== 0) {
    alerts.push({
      id: 'aset-tetap-neraca-mismatch',
      severity: 'warning',
      moduleKey: 'bmn_aset_tetap',
      title: 'Total Bruto Aset Tetap BMN Berbeda dengan Neraca',
      description: `Nilai bruto Aset Tetap per bidang BMN (${formatRupiah(bmnSum.totalAsetTetapBrutoAkhir)}) berbeda ${formatRupiah(asetTetapDiff)} terhadap Aset Tetap Neraca (${formatRupiah(neracaSum.current.asetTetapBruto)}).`,
      amountDiff: asetTetapDiff,
    });
  }

  const modules: ModuleProgressItem[] = [
    evaluateModule('calk_identitas', 'CaLK-01', 'Identitas, Pengantar & SPTJM', 'CaLK', [
      { label: 'Kode & Nama Satker terisi', passed: satker.kodeSatker.trim().length > 0 && satker.namaSatker.trim().length > 0 },
      { label: 'Nama & NIP KPA terisi', passed: satker.kpaNama.trim().length > 0 && satker.kpaNip.trim().length > 0 },
      { label: 'Nomor SPTJM & Tanggal Laporan terisi', passed: report.identitas.nomorSptjm.trim().length > 0 && report.identitas.tanggalLaporan.trim().length > 0 },
      { label: 'Kata Pengantar & Pernyataan Tanggung Jawab terisi', passed: report.identitas.kataPengantar.trim().length >= 30 && report.identitas.pernyataanTanggungJawab.trim().length >= 30 },
      { label: 'Kebijakan Akuntansi SAP (A.1–A.5) terisi', passed: report.identitas.kebijakanAkuntansi.trim().length >= 30 },
    ]),
    evaluateModule(
      'calk_lra',
      'CaLK-02',
      'I. Laporan Realisasi Anggaran (LRA)',
      'CaLK',
      [
        { label: 'Pagu Anggaran Belanja > 0', passed: lraSum.totalBelanjaAnggaran > 0 },
        { label: 'Realisasi Belanja atau Pendapatan tercatat', passed: lraSum.totalBelanjaRealisasi > 0 || lraSum.totalPendapatanRealisasi > 0 },
        { label: 'Riwayat Revisi DIPA minimal 1 baris', passed: report.lra.revisiDipa.length > 0 },
        { label: 'Catatan Penjelasan Pos LRA (B.1–B.6) terisi', passed: report.lra.catatanLra.trim().length >= 20 },
      ],
      lraSum.paguMinusPos.length > 0,
    ),
    evaluateModule(
      'calk_neraca',
      'CaLK-03',
      'II. Neraca & Rincian Aset/Kewajiban',
      'CaLK',
      [
        { label: 'Total Aset Neraca > 0', passed: neracaSum.current.jumlahAset > 0 },
        { label: 'Neraca Seimbang (Aset = Kewajiban + Ekuitas)', passed: neracaSum.current.isBalanced && neracaSum.current.jumlahAset > 0 },
        { label: 'Neraca Komparatif TA Sebelumnya seimbang', passed: neracaSum.previous.isBalanced },
        { label: 'Daftar Bidang Tanah atau Penjelasan Neraca terisi', passed: report.neraca.daftarTanah.length > 0 && report.neraca.catatanNeraca.trim().length >= 20 },
      ],
      !neracaSum.current.isBalanced,
    ),
    evaluateModule('calk_lo', 'CaLK-04', 'III. Laporan Operasional & Selisih Beban', 'CaLK', [
      { label: 'Pendapatan atau Beban Operasional tercatat', passed: loSum.current.jumlahBebanOperasional > 0 || loSum.current.jumlahPendapatanOperasional > 0 },
      { label: 'Rekonsiliasi Selisih Belanja LRA vs Beban LO terisi', passed: report.lo.selisihBelanjaBeban.length >= 3 },
      { label: 'Catatan Penjelasan Pos LO (D.1–D.12) terisi', passed: report.lo.catatanLo.trim().length >= 20 },
    ]),
    evaluateModule(
      'calk_lpe',
      'CaLK-05',
      'IV. Laporan Perubahan Ekuitas (LPE)',
      'CaLK',
      [
        { label: 'Ekuitas Awal (E.1) terisi', passed: report.lpe.ekuitasAwal > 0 },
        { label: 'Transaksi Antar Entitas (DDEL/DKEL) tercatat', passed: report.lpe.ddel > 0 || report.lpe.dkel > 0 || report.lpe.transferMasuk > 0 },
        { label: 'Ekuitas Akhir LPE sinkron dengan Ekuitas Neraca', passed: lpeSum.isReconciledWithNeraca && lpeSum.ekuitasAkhir > 0 },
        { label: 'Catatan Penjelasan LPE (E.1–E.5) terisi', passed: report.lpe.catatanLpe.trim().length >= 20 },
      ],
      !lpeSum.isReconciledWithNeraca,
    ),
    evaluateModule('calk_catatan', 'CaLK-06', 'V. Pengungkapan Lainnya (BBM, BPP & RO)', 'CaLK', [
      { label: 'Rincian Penggunaan BBM Kapal/Speedboat terisi', passed: report.catatanLain.penggunaanBbm.length > 0 },
      { label: 'Informasi Rekening BPP & Transaksi Gantung terisi', passed: report.catatanLain.transaksiGantungCatatan.trim().length >= 10 },
      { label: 'Capaian Output RO per Fungsi APBN terisi', passed: report.catatanLain.capaianOutputFungsi.trim().length >= 20 },
    ]),
    evaluateModule('bmn_ringkasan', 'BMN-01', 'Ringkasan Perubahan Nilai BMN (Tabel 1/63)', 'BMN', [
      { label: 'Pos Persediaan, Intrakomptabel & Ekstrakomptabel terisi', passed: report.bmnRingkasan.length >= 5 },
      { label: 'Total Nilai Intrakomptabel Akhir > 0', passed: bmnSum.totalIntrakomptabelAkhir > 0 },
    ]),
    evaluateModule(
      'bmn_persediaan',
      'BMN-02',
      'Mutasi Persediaan SAKTI (M01–K99)',
      'BMN',
      [
        { label: 'Minimal 2 pos rincian persediaan terisi', passed: report.bmnPersediaan.length >= 2 },
        { label: 'Saldo Akhir Mutasi Persediaan cocok dengan Neraca C.11', passed: persediaanDiff === 0 && bmnSum.totalMutasiPersediaanAkhir >= 0 },
      ],
      persediaanDiff !== 0,
    ),
    evaluateModule(
      'bmn_aset_tetap',
      'BMN-03',
      'Aset Tetap per Bidang & Kondisi (2.01–7.01)',
      'BMN',
      [
        { label: 'Minimal 4 bidang Aset Tetap terisi', passed: report.bmnAsetTetap.length >= 4 },
        { label: 'Total Bruto Bidang BMN cocok dengan Neraca', passed: asetTetapDiff === 0 && bmnSum.totalAsetTetapBrutoAkhir > 0 },
        { label: 'Klasifikasi kondisi Baik / RR / RB tercatat', passed: report.bmnAsetTetap.some((r) => r.kondisiBaik + r.kondisiRusakRingan + r.kondisiRusakBerat > 0) },
      ],
      asetTetapDiff !== 0,
    ),
    evaluateModule('bmn_lainnya', 'BMN-04', 'Aset Lainnya, Dihentikan & Penyusutan', 'BMN', [
      { label: 'Data ATB / BMN Dihentikan / Ekstrakomptabel terisi', passed: report.bmnLainnya.asetTakBerwujudBruto > 0 || report.bmnLainnya.asetDihentikanOperasionalBruto > 0 || report.bmnLainnya.ekstrakomptabelBruto > 0 },
      { label: 'Catatan Aset Lainnya & KDP terisi', passed: report.bmnLainnya.catatanAsetLainnya.trim().length >= 20 },
    ]),
    evaluateModule(
      'bmn_rekonsiliasi',
      'BMN-05',
      'Rekonsiliasi Laporan Barang vs LK (Tabel 65)',
      'BMN',
      [
        { label: 'Pos Rekonsiliasi Tabel 65 terisi', passed: report.bmnRekonsiliasi.length >= 5 },
        { label: 'Seluruh baris rekonsiliasi berselisih Rp 0', passed: bmnSum.rekonMismatchCount === 0 && report.bmnRekonsiliasi.length > 0 },
      ],
      bmnSum.rekonMismatchCount > 0,
    ),
    evaluateModule('bmn_psp', 'BMN-06', 'PSP, Pengelolaan BMN & Temuan BPK (Tabel 67–70)', 'BMN', [
      { label: 'Data Penetapan Status Penggunaan (PSP) terisi', passed: bmnSum.pspTotalUnit > 0 },
      { label: 'Ringkasan Pengelolaan BMN & Rusak Berat terisi', passed: report.bmnPsp.rusakBeratUnit >= 0 && report.bmnPsp.tindakLanjutBpk.trim().length >= 15 },
      { label: 'Permasalahan & Langkah Strategis BMN terisi', passed: report.bmnPsp.permasalahanBmn.trim().length >= 15 && report.bmnPsp.langkahStrategis.trim().length >= 15 },
    ]),
  ];

  const calkMods = modules.filter((m) => m.group === 'CaLK');
  const bmnMods = modules.filter((m) => m.group === 'BMN');

  const avg = (items: ModuleProgressItem[]) =>
    Math.round(items.reduce((acc, m) => acc + m.percent, 0) / items.length);

  const calkPercent = avg(calkMods);
  const bmnPercent = avg(bmnMods);
  const overallPercent = avg(modules);
  const completedModules = modules.filter((m) => m.status === 'lengkap').length;

  return {
    overallPercent,
    calkPercent,
    bmnPercent,
    completedModules,
    totalModules: modules.length,
    isReadyToExport:
      neracaSum.current.isBalanced &&
      lpeSum.isReconciledWithNeraca &&
      bmnSum.rekonMismatchCount === 0,
    isNeracaBalanced: neracaSum.current.isBalanced,
    isLpeReconciled: lpeSum.isReconciledWithNeraca,
    rekonMismatchCount: bmnSum.rekonMismatchCount,
    moduleProgress: modules,
    validationAlerts: alerts,
  };
}
