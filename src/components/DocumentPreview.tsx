import { FileSpreadsheet, FileText, Printer } from 'lucide-react';
import React from 'react';
import {
  calculateBmnRingkasanSaldoAkhir,
  calculateBmnSummary,
  calculateLoSummary,
  calculateLpeSummary,
  calculateLraSummary,
  calculateNeracaSummary,
  formatPeriodLabel,
  formatRupiah,
  formatTanggalIndonesia,
} from '../lib/calculations.ts';
import type { ReportWorkspaceData, SatkerProfile } from '../lib/types.ts';

interface DocumentPreviewProps {
  report: ReportWorkspaceData;
  satker: SatkerProfile;
  onExportExcel: () => void;
  onExportPdf: () => void;
  isExportingExcel: boolean;
}

export function DocumentPreview({
  report,
  satker,
  onExportExcel,
  onExportPdf,
  isExportingExcel,
}: DocumentPreviewProps) {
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

  const nc = report.neraca.current;
  const np = report.neraca.previous;

  return (
    <div className="space-y-5">
      {/* Toolbar Pratinjau (Disembunyikan saat cetak) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4 border border-slate-200 bg-white p-4">
        <div>
          <h1 className="text-base font-bold text-slate-900">
            Pratinjau Dokumen Resmi Pemerintah (Template A4 CaLK &amp; LBMN)
          </h1>
          <p className="text-xs text-slate-600">
            Tata letak mengikuti format resmi {satker.kementerian} / Standar Akuntansi Pemerintahan (SAP Akrual).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 items-center gap-2 border border-slate-300 bg-white px-4 text-xs font-semibold whitespace-nowrap text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Cetak A4
          </button>
          <button
            type="button"
            disabled={isExportingExcel}
            onClick={onExportExcel}
            className="inline-flex h-10 items-center gap-2 border border-emerald-700 bg-emerald-700 px-4 text-xs font-semibold whitespace-nowrap text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            <FileSpreadsheet className="h-4 w-4" />
            {isExportingExcel ? 'Menyiapkan Excel...' : 'Ekspor Excel (.xlsx)'}
          </button>
          <button
            type="button"
            onClick={onExportPdf}
            className="inline-flex h-10 items-center gap-2 bg-blue-900 px-4 text-xs font-semibold whitespace-nowrap text-white hover:bg-blue-800"
          >
            <FileText className="h-4 w-4" />
            Ekspor PDF Resmi (.pdf)
          </button>
        </div>
      </div>

      {/* Lembar A4 Pratinjau */}
      <div className="print-document-sheet mx-auto max-w-[820px] space-y-8 border border-slate-300 bg-white p-8 font-serif text-slate-900 sm:p-12">
        {/* 1. KOP SURAT RESMI & SPTJM */}
        <div className="border-b-4 border-double border-blue-950 pb-4 text-center">
          <div className="text-sm font-bold tracking-wide text-blue-950 uppercase">
            {satker.kementerian}
          </div>
          <div className="text-xs font-bold tracking-wide text-blue-900 uppercase">
            {satker.unitEselon1}
          </div>
          <div className="mt-0.5 text-base font-bold text-slate-950 uppercase">
            {satker.namaSatker}
          </div>
          <div className="mt-1 font-sans text-[11px] text-slate-600">
            {satker.alamat}, {satker.kota} | Telp. {satker.telepon} | Email: {satker.email}
          </div>
        </div>

        <div className="space-y-4">
          <div className="text-center">
            <div className="text-sm font-bold uppercase underline">
              PERNYATAAN TANGGUNG JAWAB (SPTJM)
            </div>
            <div className="mt-1 font-sans text-xs text-slate-700">
              Nomor: {report.identitas.nomorSptjm || '-'}
            </div>
          </div>

          <p className="text-justify text-xs leading-relaxed">
            {report.identitas.pernyataanTanggungJawab || 'Pernyataan tanggung jawab belum diisi.'}
          </p>

          <div className="pt-2">
            <div className="text-xs font-bold uppercase">Kata Pengantar &amp; Ringkasan Eksekutif</div>
            <p className="mt-1 text-justify text-xs leading-relaxed">
              {report.identitas.kataPengantar} {report.identitas.ringkasanNarasi}
            </p>
          </div>

          <div className="flex justify-end pt-4">
            <div className="w-72 text-xs">
              <div>
                {report.identitas.kotaPenetapan || satker.kota},{' '}
                {formatTanggalIndonesia(report.identitas.tanggalLaporan)}
              </div>
              <div>Kuasa Pengguna Anggaran / Kuasa Pengguna Barang,</div>
              <div className="my-4 border border-dashed border-slate-300 bg-slate-50 px-3 py-2 font-sans text-[11px] text-slate-600 italic">
                Ditandatangani secara elektronik (BSrE)
              </div>
              <div className="font-bold underline">{satker.kpaNama}</div>
              <div>NIP. {satker.kpaNip}</div>
            </div>
          </div>
        </div>

        {/* 2. LAPORAN REALISASI ANGGARAN */}
        <div className="print-page-break space-y-3 pt-4 font-sans">
          <div className="bg-[#002060] px-3 py-2 text-xs font-bold text-white uppercase">
            I. LAPORAN REALISASI ANGGARAN — {periodInfo.shortLabel}
          </div>
          <div className="text-[11px] text-slate-600 italic">
            {periodInfo.endingDateText} (Dalam Rupiah)
          </div>
          <table className="w-full border-collapse border border-slate-700 text-[11px]">
            <thead>
              <tr className="bg-[#FFFF00] font-bold text-slate-900">
                <th className="border border-slate-700 px-2 py-1.5 text-left">Uraian</th>
                <th className="border border-slate-700 px-2 py-1.5 text-center">Cat.</th>
                <th className="border border-slate-700 px-2 py-1.5 text-right">Anggaran</th>
                <th className="border border-slate-700 px-2 py-1.5 text-right">Realisasi</th>
                <th className="border border-slate-700 px-2 py-1.5 text-right">%</th>
                <th className="border border-slate-700 px-2 py-1.5 text-right">
                  Realisasi {report.identitas.tahunSebelumnya}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-700 px-2 py-1">Penerimaan Negara Bukan Pajak</td>
                <td className="border border-slate-700 px-2 py-1 text-center font-mono">B.1</td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(report.lra.pnbpAnggaran, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(report.lra.pnbpRealisasi, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {lraSum.persenPendapatan}%
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(report.lra.pnbpPrevRealisasi, false)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-700 px-2 py-1">Belanja Pegawai (51)</td>
                <td className="border border-slate-700 px-2 py-1 text-center font-mono">B.3</td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(report.lra.pegawaiAnggaran, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(report.lra.pegawaiRealisasi, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {lraSum.persenPegawai}%
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(report.lra.pegawaiPrevRealisasi, false)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-700 px-2 py-1">Belanja Barang (52)</td>
                <td className="border border-slate-700 px-2 py-1 text-center font-mono">B.4</td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(report.lra.barangAnggaran, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(report.lra.barangRealisasi, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {lraSum.persenBarang}%
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(report.lra.barangPrevRealisasi, false)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-700 px-2 py-1">Belanja Modal (53)</td>
                <td className="border border-slate-700 px-2 py-1 text-center font-mono">B.5</td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(report.lra.modalAnggaran, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(report.lra.modalRealisasi, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {lraSum.persenModal}%
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(report.lra.modalPrevRealisasi, false)}
                </td>
              </tr>
              <tr className="bg-[#FFC000] font-bold">
                <td className="border border-slate-700 px-2 py-1.5">JUMLAH BELANJA</td>
                <td className="border border-slate-700 px-2 py-1.5 text-center font-mono">B.2</td>
                <td className="border border-slate-700 px-2 py-1.5 text-right font-mono tabular-nums">
                  {formatRupiah(lraSum.totalBelanjaAnggaran, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1.5 text-right font-mono tabular-nums">
                  {formatRupiah(lraSum.totalBelanjaRealisasi, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1.5 text-right font-mono tabular-nums">
                  {lraSum.persenBelanja}%
                </td>
                <td className="border border-slate-700 px-2 py-1.5 text-right font-mono tabular-nums">
                  {formatRupiah(lraSum.totalBelanjaPrev, false)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 3. NERACA KOMPARATIF */}
        <div className="space-y-3 pt-2 font-sans">
          <div className="bg-[#002060] px-3 py-2 text-xs font-bold text-white uppercase">
            II. NERACA — PER {periodInfo.shortLabel.toUpperCase()}
          </div>
          <table className="w-full border-collapse border border-slate-700 text-[11px]">
            <thead>
              <tr className="bg-[#FFFF00] font-bold text-slate-900">
                <th className="border border-slate-700 px-2 py-1.5 text-left">Uraian Akun</th>
                <th className="border border-slate-700 px-2 py-1.5 text-center">Cat.</th>
                <th className="border border-slate-700 px-2 py-1.5 text-right">
                  {periodInfo.shortLabel}
                </th>
                <th className="border border-slate-700 px-2 py-1.5 text-right">
                  {periodInfo.comparativeDateText}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-700 px-2 py-1">Kas di Bendahara &amp; Setara Kas</td>
                <td className="border border-slate-700 px-2 py-1 text-center font-mono">C.1-3</td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(nc.kasBendaharaPengeluaran + nc.kasBendaharaPenerimaan + nc.kasLainnyaSetaraKas, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(np.kasBendaharaPengeluaran + np.kasBendaharaPenerimaan + np.kasLainnyaSetaraKas, false)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-700 px-2 py-1">Persediaan</td>
                <td className="border border-slate-700 px-2 py-1 text-center font-mono">C.11</td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(nc.persediaan, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(np.persediaan, false)}
                </td>
              </tr>
              <tr className="bg-slate-100 font-bold">
                <td className="border border-slate-700 px-2 py-1">Jumlah Aset Lancar</td>
                <td className="border border-slate-700 px-2 py-1" />
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(neracaSum.current.jumlahAsetLancar, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(neracaSum.previous.jumlahAsetLancar, false)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-700 px-2 py-1">Aset Tetap Bruto (Tanah, PM, Gedung, JIJ, ATL, KDP)</td>
                <td className="border border-slate-700 px-2 py-1 text-center font-mono">C.15-20</td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(neracaSum.current.asetTetapBruto, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(neracaSum.previous.asetTetapBruto, false)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-700 px-2 py-1">Akumulasi Penyusutan Aset Tetap</td>
                <td className="border border-slate-700 px-2 py-1 text-center font-mono">C.21</td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(-nc.akumulasiPenyusutanAt, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(-np.akumulasiPenyusutanAt, false)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-700 px-2 py-1">Aset Lainnya Neto</td>
                <td className="border border-slate-700 px-2 py-1 text-center font-mono">C.22-24</td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(neracaSum.current.asetLainnyaNeto, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(neracaSum.previous.asetLainnyaNeto, false)}
                </td>
              </tr>
              <tr className="bg-[#FFC000] font-bold">
                <td className="border border-slate-700 px-2 py-1.5">JUMLAH ASET</td>
                <td className="border border-slate-700 px-2 py-1.5" />
                <td className="border border-slate-700 px-2 py-1.5 text-right font-mono tabular-nums">
                  {formatRupiah(neracaSum.current.jumlahAset, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1.5 text-right font-mono tabular-nums">
                  {formatRupiah(neracaSum.previous.jumlahAset, false)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-700 px-2 py-1">Kewajiban Jangka Pendek</td>
                <td className="border border-slate-700 px-2 py-1 text-center font-mono">C.25-29</td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(neracaSum.current.jumlahKewajiban, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(neracaSum.previous.jumlahKewajiban, false)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-700 px-2 py-1">Ekuitas</td>
                <td className="border border-slate-700 px-2 py-1 text-center font-mono">C.30</td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(nc.ekuitas, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(np.ekuitas, false)}
                </td>
              </tr>
              <tr className="bg-[#FFC000] font-bold">
                <td className="border border-slate-700 px-2 py-1.5">JUMLAH KEWAJIBAN DAN EKUITAS</td>
                <td className="border border-slate-700 px-2 py-1.5" />
                <td className="border border-slate-700 px-2 py-1.5 text-right font-mono tabular-nums">
                  {formatRupiah(neracaSum.current.jumlahKewajibanDanEkuitas, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1.5 text-right font-mono tabular-nums">
                  {formatRupiah(neracaSum.previous.jumlahKewajibanDanEkuitas, false)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 3B. LAPORAN OPERASIONAL & LAPORAN PERUBAHAN EKUITAS */}
        <div className="space-y-3 pt-2 font-sans">
          <div className="bg-[#002060] px-3 py-2 text-xs font-bold text-white uppercase">
            III. LAPORAN OPERASIONAL (LO) &amp; IV. PERUBAHAN EKUITAS (LPE)
          </div>
          <table className="w-full border-collapse border border-slate-700 text-[11px]">
            <thead>
              <tr className="bg-[#FFFF00] font-bold text-slate-900">
                <th className="border border-slate-700 px-2 py-1.5 text-left">Uraian LO &amp; LPE</th>
                <th className="border border-slate-700 px-2 py-1.5 text-center">Cat.</th>
                <th className="border border-slate-700 px-2 py-1.5 text-right">
                  {periodInfo.shortLabel}
                </th>
                <th className="border border-slate-700 px-2 py-1.5 text-right">
                  {periodInfo.comparativeDateText}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-700 px-2 py-1">Pendapatan Operasional (PNBP - LO)</td>
                <td className="border border-slate-700 px-2 py-1 text-center font-mono">D.1</td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(report.lo.current.pendapatanPnbpLo, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(report.lo.previous.pendapatanPnbpLo, false)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-700 px-2 py-1">Jumlah Beban Operasional</td>
                <td className="border border-slate-700 px-2 py-1 text-center font-mono">D.2-10</td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(loSum.current.jumlahBebanOperasional, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(loSum.previous.jumlahBebanOperasional, false)}
                </td>
              </tr>
              <tr className="bg-slate-100 font-bold">
                <td className="border border-slate-700 px-2 py-1">Surplus / (Defisit) LO</td>
                <td className="border border-slate-700 px-2 py-1 text-center font-mono">E.2</td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(loSum.current.surplusDefisitLo, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(loSum.previous.surplusDefisitLo, false)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-700 px-2 py-1">Ekuitas Awal</td>
                <td className="border border-slate-700 px-2 py-1 text-center font-mono">E.1</td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(report.lpe.ekuitasAwal, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(report.lpe.prevEkuitasAwal, false)}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-700 px-2 py-1">Koreksi Ekuitas &amp; Transaksi Antar Entitas</td>
                <td className="border border-slate-700 px-2 py-1 text-center font-mono">E.3-4</td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(lpeSum.totalKoreksiEkuitas + lpeSum.totalAntarEntitas, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                  {formatRupiah(report.lpe.prevKoreksiTotal + report.lpe.prevAntarEntitasTotal, false)}
                </td>
              </tr>
              <tr className="bg-[#FFC000] font-bold">
                <td className="border border-slate-700 px-2 py-1.5">EKUITAS AKHIR (LPE)</td>
                <td className="border border-slate-700 px-2 py-1.5 text-center font-mono">E.5</td>
                <td className="border border-slate-700 px-2 py-1.5 text-right font-mono tabular-nums">
                  {formatRupiah(lpeSum.ekuitasAkhir, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1.5 text-right font-mono tabular-nums">
                  {formatRupiah(lpeSum.prevEkuitasAkhir, false)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 4. RINGKASAN LBMN & REKONSILIASI TABEL 65 */}
        <div className="print-page-break space-y-3 pt-4 font-sans">
          <div className="bg-[#005BAB] px-3 py-2 text-xs font-bold text-white uppercase">
            LAPORAN BARANG MILIK NEGARA — RINGKASAN BMN &amp; REKONSILIASI (TABEL 65)
          </div>
          <table className="w-full border-collapse border border-slate-700 text-[11px]">
            <thead>
              <tr className="bg-[#9BC2E6] font-bold text-slate-900">
                <th className="border border-slate-700 px-2 py-1.5 text-left">Kode</th>
                <th className="border border-slate-700 px-2 py-1.5 text-left">Uraian Akun BMN</th>
                <th className="border border-slate-700 px-2 py-1.5 text-right">Saldo Awal</th>
                <th className="border border-slate-700 px-2 py-1.5 text-right">Saldo Akhir</th>
              </tr>
            </thead>
            <tbody>
              {report.bmnRingkasan.map((row) => (
                <tr key={row.id}>
                  <td className="border border-slate-700 px-2 py-1 font-mono">{row.kodeAkun}</td>
                  <td className="border border-slate-700 px-2 py-1">{row.uraianAkun}</td>
                  <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                    {formatRupiah(row.saldoAwal, false)}
                  </td>
                  <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                    {formatRupiah(calculateBmnRingkasanSaldoAkhir(row), false)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="pt-2 text-xs font-bold text-slate-900">
            Tabel 65. Perbandingan Nilai BMN (Laporan Barang vs Laporan Keuangan) — Ekuitas LPE:{' '}
            <span className="font-mono">{formatRupiah(lpeSum.ekuitasAkhir)}</span>
          </div>
          <table className="w-full border-collapse border border-slate-700 text-[11px]">
            <thead>
              <tr className="bg-[#FFFF00] font-bold text-slate-900">
                <th className="border border-slate-700 px-2 py-1.5 text-left">Akun</th>
                <th className="border border-slate-700 px-2 py-1.5 text-right">Laporan Barang</th>
                <th className="border border-slate-700 px-2 py-1.5 text-right">Laporan Keuangan</th>
                <th className="border border-slate-700 px-2 py-1.5 text-right">Selisih</th>
              </tr>
            </thead>
            <tbody>
              {report.bmnRekonsiliasi.map((rk) => (
                <tr key={rk.id}>
                  <td className="border border-slate-700 px-2 py-1">
                    {rk.kodeAkun} — {rk.uraian}
                  </td>
                  <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                    {formatRupiah(rk.nilaiLaporanBarang, false)}
                  </td>
                  <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                    {formatRupiah(rk.nilaiLaporanKeuangan, false)}
                  </td>
                  <td className="border border-slate-700 px-2 py-1 text-right font-mono tabular-nums">
                    {formatRupiah(rk.nilaiLaporanBarang - rk.nilaiLaporanKeuangan, false)}
                  </td>
                </tr>
              ))}
              <tr className="bg-[#FFC000] font-bold">
                <td className="border border-slate-700 px-2 py-1.5">JUMLAH REKONSILIASI</td>
                <td className="border border-slate-700 px-2 py-1.5 text-right font-mono tabular-nums">
                  {formatRupiah(bmnSum.totalNilaiBarangRekon, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1.5 text-right font-mono tabular-nums">
                  {formatRupiah(bmnSum.totalNilaiKeuanganRekon, false)}
                </td>
                <td className="border border-slate-700 px-2 py-1.5 text-right font-mono tabular-nums">
                  {formatRupiah(bmnSum.totalSelisihRekon, false)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
