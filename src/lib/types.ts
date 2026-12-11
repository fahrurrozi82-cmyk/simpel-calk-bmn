export type PeriodType = 'bulanan' | 'triwulanan' | 'semesteran' | 'tahunan';

export type ReportStatus = 'draft' | 'review' | 'final';

export type ModuleKey =
  | 'calk_identitas'
  | 'calk_lra'
  | 'calk_neraca'
  | 'calk_lo'
  | 'calk_lpe'
  | 'calk_catatan'
  | 'bmn_ringkasan'
  | 'bmn_persediaan'
  | 'bmn_aset_tetap'
  | 'bmn_lainnya'
  | 'bmn_rekonsiliasi'
  | 'bmn_psp';

export interface SatkerProfile {
  id: string;
  ownerId: string;
  kodeSatker: string;
  namaSatker: string;
  kementerian: string;
  unitEselon1: string;
  kodeWilayah: string;
  alamat: string;
  kota: string;
  email: string;
  telepon: string;
  kpaNama: string;
  kpaNip: string;
  ppkNama: string;
  ppkNip: string;
  bendaharaNama: string;
  bendaharaNip: string;
  operatorBmnNama: string;
  operatorBmnNip: string;
  jumlahPegawai: number;
}

export interface IdentitasCaLK {
  nomorSptjm: string;
  tanggalLaporan: string;
  kotaPenetapan: string;
  tahunSebelumnya: number;
  kataPengantar: string;
  pernyataanTanggungJawab: string;
  ringkasanNarasi: string;
  pendekatanPenyusunan: string;
  basisAkuntansi: string;
  dasarPengukuran: string;
  kebijakanAkuntansi: string;
}

export interface DipaRevisionRow {
  id: string;
  revisiKe: string;
  tanggal: string;
  nomorSpDipa: string;
  digitalStamp: string;
  paguAnggaran: number;
}

export interface PrioritasRoRow {
  id: string;
  kodeRo: string;
  uraianRo: string;
  anggaran: number;
  realisasi: number;
  targetVolume: string;
  capaianVolume: string;
}

export interface LraData {
  pnbpAnggaran: number;
  pnbpRealisasi: number;
  pnbpPrevRealisasi: number;
  pegawaiAnggaran: number;
  pegawaiRealisasi: number;
  pegawaiPrevRealisasi: number;
  barangAnggaran: number;
  barangRealisasi: number;
  barangPrevRealisasi: number;
  modalAnggaran: number;
  modalRealisasi: number;
  modalPrevRealisasi: number;
  bansosAnggaran: number;
  bansosRealisasi: number;
  bansosPrevRealisasi: number;
  catatanLra: string;
  revisiDipa: DipaRevisionRow[];
  prioritasNasional: PrioritasRoRow[];
}

export interface TanahDetailRow {
  id: string;
  kodeBarang: string;
  lokasi: string;
  luasM2: number;
  nilaiPerolehan: number;
  statusSertifikat: string;
}

export interface UtangDetailRow {
  id: string;
  nomorDokumen: string;
  uraian: string;
  nilai: number;
  kategori: 'SPP Belum SP2D' | 'SPBy/BAST Belum Ditagihkan';
}

export interface NeracaValues {
  // Aset Lancar
  kasBendaharaPengeluaran: number;
  kasBendaharaPenerimaan: number;
  kasLainnyaSetaraKas: number;
  piutangBukanPajak: number;
  bagianLancarTpTgr: number;
  bagianLancarTpa: number;
  penyisihanPiutangLancar: number; // positif (akan dikurangkan)
  belanjaDibayarDimuka: number;
  uangMukaBelanja: number;
  pendapatanMasihHarusDiterima: number;
  persediaan: number;
  // Piutang Jangka Panjang
  tagihanTpTgr: number;
  tpaJangkaPanjang: number;
  penyisihanPiutangJp: number; // positif (akan dikurangkan)
  // Aset Tetap
  tanah: number;
  peralatanDanMesin: number;
  gedungDanBangunan: number;
  jalanIrigasiJaringan: number;
  asetTetapLainnya: number;
  kdp: number;
  akumulasiPenyusutanAt: number; // positif (akan dikurangkan)
  // Aset Lainnya
  asetTidakBerwujud: number;
  asetLainLain: number;
  akumulasiAmortisasiAsetLainnya: number; // positif (akan dikurangkan)
  // Kewajiban Jangka Pendek
  uangMukaKppn: number;
  utangPihakKetiga: number;
  utangBelumDitagihkan: number;
  pendapatanDiterimaDimuka: number;
  bebanMasihHarusDibayar: number;
  // Ekuitas
  ekuitas: number;
}

export interface NeracaData {
  current: NeracaValues;
  previous: NeracaValues;
  catatanNeraca: string;
  daftarTanah: TanahDetailRow[];
  daftarUtang: UtangDetailRow[];
}

export interface SelisihBelanjaBebanRow {
  id: string;
  pos: string;
  nilaiBelanjaLra: number;
  nilaiBebanLo: number;
  penjelasan: string;
}

