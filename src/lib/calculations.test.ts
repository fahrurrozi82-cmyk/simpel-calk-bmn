import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateBmnSummary,
  calculateLoSummary,
  calculateLpeSummary,
  calculateLraSummary,
  calculateNeracaSummary,
  formatPeriodLabel,
  formatRupiah,
  formatTanggalIndonesia,
} from './calculations.ts';
import { createSeedReports } from './seedData.ts';

test('formatPeriodLabel handles bulanan (including leap year), triwulanan, semesteran, and tahunan', () => {
  const feb2024 = formatPeriodLabel('bulanan', 2, 2024);
  assert.equal(feb2024.shortLabel, 'Bulan Februari 2024');
  assert.equal(feb2024.endingDateText, 'Untuk Periode yang Berakhir Tanggal 29 Februari 2024');

  const tw3 = formatPeriodLabel('triwulanan', 3, 2026);
  assert.equal(tw3.shortLabel, 'Triwulan III TA 2026');
  assert.equal(tw3.endingDateText, 'Untuk Periode yang Berakhir Tanggal 30 September 2026');

  const sem1 = formatPeriodLabel('semesteran', 1, 2026);
  assert.equal(sem1.shortLabel, 'Semester I TA 2026');
  assert.equal(sem1.endingDateText, 'Untuk Periode yang Berakhir Tanggal 30 Juni 2026');

  const tahunan = formatPeriodLabel('tahunan', 1, 2026);
  assert.equal(tahunan.shortLabel, 'Tahun Anggaran 2026');
  assert.equal(tahunan.endingDateText, 'Untuk Tahun yang Berakhir Tanggal 31 Desember 2026');
});

test('Seeded Semester I 2026 report has perfectly balanced Neraca, LPE reconciliation, and BMN vs LK reconciliation', () => {
  const [sem1] = createSeedReports();
  const lra = calculateLraSummary(sem1.lra);
  const neraca = calculateNeracaSummary(sem1.neraca);
  const lo = calculateLoSummary(sem1.lo);
  const lpe = calculateLpeSummary(
    sem1.lpe,
    lo.current.surplusDefisitLo,
    lo.previous.surplusDefisitLo,
    neraca.current.ekuitas,
  );
  const bmn = calculateBmnSummary({
    ringkasan: sem1.bmnRingkasan,
    persediaan: sem1.bmnPersediaan,
    asetTetap: sem1.bmnAsetTetap,
    lainnya: sem1.bmnLainnya,
    rekonsiliasi: sem1.bmnRekonsiliasi,
    psp: sem1.bmnPsp,
  });

  assert.equal(lra.totalBelanjaAnggaran, 39_200_000_000);
  assert.equal(lra.totalBelanjaRealisasi, 19_028_000_000);
  assert.equal(lra.paguMinusPos.length, 0);

  assert.equal(neraca.current.isBalanced, true);
  assert.equal(neraca.current.selisihBalance, 0);
  assert.equal(neraca.previous.isBalanced, true);

  assert.equal(lpe.ekuitasAkhir, neraca.current.ekuitas);
  assert.equal(lpe.isReconciledWithNeraca, true);

  assert.equal(bmn.totalMutasiPersediaanAkhir, sem1.neraca.current.persediaan);
  assert.equal(bmn.totalAsetTetapBrutoAkhir, neraca.current.asetTetapBruto);
  assert.equal(bmn.totalAkumulasiPenyusutanAt, sem1.neraca.current.akumulasiPenyusutanAt);
  assert.equal(bmn.rekonMismatchCount, 0);
  assert.equal(bmn.totalSelisihRekon, 0);
});

test('formatRupiah renders negative numbers in accounting parentheses', () => {
  assert.equal(formatRupiah(1_250_000), 'Rp 1.250.000');
  assert.equal(formatRupiah(-450_000), '(Rp 450.000)');
});

test('formatTanggalIndonesia converts YYYY-MM-DD into formal Indonesian date', () => {
  assert.equal(formatTanggalIndonesia('2026-07-15'), '15 Juli 2026');
  assert.equal(formatTanggalIndonesia('2026-10-09'), '9 Oktober 2026');
});
