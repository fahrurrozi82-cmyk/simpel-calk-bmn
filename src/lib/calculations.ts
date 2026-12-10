import type {
  BmnAsetLainnyaData,
  BmnAsetTetapBidangRow,
  BmnPersediaanMutasiRow,
  BmnPspPengelolaanData,
  BmnRekonsiliasiRow,
  BmnRingkasanRow,
  LoData,
  LoValues,
  LpeData,
  LraData,
  NeracaData,
  NeracaValues,
  PeriodType,
} from './types.ts';

const BULAN_INDO = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const ROMAWI_TRIWULAN = ['I', 'II', 'III', 'IV'];
const ROMAWI_SEMESTER = ['I', 'II'];

function lastDayOfMonth(year: number, month1Based: number): number {
  return new Date(year, month1Based, 0).getDate();
}

export interface PeriodLabelInfo {
  shortLabel: string;
  formalTitleSuffix: string;
  endingDateText: string;
  comparativeDateText: string;
  periodKindBadge: string;
}

export function formatPeriodLabel(
  periodType: PeriodType,
  periodValue: number,
  fiscalYear: number,
): PeriodLabelInfo {
  const prevYear = fiscalYear - 1;
  const safeVal = Math.max(1, Math.floor(periodValue));

  if (periodType === 'bulanan') {
    const month = Math.min(12, safeVal);
    const day = lastDayOfMonth(fiscalYear, month);
    const monthName = BULAN_INDO[month - 1];
    const prevDay = lastDayOfMonth(prevYear, month);
    return {
      shortLabel: `Bulan ${monthName} ${fiscalYear}`,
      formalTitleSuffix: `BULAN ${monthName.toUpperCase()} TAHUN ANGGARAN ${fiscalYear}`,
      endingDateText: `Untuk Periode yang Berakhir Tanggal ${day} ${monthName} ${fiscalYear}`,
      comparativeDateText: `31 Desember ${prevYear} / ${prevDay} ${monthName} ${prevYear}`,
      periodKindBadge: 'Bulanan',
    };
  }

  if (periodType === 'triwulanan') {
    const tw = Math.min(4, safeVal);
    const endMonth = tw * 3;
    const day = lastDayOfMonth(fiscalYear, endMonth);
    const monthName = BULAN_INDO[endMonth - 1];
    const romawi = ROMAWI_TRIWULAN[tw - 1];
    return {
      shortLabel: `Triwulan ${romawi} TA ${fiscalYear}`,
      formalTitleSuffix: `TRIWULAN ${romawi} TAHUN ANGGARAN ${fiscalYear}`,
      endingDateText: `Untuk Periode yang Berakhir Tanggal ${day} ${monthName} ${fiscalYear}`,
      comparativeDateText: `31 Desember ${prevYear} / ${day} ${monthName} ${prevYear}`,
      periodKindBadge: 'Triwulanan',
    };
  }

  if (periodType === 'semesteran') {
    const sem = Math.min(2, safeVal);
    const endMonth = sem === 1 ? 6 : 12;
    const day = lastDayOfMonth(fiscalYear, endMonth);
    const monthName = BULAN_INDO[endMonth - 1];
    const romawi = ROMAWI_SEMESTER[sem - 1];
    return {
      shortLabel: `Semester ${romawi} TA ${fiscalYear}`,
      formalTitleSuffix: `SEMESTER ${romawi} TAHUN ANGGARAN ${fiscalYear}`,
      endingDateText: `Untuk Periode yang Berakhir Tanggal ${day} ${monthName} ${fiscalYear}`,
      comparativeDateText: `31 Desember ${prevYear}`,
      periodKindBadge: 'Semesteran',
    };
  }

  return {
    shortLabel: `Tahun Anggaran ${fiscalYear}`,
    formalTitleSuffix: `TAHUN ANGGARAN ${fiscalYear} (AUDITED / TAHUNAN)`,
    endingDateText: `Untuk Tahun yang Berakhir Tanggal 31 Desember ${fiscalYear}`,
    comparativeDateText: `31 Desember ${prevYear}`,
    periodKindBadge: 'Tahunan',
  };
}