export interface LoValues {
  pendapatanPnbpLo: number;
  bebanPegawai: number;
  bebanPersediaan: number;
  bebanBarangJasa: number;
  bebanPemeliharaan: number;
  bebanPerjalananDinas: number;
  bebanBarangMasyarakat: number;
  bebanBansos: number;
  bebanPenyusutanAmortisasi: number;
  bebanPenyisihanPiutang: number;
  surplusPelepasanAset: number;
  surplusNonOpsLainnya: number;
  posLuarBiasa: number;
}

export interface LoData {
  current: LoValues;
  previous: LoValues;
  catatanLo: string;
  selisihBelanjaBeban: SelisihBelanjaBebanRow[];
}

export interface LpeData {
  ekuitasAwal: number;
  prevEkuitasAwal: number;
  koreksiKebijakan: number;
  penyesuaianNilaiAset: number;
  koreksiPersediaan: number;
  selisihRevaluasi: number;
  koreksiAsetNonRevaluasi: number;
  reklasifikasiLainnya: number;
  prevKoreksiTotal: number;
  ddel: number;
  dkel: number;
  transferMasuk: number;
  transferKeluar: number;
  pengesahanHibah: number;
  prevAntarEntitasTotal: number;
  catatanLpe: string;
}

export interface BbmKapalRow {
  id: string;
  namaArmada: string;
  jenisBbm: string;
  volumeLiter: number;
  nilaiRupiah: number;
  keterangan: string;
}

export interface CatatanLainData {
  penggunaanBbm: BbmKapalRow[];
  paguMinusCatatan: string;
  bankGaransiNilai: number;
  rekeningBppJumlah: number;
  transaksiGantungCatatan: string;
  capaianOutputFungsi: string;
  halPentingLainnya: string;
}

export interface BmnRingkasanRow {
  id: string;
  kodeAkun: string;
  uraianAkun: string;
  kategori: 'persediaan' | 'intrakomptabel' | 'ekstrakomptabel';
  saldoAwal: number;
  mutasiTambah: number;
  mutasiKurang: number;
}

export interface BmnPersediaanMutasiRow {
  id: string;
  kodeBarang: string;
  uraian: string;
  saldoAwal: number;
  pembelianM02: number;
  transferMasukM03: number;
  hibahMasukM04: number;
  pemakaianK01: number;
  transferKeluarK02: number;
  penghapusanK04: number;
  penyesuaianOpname: number;
}

export interface BmnAsetTetapBidangRow {
  id: string;
  kodeBidang: string;
  uraianBidang: string;
  kelompok: 'tanah' | 'peralatan_mesin' | 'gedung_bangunan' | 'jij' | 'atl' | 'kdp';
  kuantitasAwal: number;
  kuantitasAkhir: number;
  nilaiAwal: number;
  mutasiTambah: number;
  mutasiKurang: number;
  akumulasiPenyusutan: number;
  kondisiBaik: number;
  kondisiRusakRingan: number;
  kondisiRusakBerat: number;
}

export interface BmnAsetLainnyaData {
  kemitraanPihakKetiga: number;
  asetTakBerwujudBruto: number;
  akumulasiAmortisasiAtb: number;
  asetDihentikanOperasionalBruto: number;
  akumulasiPenyusutanDihentikan: number;
  unitDihentikan: number;
  ekstrakomptabelBruto: number;
  akumulasiPenyusutanEkstra: number;
  catatanAsetLainnya: string;
}

export interface BmnRekonsiliasiRow {
  id: string;
  kodeAkun: string;
  uraian: string;
  nilaiLaporanBarang: number;
  nilaiLaporanKeuangan: number;
  penjelasanSelisih: string;
}

export interface BmnPspPengelolaanData {
  pspSudahUnit: number;
  pspSudahNilai: number;
  pspBelumUnit: number;
  pspBelumNilai: number;
  catatanPsp: string;
  penggunaanNilai: number;
  pemanfaatanNilai: number;
  pemindahtangananNilai: number;
  penghapusanNilai: number;
  bmnIdleNilai: number;
  rusakBeratUnit: number;
  rusakBeratNilai: number;
  hilangUnit: number;
  temuanBpkImbNup: number;
  tindakLanjutBpk: string;
  permasalahanBmn: string;
  langkahStrategis: string;
}

export type FinalizationRole = 'Operator' | 'PPK' | 'KPA';

export interface ReportFinalizationInfo {
  role: FinalizationRole;
  note: string;
  finalizedAtIso: string;
}

export interface ReportWorkspaceData {
  id: string;
  ownerId: string;
  satkerId: string;
  periodType: PeriodType;
  periodValue: number;
  fiscalYear: number;
  title: string;
  status: ReportStatus;
  finalization?: ReportFinalizationInfo;
  identitas: IdentitasCaLK;
  lra: LraData;
  neraca: NeracaData;
  lo: LoData;
  lpe: LpeData;
  catatanLain: CatatanLainData;
  bmnRingkasan: BmnRingkasanRow[];
  bmnPersediaan: BmnPersediaanMutasiRow[];
  bmnAsetTetap: BmnAsetTetapBidangRow[];
  bmnLainnya: BmnAsetLainnyaData;
  bmnRekonsiliasi: BmnRekonsiliasiRow[];
  bmnPsp: BmnPspPengelolaanData;
  updatedAtIso: string;
}
