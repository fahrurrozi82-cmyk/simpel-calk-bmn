import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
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
  formatRupiah,
  formatTanggalIndonesia,
} from '../lib/calculations.ts';
import type { ReportWorkspaceData, SatkerProfile } from '../lib/types.ts';

function drawKopSurat(doc: jsPDF, satker: SatkerProfile, yStart = 14): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFont('times', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(0, 32, 96);
  doc.text(satker.kementerian.toUpperCase(), pageWidth / 2, yStart, { align: 'center' });
  doc.setFontSize(10.5);
  doc.text(satker.unitEselon1.toUpperCase(), pageWidth / 2, yStart + 5, { align: 'center' });
  doc.setFontSize(12);
  doc.text(satker.namaSatker.toUpperCase(), pageWidth / 2, yStart + 10.5, { align: 'center' });

  doc.setFont('times', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text(`${satker.alamat}, ${satker.kota}`, pageWidth / 2, yStart + 15.5, { align: 'center' });
  doc.text(`Telp. ${satker.telepon} | Email: ${satker.email} | Kode Satker: ${satker.kodeSatker}`, pageWidth / 2, yStart + 19.5, {
    align: 'center',
  });

  doc.setDrawColor(0, 32, 96);
  doc.setLineWidth(0.8);
  doc.line(15, yStart + 22, pageWidth - 15, yStart + 22);
  doc.setLineWidth(0.3);
  doc.line(15, yStart + 23.2, pageWidth - 15, yStart + 23.2);

  return yStart + 30;
}

function drawSectionBanner(doc: jsPDF, y: number, title: string): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(0, 32, 96);
  doc.rect(15, y, pageWidth - 30, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(255, 255, 255);
  doc.text(title, 18, y + 5.5);
  doc.setTextColor(15, 23, 42);
  return y + 12;
}

export function exportReportToPdf(
  report: ReportWorkspaceData,
  satker: SatkerProfile,
): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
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

  // HALAMAN 1: SAMPUL RESMI
  doc.setDrawColor(0, 32, 96);
  doc.setLineWidth(1.5);
  doc.rect(12, 12, pageWidth - 24, pageHeight - 24);
  doc.setDrawColor(245, 184, 0);
  doc.setLineWidth(0.7);
  doc.rect(14.5, 14.5, pageWidth - 29, pageHeight - 29);

  doc.setFillColor(0, 32, 96);
  doc.rect(14.5, 14.5, pageWidth - 29, 28, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(255, 255, 255);
  doc.text(satker.kementerian.toUpperCase(), pageWidth / 2, 26, { align: 'center' });
  doc.setFontSize(10);
  doc.setTextColor(253, 224, 71);
  doc.text(satker.unitEselon1.toUpperCase(), pageWidth / 2, 34, { align: 'center' });

  doc.setTextColor(0, 32, 96);
  doc.setFont('times', 'bold');
  doc.setFontSize(20);
  doc.text('CATATAN ATAS LAPORAN KEUANGAN', pageWidth / 2, 86, { align: 'center' });
  doc.text('(CaLK) & LAPORAN BARANG MILIK NEGARA', pageWidth / 2, 96, { align: 'center' });

  doc.setFillColor(245, 184, 0);
  doc.rect(40, 108, pageWidth - 80, 1.4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(periodInfo.formalTitleSuffix, pageWidth / 2, 124, { align: 'center' });

  doc.setFont('times', 'italic');
  doc.setFontSize(11);
  doc.setTextColor(51, 65, 85);
  doc.text(periodInfo.endingDateText, pageWidth / 2, 133, { align: 'center' });

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.rect(32, 162, pageWidth - 64, 46, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(0, 32, 96);
  doc.text('ENTITAS AKUNTANSI & KUASA PENGGUNA BARANG:', pageWidth / 2, 173, { align: 'center' });
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(satker.namaSatker.toUpperCase(), pageWidth / 2, 182, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Kode Satker: ${satker.kodeSatker}  |  Kode Wilayah: ${satker.kodeWilayah}`, pageWidth / 2, 190, {
    align: 'center',
  });
  doc.text(`${satker.alamat}, ${satker.kota}`, pageWidth / 2, 198, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(satker.kota.toUpperCase(), pageWidth / 2, 254, { align: 'center' });
  doc.text(`TAHUN ANGGARAN ${report.fiscalYear}`, pageWidth / 2, 261, { align: 'center' });

  // HALAMAN 2: SPTJM & KATA PENGANTAR
  doc.addPage();
  let y = drawKopSurat(doc, satker);
  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('PERNYATAAN TANGGUNG JAWAB (SPTJM)', pageWidth / 2, y, { align: 'center' });
  doc.setFont('times', 'normal');
  doc.setFontSize(10);
  doc.text(`Nomor: ${report.identitas.nomorSptjm || '-'}`, pageWidth / 2, y + 6, { align: 'center' });

  y += 14;
  const sptjmLines = doc.splitTextToSize(report.identitas.pernyataanTanggungJawab || '-', pageWidth - 30);
  doc.text(sptjmLines, 15, y);
  y += sptjmLines.length * 5 + 8;

  doc.setFont('times', 'bold');
  doc.text('KATA PENGANTAR & RINGKASAN EKSEKUTIF', 15, y);
  y += 6;
  doc.setFont('times', 'normal');
  const kpLines = doc.splitTextToSize(
    `${report.identitas.kataPengantar}\n\n${report.identitas.ringkasanNarasi}`,
    pageWidth - 30,
  );
  doc.text(kpLines, 15, y);
  y += kpLines.length * 5 + 16;

  // Blok TTD KPA
  const sigX = pageWidth - 85;
  doc.text(
    `${report.identitas.kotaPenetapan || satker.kota}, ${formatTanggalIndonesia(report.identitas.tanggalLaporan)}`,
    sigX,
    y,
  );
  doc.text('Kuasa Pengguna Anggaran / Kuasa Pengguna Barang,', sigX, y + 5);
  doc.setFont('times', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Ditandatangani secara elektronik (BSrE)', sigX, y + 18);
  doc.setFont('times', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(satker.kpaNama, sigX, y + 29);
  doc.setFont('times', 'normal');
  doc.text(`NIP. ${satker.kpaNip}`, sigX, y + 34);

  // HALAMAN 3: I. LRA & REVISI DIPA
  doc.addPage();
  y = drawSectionBanner(doc, 16, `I. LAPORAN REALISASI ANGGARAN — ${periodInfo.shortLabel.toUpperCase()}`);
  autoTable(doc, {
    startY: y,
    margin: { left: 15, right: 15 },
    headStyles: { fillColor: [255, 255, 0], textColor: [15, 23, 42], fontStyle: 'bold', lineColor: [51, 65, 85], lineWidth: 0.2 },
    bodyStyles: { fontSize: 8.5, lineColor: [51, 65, 85], lineWidth: 0.15 },
    columnStyles: {
      1: { halign: 'center', cellWidth: 14 },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right', cellWidth: 18 },
      5: { halign: 'right' },
    },
    head: [['URAIAN', 'CAT', `ANGGARAN ${report.fiscalYear}`, `REALISASI ${report.fiscalYear}`, '%', `REALISASI ${report.identitas.tahunSebelumnya}`]],
    body: [
      ['Penerimaan Negara Bukan Pajak (PNBP)', 'B.1', formatRupiah(report.lra.pnbpAnggaran, false), formatRupiah(report.lra.pnbpRealisasi, false), `${lraSum.persenPendapatan}%`, formatRupiah(report.lra.pnbpPrevRealisasi, false)],
      [{ content: 'JUMLAH PENDAPATAN', styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }, '', { content: formatRupiah(lraSum.totalPendapatanAnggaran, false), styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }, { content: formatRupiah(lraSum.totalPendapatanRealisasi, false), styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }, { content: `${lraSum.persenPendapatan}%`, styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }, { content: formatRupiah(lraSum.totalPendapatanPrev, false), styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }],
      ['Belanja Pegawai (51)', 'B.3', formatRupiah(report.lra.pegawaiAnggaran, false), formatRupiah(report.lra.pegawaiRealisasi, false), `${lraSum.persenPegawai}%`, formatRupiah(report.lra.pegawaiPrevRealisasi, false)],
      ['Belanja Barang (52)', 'B.4', formatRupiah(report.lra.barangAnggaran, false), formatRupiah(report.lra.barangRealisasi, false), `${lraSum.persenBarang}%`, formatRupiah(report.lra.barangPrevRealisasi, false)],
      ['Belanja Modal (53)', 'B.5', formatRupiah(report.lra.modalAnggaran, false), formatRupiah(report.lra.modalRealisasi, false), `${lraSum.persenModal}%`, formatRupiah(report.lra.modalPrevRealisasi, false)],
      ['Belanja Bantuan Sosial (57)', 'B.6', formatRupiah(report.lra.bansosAnggaran, false), formatRupiah(report.lra.bansosRealisasi, false), `${lraSum.persenBansos}%`, formatRupiah(report.lra.bansosPrevRealisasi, false)],
      [{ content: 'JUMLAH BELANJA', styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }, '', { content: formatRupiah(lraSum.totalBelanjaAnggaran, false), styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }, { content: formatRupiah(lraSum.totalBelanjaRealisasi, false), styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }, { content: `${lraSum.persenBelanja}%`, styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }, { content: formatRupiah(lraSum.totalBelanjaPrev, false), styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }],
    ],
  });

  const afterLraY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  if (report.lra.revisiDipa.length > 0) {
    y = drawSectionBanner(doc, afterLraY, 'RIWAYAT REVISI DIPA TAHUN ANGGARAN ' + report.fiscalYear);
    autoTable(doc, {
      startY: y,
      margin: { left: 15, right: 15 },
      headStyles: { fillColor: [155, 194, 230], textColor: [15, 23, 42], fontStyle: 'bold' },
      bodyStyles: { fontSize: 8.5 },
      columnStyles: { 4: { halign: 'right' } },
      head: [['Revisi', 'Tanggal', 'Nomor SP DIPA', 'Digital Stamp', 'Pagu Anggaran (Rp)']],
      body: report.lra.revisiDipa.map((d) => [d.revisiKe, d.tanggal, d.nomorSpDipa, d.digitalStamp, formatRupiah(d.paguAnggaran, false)]),
    });
  }

  // HALAMAN 4: II. NERACA
  doc.addPage();
  y = drawSectionBanner(doc, 16, `II. NERACA KOMPARATIF — ${periodInfo.shortLabel.toUpperCase()}`);
  const nc = report.neraca.current;
  const np = report.neraca.previous;
  autoTable(doc, {
    startY: y,
    margin: { left: 15, right: 15 },
    headStyles: { fillColor: [255, 255, 0], textColor: [15, 23, 42], fontStyle: 'bold' },
    bodyStyles: { fontSize: 8, lineColor: [51, 65, 85], lineWidth: 0.15 },
    columnStyles: {
      1: { halign: 'center', cellWidth: 15 },
      2: { halign: 'right' },
      3: { halign: 'right' },
    },
    head: [['URAIAN AKUN', 'CAT', periodInfo.shortLabel, periodInfo.comparativeDateText]],
    body: [
      ['Kas di Bendahara Pengeluaran', 'C.1', formatRupiah(nc.kasBendaharaPengeluaran, false), formatRupiah(np.kasBendaharaPengeluaran, false)],
      ['Kas Lainnya dan Setara Kas', 'C.3', formatRupiah(nc.kasLainnyaSetaraKas, false), formatRupiah(np.kasLainnyaSetaraKas, false)],
      ['Piutang Bukan Pajak (Neto)', 'C.4-7', formatRupiah(nc.piutangBukanPajak + nc.bagianLancarTpTgr + nc.bagianLancarTpa - nc.penyisihanPiutangLancar, false), formatRupiah(np.piutangBukanPajak + np.bagianLancarTpTgr + np.bagianLancarTpa - np.penyisihanPiutangLancar, false)],
      ['Belanja Dibayar di Muka', 'C.8', formatRupiah(nc.belanjaDibayarDimuka, false), formatRupiah(np.belanjaDibayarDimuka, false)],
      ['Persediaan', 'C.11', formatRupiah(nc.persediaan, false), formatRupiah(np.persediaan, false)],
      [{ content: 'Jumlah Aset Lancar', styles: { fillColor: [241, 245, 249], fontStyle: 'bold' } }, '', { content: formatRupiah(neracaSum.current.jumlahAsetLancar, false), styles: { fillColor: [241, 245, 249], fontStyle: 'bold' } }, { content: formatRupiah(neracaSum.previous.jumlahAsetLancar, false), styles: { fillColor: [241, 245, 249], fontStyle: 'bold' } }],
      ['Tanah', 'C.15', formatRupiah(nc.tanah, false), formatRupiah(np.tanah, false)],
      ['Peralatan dan Mesin', 'C.16', formatRupiah(nc.peralatanDanMesin, false), formatRupiah(np.peralatanDanMesin, false)],
      ['Gedung dan Bangunan', 'C.17', formatRupiah(nc.gedungDanBangunan, false), formatRupiah(np.gedungDanBangunan, false)],
      ['Jalan, Irigasi, dan Jaringan', 'C.18', formatRupiah(nc.jalanIrigasiJaringan, false), formatRupiah(np.jalanIrigasiJaringan, false)],
      ['Aset Tetap Lainnya & KDP', 'C.19-20', formatRupiah(nc.asetTetapLainnya + nc.kdp, false), formatRupiah(np.asetTetapLainnya + np.kdp, false)],
      ['Akumulasi Penyusutan Aset Tetap', 'C.21', formatRupiah(-nc.akumulasiPenyusutanAt, false), formatRupiah(-np.akumulasiPenyusutanAt, false)],
      [{ content: 'Jumlah Aset Tetap Neto', styles: { fillColor: [241, 245, 249], fontStyle: 'bold' } }, '', { content: formatRupiah(neracaSum.current.asetTetapNeto, false), styles: { fillColor: [241, 245, 249], fontStyle: 'bold' } }, { content: formatRupiah(neracaSum.previous.asetTetapNeto, false), styles: { fillColor: [241, 245, 249], fontStyle: 'bold' } }],
      ['Aset Lainnya Neto (ATB & Aset Dihentikan)', 'C.22-24', formatRupiah(neracaSum.current.asetLainnyaNeto, false), formatRupiah(neracaSum.previous.asetLainnyaNeto, false)],
      [{ content: 'JUMLAH ASET', styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }, '', { content: formatRupiah(neracaSum.current.jumlahAset, false), styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }, { content: formatRupiah(neracaSum.previous.jumlahAset, false), styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }],
      ['Jumlah Kewajiban Jangka Pendek', 'C.25-29', formatRupiah(neracaSum.current.jumlahKewajiban, false), formatRupiah(neracaSum.previous.jumlahKewajiban, false)],
      ['Ekuitas', 'C.30', formatRupiah(nc.ekuitas, false), formatRupiah(np.ekuitas, false)],
      [{ content: 'JUMLAH KEWAJIBAN DAN EKUITAS', styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }, '', { content: formatRupiah(neracaSum.current.jumlahKewajibanDanEkuitas, false), styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }, { content: formatRupiah(neracaSum.previous.jumlahKewajibanDanEkuitas, false), styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }],
    ],
  });

  // HALAMAN 5: III. LO & IV. LPE
  doc.addPage();
  y = drawSectionBanner(doc, 16, 'III. LAPORAN OPERASIONAL (LO) & IV. LAPORAN PERUBAHAN EKUITAS (LPE)');
  autoTable(doc, {
    startY: y,
    margin: { left: 15, right: 15 },
    headStyles: { fillColor: [255, 255, 0], textColor: [15, 23, 42], fontStyle: 'bold' },
    bodyStyles: { fontSize: 8.5 },
    columnStyles: { 1: { halign: 'center', cellWidth: 15 }, 2: { halign: 'right' }, 3: { halign: 'right' } },
    head: [['URAIAN LO & LPE', 'CAT', periodInfo.shortLabel, periodInfo.comparativeDateText]],
    body: [
      ['Pendapatan Operasional (PNBP - LO)', 'D.1', formatRupiah(report.lo.current.pendapatanPnbpLo, false), formatRupiah(report.lo.previous.pendapatanPnbpLo, false)],
      ['Jumlah Beban Operasional', 'D.2-10', formatRupiah(loSum.current.jumlahBebanOperasional, false), formatRupiah(loSum.previous.jumlahBebanOperasional, false)],
      [{ content: 'SURPLUS / (DEFISIT) LO', styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }, '', { content: formatRupiah(loSum.current.surplusDefisitLo, false), styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }, { content: formatRupiah(loSum.previous.surplusDefisitLo, false), styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }],
      ['Ekuitas Awal', 'E.1', formatRupiah(report.lpe.ekuitasAwal, false), formatRupiah(report.lpe.prevEkuitasAwal, false)],
      ['Koreksi Ekuitas & Transaksi Antar Entitas', 'E.3-4', formatRupiah(lpeSum.totalKoreksiEkuitas + lpeSum.totalAntarEntitas, false), formatRupiah(report.lpe.prevKoreksiTotal + report.lpe.prevAntarEntitasTotal, false)],
      [{ content: 'EKUITAS AKHIR', styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }, 'E.5', { content: formatRupiah(lpeSum.ekuitasAkhir, false), styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }, { content: formatRupiah(lpeSum.prevEkuitasAkhir, false), styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } }],
    ],
  });

  const afterLoY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  if (report.catatanLain.penggunaanBbm.length > 0) {
    y = drawSectionBanner(doc, afterLoY, 'F. PENGUNGKAPAN PENGGUNAAN BBM KAPAL PENGAWAS & SPEEDBOAT');
    autoTable(doc, {
      startY: y,
      margin: { left: 15, right: 15 },
      headStyles: { fillColor: [155, 194, 230], textColor: [15, 23, 42], fontStyle: 'bold' },
      bodyStyles: { fontSize: 8.5 },
      columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' } },
      head: [['Armada', 'Jenis BBM', 'Volume (L)', 'Nilai (Rp)', 'Keterangan']],
      body: report.catatanLain.penggunaanBbm.map((b) => [
        b.namaArmada,
        b.jenisBbm,
        formatRupiah(b.volumeLiter, false),
        formatRupiah(b.nilaiRupiah, false),
        b.keterangan,
      ]),
    });
  }

  // HALAMAN 6: LAPORAN BARANG MILIK NEGARA (LBMN)
  doc.addPage();
  y = drawSectionBanner(doc, 16, `LAPORAN BARANG MILIK NEGARA (LBMN) — RINGKASAN & MUTASI PERSEDIAAN`);
  autoTable(doc, {
    startY: y,
    margin: { left: 15, right: 15 },
    headStyles: { fillColor: [155, 194, 230], textColor: [15, 23, 42], fontStyle: 'bold' },
    bodyStyles: { fontSize: 8 },
    columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
    head: [['Kode', 'Uraian Akun BMN', 'Saldo Awal', 'Mutasi Tambah', 'Mutasi Kurang', 'Saldo Akhir']],
    body: report.bmnRingkasan.map((rowItem) => [
      rowItem.kodeAkun,
      rowItem.uraianAkun,
      formatRupiah(rowItem.saldoAwal, false),
      formatRupiah(rowItem.mutasiTambah, false),
      formatRupiah(rowItem.mutasiKurang, false),
      formatRupiah(calculateBmnRingkasanSaldoAkhir(rowItem), false),
    ]),
  });

  const afterBmnRingY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  if (report.bmnPersediaan.length > 0) {
    y = drawSectionBanner(doc, afterBmnRingY, 'RINCIAN MUTASI PERSEDIAAN (SAKTI M01-K99)');
    autoTable(doc, {
      startY: y,
      margin: { left: 15, right: 15 },
      headStyles: { fillColor: [255, 255, 0], textColor: [15, 23, 42], fontStyle: 'bold' },
      bodyStyles: { fontSize: 8 },
      columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
      head: [['Kode', 'Uraian Barang', 'Saldo Awal', 'Pembelian/Masuk', 'Pemakaian/Keluar', 'Saldo Akhir']],
      body: report.bmnPersediaan.map((pRow) => [
        pRow.kodeBarang,
        pRow.uraian,
        formatRupiah(pRow.saldoAwal, false),
        formatRupiah(pRow.pembelianM02 + pRow.transferMasukM03 + pRow.hibahMasukM04, false),
        formatRupiah(pRow.pemakaianK01 + pRow.transferKeluarK02 + pRow.penghapusanK04 - pRow.penyesuaianOpname, false),
        formatRupiah(calculatePersediaanRowAkhir(pRow), false),
      ]),
    });
  }

  // HALAMAN 7: ASET TETAP & REKONSILIASI BMN VS LK (TABEL 65) + PSP
  doc.addPage();
  y = drawSectionBanner(doc, 16, 'ASET TETAP PER BIDANG (2.01-7.01) & REKONSILIASI BMN VS LK (TABEL 65)');
  if (report.bmnAsetTetap.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { left: 15, right: 15 },
      headStyles: { fillColor: [155, 194, 230], textColor: [15, 23, 42], fontStyle: 'bold' },
      bodyStyles: { fontSize: 7.8 },
      columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
      head: [['Bidang', 'Uraian Kelompok Barang', 'Unit', 'Nilai Bruto Akhir', 'Akum. Penyusutan']],
      body: report.bmnAsetTetap.map((at) => [
        at.kodeBidang,
        at.uraianBidang,
        String(at.kuantitasAkhir),
        formatRupiah(calculateAsetTetapRowAkhir(at), false),
        formatRupiah(at.akumulasiPenyusutan, false),
      ]),
    });
  }

  const afterAtY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 7;
  y = drawSectionBanner(doc, afterAtY, 'TABEL 65. PERBANDINGAN NILAI BMN DALAM LAPORAN BARANG VS LAPORAN KEUANGAN');
  autoTable(doc, {
    startY: y,
    margin: { left: 15, right: 15 },
    headStyles: { fillColor: [255, 255, 0], textColor: [15, 23, 42], fontStyle: 'bold' },
    bodyStyles: { fontSize: 7.8 },
    columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
    head: [['Kode', 'Uraian Akun', 'Laporan Barang', 'Laporan Keuangan', 'Selisih', 'Keterangan']],
    body: [
      ...report.bmnRekonsiliasi.map((rk) => [
        rk.kodeAkun,
        rk.uraian,
        formatRupiah(rk.nilaiLaporanBarang, false),
        formatRupiah(rk.nilaiLaporanKeuangan, false),
        formatRupiah(rk.nilaiLaporanBarang - rk.nilaiLaporanKeuangan, false),
        rk.penjelasanSelisih,
      ]),
      [
        { content: 'TOTAL', styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } },
        { content: 'Total Perbandingan BMN vs LK', styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } },
        { content: formatRupiah(bmnSum.totalNilaiBarangRekon, false), styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } },
        { content: formatRupiah(bmnSum.totalNilaiKeuanganRekon, false), styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } },
        { content: formatRupiah(bmnSum.totalSelisihRekon, false), styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } },
        { content: bmnSum.rekonMismatchCount === 0 ? 'SESUAI' : 'PERLU CEK', styles: { fillColor: [255, 192, 0], fontStyle: 'bold' } },
      ],
    ],
  });

  // Footer pagination
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    if (i > 1) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `${satker.namaSatker} (${satker.kodeSatker}) — ${periodInfo.shortLabel}`,
        15,
        pageHeight - 8,
      );
      doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - 15, pageHeight - 8, {
        align: 'right',
      });
    }
  }

  const slug = periodInfo.shortLabel.replace(/[^a-zA-Z0-9]+/g, '_');
  const filename = `Laporan_Resmi_CaLK_BMN_${satker.kodeSatker}_${slug}.pdf`;
  doc.save(filename);
  return filename;
}