export function formatTanggalIndonesia(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate || '-';
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = BULAN_INDO[monthIdx];
  if (!monthName || day < 1 || day > 31) return isoDate;
  return `${day} ${monthName} ${year}`;
}

export function formatRupiah(value: number, withPrefix = true): string {
  const safe = Number.isFinite(value) ? value : 0;
  const absFormatted = new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(Math.abs(safe)));
  if (safe < 0) {
    return withPrefix ? `(Rp ${absFormatted})` : `(${absFormatted})`;
  }
  return withPrefix ? `Rp ${absFormatted}` : absFormatted;
}

export function formatPercent(part: number, whole: number): number {
  if (!Number.isFinite(whole) || whole === 0) return 0;
  return Number(((part / whole) * 100).toFixed(2));
}

export interface LraSummary {
  totalPendapatanAnggaran: number;
  totalPendapatanRealisasi: number;
  totalPendapatanPrev: number;
  persenPendapatan: number;
  totalBelanjaAnggaran: number;
  totalBelanjaRealisasi: number;
  totalBelanjaPrev: number;
  persenBelanja: number;
  persenPegawai: number;
  persenBarang: number;
  persenModal: number;
  persenBansos: number;
  surplusDefisitAnggaranLra: number;
  paguMinusPos: string[];
}

export function calculateLraSummary(lra: LraData): LraSummary {
  const totalPendapatanAnggaran = lra.pnbpAnggaran;
  const totalPendapatanRealisasi = lra.pnbpRealisasi;
  const totalPendapatanPrev = lra.pnbpPrevRealisasi;

  const totalBelanjaAnggaran =
    lra.pegawaiAnggaran + lra.barangAnggaran + lra.modalAnggaran + lra.bansosAnggaran;
  const totalBelanjaRealisasi =
    lra.pegawaiRealisasi + lra.barangRealisasi + lra.modalRealisasi + lra.bansosRealisasi;
  const totalBelanjaPrev =
    lra.pegawaiPrevRealisasi +
    lra.barangPrevRealisasi +
    lra.modalPrevRealisasi +
    lra.bansosPrevRealisasi;

  const paguMinusPos: string[] = [];
  if (lra.pegawaiRealisasi > lra.pegawaiAnggaran) paguMinusPos.push('Belanja Pegawai (51)');
  if (lra.barangRealisasi > lra.barangAnggaran) paguMinusPos.push('Belanja Barang (52)');
  if (lra.modalRealisasi > lra.modalAnggaran) paguMinusPos.push('Belanja Modal (53)');
  if (lra.bansosRealisasi > lra.bansosAnggaran) paguMinusPos.push('Belanja Bantuan Sosial (57)');

  return {
    totalPendapatanAnggaran,
    totalPendapatanRealisasi,
    totalPendapatanPrev,
    persenPendapatan: formatPercent(totalPendapatanRealisasi, totalPendapatanAnggaran),
    totalBelanjaAnggaran,
    totalBelanjaRealisasi,
    totalBelanjaPrev,
    persenBelanja: formatPercent(totalBelanjaRealisasi, totalBelanjaAnggaran),
    persenPegawai: formatPercent(lra.pegawaiRealisasi, lra.pegawaiAnggaran),
    persenBarang: formatPercent(lra.barangRealisasi, lra.barangAnggaran),
    persenModal: formatPercent(lra.modalRealisasi, lra.modalAnggaran),
    persenBansos: formatPercent(lra.bansosRealisasi, lra.bansosAnggaran),
    surplusDefisitAnggaranLra: totalPendapatanRealisasi - totalBelanjaRealisasi,
    paguMinusPos,
  };
}

export interface NeracaColumnSummary {
  jumlahAsetLancar: number;
  jumlahPiutangJpNeto: number;
  asetTetapBruto: number;
  asetTetapNeto: number;
  asetLainnyaBruto: number;
  asetLainnyaNeto: number;
  jumlahAset: number;
  jumlahKewajiban: number;
  ekuitas: number;
  jumlahKewajibanDanEkuitas: number;
  selisihBalance: number;
  isBalanced: boolean;
}

export function calculateNeracaColumn(val: NeracaValues): NeracaColumnSummary {
  const jumlahAsetLancar =
    val.kasBendaharaPengeluaran +
    val.kasBendaharaPenerimaan +
    val.kasLainnyaSetaraKas +
    val.piutangBukanPajak +
    val.bagianLancarTpTgr +
    val.bagianLancarTpa -
    val.penyisihanPiutangLancar +
    val.belanjaDibayarDimuka +
    val.uangMukaBelanja +
    val.pendapatanMasihHarusDiterima +
    val.persediaan;

  const jumlahPiutangJpNeto =
    val.tagihanTpTgr + val.tpaJangkaPanjang - val.penyisihanPiutangJp;

  const asetTetapBruto =
    val.tanah +
    val.peralatanDanMesin +
    val.gedungDanBangunan +
    val.jalanIrigasiJaringan +
    val.asetTetapLainnya +
    val.kdp;

  const asetTetapNeto = asetTetapBruto - val.akumulasiPenyusutanAt;

  const asetLainnyaBruto = val.asetTidakBerwujud + val.asetLainLain;
  const asetLainnyaNeto = asetLainnyaBruto - val.akumulasiAmortisasiAsetLainnya;

  const jumlahAset =
    jumlahAsetLancar + jumlahPiutangJpNeto + asetTetapNeto + asetLainnyaNeto;

  const jumlahKewajiban =
    val.uangMukaKppn +
    val.utangPihakKetiga +
    val.utangBelumDitagihkan +
    val.pendapatanDiterimaDimuka +
    val.bebanMasihHarusDibayar;

  const jumlahKewajibanDanEkuitas = jumlahKewajiban + val.ekuitas;
  const selisihBalance = Math.round(jumlahAset - jumlahKewajibanDanEkuitas);

  return {
    jumlahAsetLancar,
    jumlahPiutangJpNeto,
    asetTetapBruto,
    asetTetapNeto,
    asetLainnyaBruto,
    asetLainnyaNeto,
    jumlahAset,
    jumlahKewajiban,
    ekuitas: val.ekuitas,
    jumlahKewajibanDanEkuitas,
    selisihBalance,
    isBalanced: selisihBalance === 0,
  };
}

export interface NeracaSummary {
  current: NeracaColumnSummary;
  previous: NeracaColumnSummary;
}

export function calculateNeracaSummary(neraca: NeracaData): NeracaSummary {
  return {
    current: calculateNeracaColumn(neraca.current),
    previous: calculateNeracaColumn(neraca.previous),
  };
}

export interface LoColumnSummary {
  jumlahPendapatanOperasional: number;
  jumlahBebanOperasional: number;
  surplusDefisitOperasional: number;
  jumlahNonOperasional: number;
  surplusDefisitSebelumPosLuarBiasa: number;
  surplusDefisitLo: number;
}

export function calculateLoColumn(val: LoValues): LoColumnSummary {
  const jumlahPendapatanOperasional = val.pendapatanPnbpLo;
  const jumlahBebanOperasional =
    val.bebanPegawai +
    val.bebanPersediaan +
    val.bebanBarangJasa +
    val.bebanPemeliharaan +
    val.bebanPerjalananDinas +
    val.bebanBarangMasyarakat +
    val.bebanBansos +
    val.bebanPenyusutanAmortisasi +
    val.bebanPenyisihanPiutang;

  const surplusDefisitOperasional = jumlahPendapatanOperasional - jumlahBebanOperasional;
  const jumlahNonOperasional = val.surplusPelepasanAset + val.surplusNonOpsLainnya;
  const surplusDefisitSebelumPosLuarBiasa = surplusDefisitOperasional + jumlahNonOperasional;
  const surplusDefisitLo = surplusDefisitSebelumPosLuarBiasa + val.posLuarBiasa;

  return {
    jumlahPendapatanOperasional,
    jumlahBebanOperasional,
    surplusDefisitOperasional,
    jumlahNonOperasional,
    surplusDefisitSebelumPosLuarBiasa,
    surplusDefisitLo,
  };
}

export interface LoSummary {
  current: LoColumnSummary;
  previous: LoColumnSummary;
}

export function calculateLoSummary(lo: LoData): LoSummary {
  return {
    current: calculateLoColumn(lo.current),
    previous: calculateLoColumn(lo.previous),
  };
}

export interface LpeSummary {
  totalKoreksiEkuitas: number;
  totalAntarEntitas: number;
  ekuitasAkhir: number;
  prevEkuitasAkhir: number;
  selisihLpeVsNeraca: number;
  isReconciledWithNeraca: boolean;
}

export function calculateLpeSummary(
  lpe: LpeData,
  surplusDefisitLoCurrent: number,
  surplusDefisitLoPrev: number,
  neracaEkuitasCurrent: number,
): LpeSummary {
  const totalKoreksiEkuitas =
    lpe.koreksiKebijakan +
    lpe.penyesuaianNilaiAset +
    lpe.koreksiPersediaan +
    lpe.selisihRevaluasi +
    lpe.koreksiAsetNonRevaluasi +
    lpe.reklasifikasiLainnya;

  const totalAntarEntitas =
    lpe.ddel -
    lpe.dkel +
    lpe.transferMasuk -
    lpe.transferKeluar +
    lpe.pengesahanHibah;

  const ekuitasAkhir =
    lpe.ekuitasAwal + surplusDefisitLoCurrent + totalKoreksiEkuitas + totalAntarEntitas;

  const prevEkuitasAkhir =
    lpe.prevEkuitasAwal +
    surplusDefisitLoPrev +
    lpe.prevKoreksiTotal +
    lpe.prevAntarEntitasTotal;

  const selisihLpeVsNeraca = Math.round(ekuitasAkhir - neracaEkuitasCurrent);

  return {
    totalKoreksiEkuitas,
    totalAntarEntitas,
    ekuitasAkhir,
    prevEkuitasAkhir,
    selisihLpeVsNeraca,
    isReconciledWithNeraca: selisihLpeVsNeraca === 0,
  };
}

export interface BmnSummary {
  totalPersediaanAwal: number;
  totalPersediaanAkhir: number;
  totalIntrakomptabelAwal: number;
  totalIntrakomptabelAkhir: number;
  totalEkstrakomptabelAwal: number;
  totalEkstrakomptabelAkhir: number;
  totalMutasiPersediaanAkhir: number;
  totalAsetTetapBrutoAkhir: number;
  totalAkumulasiPenyusutanAt: number;
  totalAsetTetapNeto: number;
  totalAkumulasiPenyusutanGrand: number;
  totalNilaiBarangRekon: number;
  totalNilaiKeuanganRekon: number;
  totalSelisihRekon: number;
  rekonMismatchCount: number;
  pspTotalUnit: number;
  pspTotalNilai: number;
  pspPersenUnit: number;
  pspPersenNilai: number;
}

export function calculateBmnRingkasanSaldoAkhir(row: BmnRingkasanRow): number {
  return row.saldoAwal + row.mutasiTambah - row.mutasiKurang;
}

export function calculatePersediaanRowAkhir(row: BmnPersediaanMutasiRow): number {
  return (
    row.saldoAwal +
    row.pembelianM02 +
    row.transferMasukM03 +
    row.hibahMasukM04 -
    row.pemakaianK01 -
    row.transferKeluarK02 -
    row.penghapusanK04 +
    row.penyesuaianOpname
  );
}

export function calculateAsetTetapRowAkhir(row: BmnAsetTetapBidangRow): number {
  return row.nilaiAwal + row.mutasiTambah - row.mutasiKurang;
}

export function calculateBmnSummary(params: {
  ringkasan: BmnRingkasanRow[];
  persediaan: BmnPersediaanMutasiRow[];
  asetTetap: BmnAsetTetapBidangRow[];
  lainnya: BmnAsetLainnyaData;
  rekonsiliasi: BmnRekonsiliasiRow[];
  psp: BmnPspPengelolaanData;
}): BmnSummary {
  const persediaanRows = params.ringkasan.filter((r) => r.kategori === 'persediaan');
  const intraRows = params.ringkasan.filter((r) => r.kategori === 'intrakomptabel');
  const ekstraRows = params.ringkasan.filter((r) => r.kategori === 'ekstrakomptabel');

  const totalPersediaanAwal = persediaanRows.reduce((acc, r) => acc + r.saldoAwal, 0);
  const totalPersediaanAkhir = persediaanRows.reduce(
    (acc, r) => acc + calculateBmnRingkasanSaldoAkhir(r),
    0,
  );
  const totalIntrakomptabelAwal = intraRows.reduce((acc, r) => acc + r.saldoAwal, 0);
  const totalIntrakomptabelAkhir = intraRows.reduce(
    (acc, r) => acc + calculateBmnRingkasanSaldoAkhir(r),
    0,
  );
  const totalEkstrakomptabelAwal = ekstraRows.reduce((acc, r) => acc + r.saldoAwal, 0);
  const totalEkstrakomptabelAkhir = ekstraRows.reduce(
    (acc, r) => acc + calculateBmnRingkasanSaldoAkhir(r),
    0,
  );

  const totalMutasiPersediaanAkhir = params.persediaan.reduce(
    (acc, r) => acc + calculatePersediaanRowAkhir(r),
    0,
  );

  const totalAsetTetapBrutoAkhir = params.asetTetap.reduce(
    (acc, r) => acc + calculateAsetTetapRowAkhir(r),
    0,
  );
  const totalAkumulasiPenyusutanAt = params.asetTetap.reduce(
    (acc, r) => acc + r.akumulasiPenyusutan,
    0,
  );
  const totalAsetTetapNeto = totalAsetTetapBrutoAkhir - totalAkumulasiPenyusutanAt;

  const totalAkumulasiPenyusutanGrand =
    totalAkumulasiPenyusutanAt +
    params.lainnya.akumulasiAmortisasiAtb +
    params.lainnya.akumulasiPenyusutanDihentikan +
    params.lainnya.akumulasiPenyusutanEkstra;

  const totalNilaiBarangRekon = params.rekonsiliasi.reduce(
    (acc, r) => acc + r.nilaiLaporanBarang,
    0,
  );
  const totalNilaiKeuanganRekon = params.rekonsiliasi.reduce(
    (acc, r) => acc + r.nilaiLaporanKeuangan,
    0,
  );
  const totalSelisihRekon = Math.round(totalNilaiBarangRekon - totalNilaiKeuanganRekon);
  const rekonMismatchCount = params.rekonsiliasi.filter(
    (r) => Math.round(r.nilaiLaporanBarang - r.nilaiLaporanKeuangan) !== 0,
  ).length;

  const pspTotalUnit = params.psp.pspSudahUnit + params.psp.pspBelumUnit;
  const pspTotalNilai = params.psp.pspSudahNilai + params.psp.pspBelumNilai;

  return {
    totalPersediaanAwal,
    totalPersediaanAkhir,
    totalIntrakomptabelAwal,
    totalIntrakomptabelAkhir,
    totalEkstrakomptabelAwal,
    totalEkstrakomptabelAkhir,
    totalMutasiPersediaanAkhir,
    totalAsetTetapBrutoAkhir,
    totalAkumulasiPenyusutanAt,
    totalAsetTetapNeto,
    totalAkumulasiPenyusutanGrand,
    totalNilaiBarangRekon,
    totalNilaiKeuanganRekon,
    totalSelisihRekon,
    rekonMismatchCount,
    pspTotalUnit,
    pspTotalNilai,
    pspPersenUnit: formatPercent(params.psp.pspSudahUnit, pspTotalUnit),
    pspPersenNilai: formatPercent(params.psp.pspSudahNilai, pspTotalNilai),
  };
}
