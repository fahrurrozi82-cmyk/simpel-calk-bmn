import { CheckCircle2, RefreshCw } from 'lucide-react';
import React from 'react';
import {
  calculateAsetTetapRowAkhir,
  calculateBmnRingkasanSaldoAkhir,
  calculateBmnSummary,
  calculatePersediaanRowAkhir,
  formatPeriodLabel,
  formatRupiah,
} from '../lib/calculations.ts';
import type { ModuleKey, ReportWorkspaceData } from '../lib/types.ts';
import {
  NumberInputCompact,
  RupiahInput,
  SectionPanel,
  TextAreaField,
} from './FormControls.tsx';

export type BmnTab =
  | 'bmn_ringkasan'
  | 'bmn_persediaan'
  | 'bmn_aset_tetap'
  | 'bmn_lainnya'
  | 'bmn_rekonsiliasi'
  | 'bmn_psp';

interface BmnEditorProps {
  report: ReportWorkspaceData;
  activeTab: BmnTab;
  onSelectTab: (tab: BmnTab) => void;
  onChange: (updater: (prev: ReportWorkspaceData) => ReportWorkspaceData) => void;
}

const BMN_TABS: Array<{ key: BmnTab; label: string }> = [
  { key: 'bmn_ringkasan', label: 'Ringkasan BMN (Tabel 1/63)' },
  { key: 'bmn_persediaan', label: 'Mutasi Persediaan (SAKTI)' },
  { key: 'bmn_aset_tetap', label: 'Aset Tetap (2.01–7.01)' },
  { key: 'bmn_lainnya', label: 'Aset Lainnya & Penyusutan' },
  { key: 'bmn_rekonsiliasi', label: 'Rekonsiliasi BMN vs LK (T.65)' },
  { key: 'bmn_psp', label: 'PSP, Pengelolaan & BPK' },
];

export function isBmnModule(key: ModuleKey): key is BmnTab {
  return key.startsWith('bmn_');
}

export function BmnEditor({
  report,
  activeTab,
  onSelectTab,
  onChange,
}: BmnEditorProps) {
  const isLocked = report.status === 'final';
  const periodInfo = formatPeriodLabel(report.periodType, report.periodValue, report.fiscalYear);

  const bmnSum = calculateBmnSummary({
    ringkasan: report.bmnRingkasan,
    persediaan: report.bmnPersediaan,
    asetTetap: report.bmnAsetTetap,
    lainnya: report.bmnLainnya,
    rekonsiliasi: report.bmnRekonsiliasi,
    psp: report.bmnPsp,
  });

  const syncRekonFromNeraca = () => {
    const nc = report.neraca.current;
    const mapNeracaByAkun: Record<string, number> = {
      '1171': nc.persediaan,
      '1311': nc.tanah,
      '1321': nc.peralatanDanMesin,
      '1331': nc.gedungDanBangunan,
      '1341': nc.jalanIrigasiJaringan,
      '1351': nc.asetTetapLainnya,
      '1361': nc.kdp,
      '137': nc.akumulasiPenyusutanAt,
      '1621': nc.asetTidakBerwujud,
      '166112': nc.asetLainLain,
    };

    onChange((prev) => ({
      ...prev,
      bmnRekonsiliasi: prev.bmnRekonsiliasi.map((row) => {
        const lkVal = mapNeracaByAkun[row.kodeAkun];
        if (typeof lkVal !== 'number') return row;
        const diff = row.nilaiLaporanBarang - lkVal;
        return {
          ...row,
          nilaiLaporanKeuangan: lkVal,
          penjelasanSelisih: diff === 0 ? 'Sesuai (Nihil Selisih)' : row.penjelasanSelisih,
        };
      }),
    }));
  };

  return (
    <div className="space-y-5">
      <div className="border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
          <div>
            <h1 className="text-base font-bold text-slate-900">
              Penyusunan Laporan Barang Milik Negara (LBMN / CaLBMN)
            </h1>
            <p className="text-xs text-slate-600">
              PMK 181/PMK.06/2016 &amp; PMK 222/PMK.05/2016 — {periodInfo.endingDateText}
            </p>
          </div>
          {isLocked && (
            <span className="border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900">
              Laporan Terkunci (Final)
            </span>
          )}
        </div>
        <div className="flex overflow-x-auto border-b border-slate-200 bg-slate-50">
          {BMN_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => onSelectTab(t.key)}
              className={`h-11 shrink-0 border-r border-slate-200 px-4 text-xs font-semibold whitespace-nowrap transition-colors ${
                activeTab === t.key
                  ? 'bg-blue-900 text-white'
                  : 'text-slate-700 hover:bg-white hover:text-blue-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: RINGKASAN BMN */}
      {activeTab === 'bmn_ringkasan' && (
        <SectionPanel
          title="Tabel 1 / Tabel 63 — Ringkasan Perubahan Nilai BMN"
          subtitle="Saldo Akhir dan Naik/(Turun) dihitung otomatis dari Saldo Awal + Mutasi Tambah - Mutasi Kurang."
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-100 font-bold text-slate-800">
                  <th className="px-3 py-2.5">Kode</th>
                  <th className="px-3 py-2.5">Uraian Akun BMN</th>
                  <th className="px-3 py-2.5">Kelompok</th>
                  <th className="px-3 py-2.5 text-right">Saldo Awal</th>
                  <th className="px-3 py-2.5 text-right">Mutasi Tambah</th>
                  <th className="px-3 py-2.5 text-right">Mutasi Kurang</th>
                  <th className="px-3 py-2.5 text-right">Saldo Akhir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {report.bmnRingkasan.map((row, idx) => {
                  const saldoAkhir = calculateBmnRingkasanSaldoAkhir(row);
                  return (
                    <tr key={row.id}>
                      <td className="px-3 py-2 font-mono font-semibold text-slate-700">
                        {row.kodeAkun}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-900">{row.uraianAkun}</td>
                      <td className="px-3 py-2 text-slate-600 uppercase">{row.kategori}</td>
                      <td className="px-2 py-1.5">
                        <NumberInputCompact
                          disabled={isLocked}
                          value={row.saldoAwal}
                          onChange={(v) =>
                            onChange((p) => {
                              const next = [...p.bmnRingkasan];
                              next[idx] = { ...row, saldoAwal: v };
                              return { ...p, bmnRingkasan: next };
                            })
                          }
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <NumberInputCompact
                          disabled={isLocked}
                          value={row.mutasiTambah}
                          onChange={(v) =>
                            onChange((p) => {
                              const next = [...p.bmnRingkasan];
                              next[idx] = { ...row, mutasiTambah: v };
                              return { ...p, bmnRingkasan: next };
                            })
                          }
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <NumberInputCompact
                          disabled={isLocked}
                          value={row.mutasiKurang}
                          onChange={(v) =>
                            onChange((p) => {
                              const next = [...p.bmnRingkasan];
                              next[idx] = { ...row, mutasiKurang: v };
                              return { ...p, bmnRingkasan: next };
                            })
                          }
                        />
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 tabular-nums">
                        {formatRupiah(saldoAkhir)}
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-amber-50 font-bold text-slate-900">
                  <td colSpan={3} className="px-3 py-2.5">
                    TOTAL BMN INTRAKOMPTABEL (AKUN 1311–166112)
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatRupiah(bmnSum.totalIntrakomptabelAwal)}
                  </td>
                  <td colSpan={2} />
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatRupiah(bmnSum.totalIntrakomptabelAkhir)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </SectionPanel>
      )}

      {/* TAB 2: MUTASI PERSEDIAAN */}
      {activeTab === 'bmn_persediaan' && (
        <SectionPanel
          title="Rincian Mutasi Persediaan SAKTI (M01–M04, K01–K04 & Opname Fisik)"
          subtitle={`Total Saldo Akhir Persediaan: ${formatRupiah(bmnSum.totalMutasiPersediaanAkhir)} (Neraca C.11: ${formatRupiah(report.neraca.current.persediaan)})`}
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-100 font-bold text-slate-800">
                  <th className="px-3 py-2.5">Kode</th>
                  <th className="px-3 py-2.5">Uraian Persediaan</th>
                  <th className="px-3 py-2.5 text-right">Saldo Awal</th>
                  <th className="px-3 py-2.5 text-right">Pembelian (M02)</th>
                  <th className="px-3 py-2.5 text-right">Transfer Masuk (M03)</th>
                  <th className="px-3 py-2.5 text-right">Pemakaian (K01)</th>
                  <th className="px-3 py-2.5 text-right">Opname (+/-)</th>
                  <th className="px-3 py-2.5 text-right">Saldo Akhir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {report.bmnPersediaan.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="px-3 py-2 font-mono font-semibold">{row.kodeBarang}</td>
                    <td className="px-3 py-2 font-medium text-slate-900">{row.uraian}</td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={row.saldoAwal}
                        onChange={(v) =>
                          onChange((p) => {
                            const next = [...p.bmnPersediaan];
                            next[idx] = { ...row, saldoAwal: v };
                            return { ...p, bmnPersediaan: next };
                          })
                        }
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={row.pembelianM02}
                        onChange={(v) =>
                          onChange((p) => {
                            const next = [...p.bmnPersediaan];
                            next[idx] = { ...row, pembelianM02: v };
                            return { ...p, bmnPersediaan: next };
                          })
                        }
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={row.transferMasukM03}
                        onChange={(v) =>
                          onChange((p) => {
                            const next = [...p.bmnPersediaan];
                            next[idx] = { ...row, transferMasukM03: v };
                            return { ...p, bmnPersediaan: next };
                          })
                        }
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={row.pemakaianK01}
                        onChange={(v) =>
                          onChange((p) => {
                            const next = [...p.bmnPersediaan];
                            next[idx] = { ...row, pemakaianK01: v };
                            return { ...p, bmnPersediaan: next };
                          })
                        }
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={row.penyesuaianOpname}
                        onChange={(v) =>
                          onChange((p) => {
                            const next = [...p.bmnPersediaan];
                            next[idx] = { ...row, penyesuaianOpname: v };
                            return { ...p, bmnPersediaan: next };
                          })
                        }
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 tabular-nums">
                      {formatRupiah(calculatePersediaanRowAkhir(row))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionPanel>
      )}

      {/* TAB 3: ASET TETAP PER BIDANG */}
      {activeTab === 'bmn_aset_tetap' && (
        <SectionPanel
          title="Rincian Aset Tetap per Bidang Barang (2.01 Tanah – 7.01 KDP)"
          subtitle={`Total Bruto: ${formatRupiah(bmnSum.totalAsetTetapBrutoAkhir)} | Akumulasi Penyusutan: ${formatRupiah(bmnSum.totalAkumulasiPenyusutanAt)} | Nilai Buku: ${formatRupiah(bmnSum.totalAsetTetapNeto)}`}
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-100 font-bold text-slate-800">
                  <th className="px-3 py-2.5">Bidang</th>
                  <th className="px-3 py-2.5">Uraian Kelompok Barang</th>
                  <th className="px-3 py-2.5 text-right">Unit</th>
                  <th className="px-3 py-2.5 text-right">Nilai Awal</th>
                  <th className="px-3 py-2.5 text-right">Mutasi Tambah</th>
                  <th className="px-3 py-2.5 text-right">Mutasi Kurang</th>
                  <th className="px-3 py-2.5 text-right">Nilai Bruto Akhir</th>
                  <th className="px-3 py-2.5 text-right">Akum. Penyusutan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {report.bmnAsetTetap.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="px-3 py-2 font-mono font-semibold text-slate-700">
                      {row.kodeBidang}
                    </td>
                    <td className="px-3 py-2 font-medium text-slate-900">{row.uraianBidang}</td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={row.kuantitasAkhir}
                        onChange={(v) =>
                          onChange((p) => {
                            const next = [...p.bmnAsetTetap];
                            next[idx] = { ...row, kuantitasAkhir: v };
                            return { ...p, bmnAsetTetap: next };
                          })
                        }
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={row.nilaiAwal}
                        onChange={(v) =>
                          onChange((p) => {
                            const next = [...p.bmnAsetTetap];
                            next[idx] = { ...row, nilaiAwal: v };
                            return { ...p, bmnAsetTetap: next };
                          })
                        }
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={row.mutasiTambah}
                        onChange={(v) =>
                          onChange((p) => {
                            const next = [...p.bmnAsetTetap];
                            next[idx] = { ...row, mutasiTambah: v };
                            return { ...p, bmnAsetTetap: next };
                          })
                        }
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={row.mutasiKurang}
                        onChange={(v) =>
                          onChange((p) => {
                            const next = [...p.bmnAsetTetap];
                            next[idx] = { ...row, mutasiKurang: v };
                            return { ...p, bmnAsetTetap: next };
                          })
                        }
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 tabular-nums">
                      {formatRupiah(calculateAsetTetapRowAkhir(row))}
                    </td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={row.akumulasiPenyusutan}
                        onChange={(v) =>
                          onChange((p) => {
                            const next = [...p.bmnAsetTetap];
                            next[idx] = { ...row, akumulasiPenyusutan: v };
                            return { ...p, bmnAsetTetap: next };
                          })
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionPanel>
      )}

      {/* TAB 4: ASET LAINNYA & PENYUSUTAN */}
      {activeTab === 'bmn_lainnya' && (
        <SectionPanel
          title="Aset Lainnya, BMN Dihentikan dari Operasional & Akumulasi Penyusutan (Tabel 64)"
          subtitle={`Grand Total Akumulasi Penyusutan & Amortisasi: ${formatRupiah(bmnSum.totalAkumulasiPenyusutanGrand)}`}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <RupiahInput
              label="Aset Tak Berwujud (ATB Bruto)"
              disabled={isLocked}
              value={report.bmnLainnya.asetTakBerwujudBruto}
              onChange={(v) =>
                onChange((p) => ({
                  ...p,
                  bmnLainnya: { ...p.bmnLainnya, asetTakBerwujudBruto: v },
                }))
              }
            />
            <RupiahInput
              label="Akumulasi Amortisasi ATB"
              disabled={isLocked}
              value={report.bmnLainnya.akumulasiAmortisasiAtb}
              onChange={(v) =>
                onChange((p) => ({
                  ...p,
                  bmnLainnya: { ...p.bmnLainnya, akumulasiAmortisasiAtb: v },
                }))
              }
            />
            <RupiahInput
              label="Kemitraan dengan Pihak Ketiga"
              disabled={isLocked}
              value={report.bmnLainnya.kemitraanPihakKetiga}
              onChange={(v) =>
                onChange((p) => ({
                  ...p,
                  bmnLainnya: { ...p.bmnLainnya, kemitraanPihakKetiga: v },
                }))
              }
            />
            <RupiahInput
              label="BMN Dihentikan dari Operasional (Bruto)"
              disabled={isLocked}
              value={report.bmnLainnya.asetDihentikanOperasionalBruto}
              onChange={(v) =>
                onChange((p) => ({
                  ...p,
                  bmnLainnya: { ...p.bmnLainnya, asetDihentikanOperasionalBruto: v },
                }))
              }
            />
            <RupiahInput
              label="Akumulasi Penyusutan BMN Dihentikan"
              disabled={isLocked}
              value={report.bmnLainnya.akumulasiPenyusutanDihentikan}
              onChange={(v) =>
                onChange((p) => ({
                  ...p,
                  bmnLainnya: { ...p.bmnLainnya, akumulasiPenyusutanDihentikan: v },
                }))
              }
            />
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-slate-700">
                Jumlah Unit BMN Dihentikan (NUP)
              </span>
              <input
                type="number"
                disabled={isLocked}
                value={report.bmnLainnya.unitDihentikan}
                onChange={(e) =>
                  onChange((p) => ({
                    ...p,
                    bmnLainnya: {
                      ...p.bmnLainnya,
                      unitDihentikan: Math.max(0, Number(e.target.value) || 0),
                    },
                  }))
                }
                className="h-10 w-full border border-slate-300 bg-white px-3 text-right font-mono text-sm tabular-nums"
              />
            </label>
          </div>
          <div className="mt-4">
            <TextAreaField
              label="Catatan Aset Lainnya & Usulan Penghapusan KPKNL"
              rows={3}
              disabled={isLocked}
              value={report.bmnLainnya.catatanAsetLainnya}
              onChange={(v) =>
                onChange((p) => ({
                  ...p,
                  bmnLainnya: { ...p.bmnLainnya, catatanAsetLainnya: v },
                }))
              }
            />
          </div>
        </SectionPanel>
      )}

      {/* TAB 5: REKONSILIASI BMN VS LK (TABEL 65) */}
      {activeTab === 'bmn_rekonsiliasi' && (
        <SectionPanel
          title="Tabel 65 — Perbandingan Nilai BMN dalam Laporan Barang vs Laporan Keuangan"
          subtitle="Setiap baris harus memiliki selisih Rp 0 sebelum laporan disahkan."
          action={
            !isLocked && (
              <button
                type="button"
                onClick={syncRekonFromNeraca}
                className="inline-flex h-9 items-center gap-1.5 border border-slate-300 bg-white px-3 text-xs font-semibold text-blue-900 hover:bg-blue-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Tarik Nilai Neraca ke Kolom LK
              </button>
            )
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-100 font-bold text-slate-800">
                  <th className="px-3 py-2.5">Kode</th>
                  <th className="px-3 py-2.5">Uraian Akun</th>
                  <th className="px-3 py-2.5 text-right">Laporan Barang (SIMAN/SAKTI)</th>
                  <th className="px-3 py-2.5 text-right">Laporan Keuangan (Neraca)</th>
                  <th className="px-3 py-2.5 text-right">Selisih</th>
                  <th className="px-3 py-2.5">Penjelasan Selisih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {report.bmnRekonsiliasi.map((row, idx) => {
                  const selisih = row.nilaiLaporanBarang - row.nilaiLaporanKeuangan;
                  return (
                    <tr key={row.id} className={selisih !== 0 ? 'bg-red-50/50' : undefined}>
                      <td className="px-3 py-2 font-mono font-semibold">{row.kodeAkun}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">{row.uraian}</td>
                      <td className="px-2 py-1.5">
                        <NumberInputCompact
                          disabled={isLocked}
                          value={row.nilaiLaporanBarang}
                          onChange={(v) =>
                            onChange((p) => {
                              const next = [...p.bmnRekonsiliasi];
                              next[idx] = { ...row, nilaiLaporanBarang: v };
                              return { ...p, bmnRekonsiliasi: next };
                            })
                          }
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <NumberInputCompact
                          disabled={isLocked}
                          value={row.nilaiLaporanKeuangan}
                          onChange={(v) =>
                            onChange((p) => {
                              const next = [...p.bmnRekonsiliasi];
                              next[idx] = { ...row, nilaiLaporanKeuangan: v };
                              return { ...p, bmnRekonsiliasi: next };
                            })
                          }
                        />
                      </td>
                      <td
                        className={`px-3 py-2 text-right font-mono font-bold tabular-nums ${
                          selisih === 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {selisih === 0 ? (
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Rp 0
                          </span>
                        ) : (
                          formatRupiah(selisih)
                        )}
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="text"
                          disabled={isLocked}
                          value={row.penjelasanSelisih}
                          onChange={(e) =>
                            onChange((p) => {
                              const next = [...p.bmnRekonsiliasi];
                              next[idx] = { ...row, penjelasanSelisih: e.target.value };
                              return { ...p, bmnRekonsiliasi: next };
                            })
                          }
                          className="h-9 w-full min-w-[200px] border border-slate-300 px-2 text-xs"
                        />
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-amber-50 font-bold text-slate-900">
                  <td colSpan={2} className="px-3 py-2.5">
                    TOTAL REKONSILIASI BMN VS LAPORAN KEUANGAN
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatRupiah(bmnSum.totalNilaiBarangRekon)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatRupiah(bmnSum.totalNilaiKeuanganRekon)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-mono tabular-nums ${
                      bmnSum.totalSelisihRekon === 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {formatRupiah(bmnSum.totalSelisihRekon)}
                  </td>
                  <td className="px-3 py-2.5">
                    {bmnSum.rekonMismatchCount === 0
                      ? 'Seluruh akun sesuai'
                      : `${bmnSum.rekonMismatchCount} pos perlu penyesuaian`}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </SectionPanel>
      )}

      {/* TAB 6: PSP, PENGELOLAAN & TEMUAN BPK */}
      {activeTab === 'bmn_psp' && (
        <div className="space-y-5">
          <SectionPanel
            title="Tabel 67 & 68 — Penetapan Status Penggunaan (PSP) & Pengelolaan BMN"
            subtitle={`Keterisian PSP: ${bmnSum.pspPersenUnit}% unit (${bmnSum.pspPersenNilai}% nilai)`}
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">
                  Unit Sudah PSP (NUP)
                </span>
                <input
                  type="number"
                  disabled={isLocked}
                  value={report.bmnPsp.pspSudahUnit}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      bmnPsp: { ...p.bmnPsp, pspSudahUnit: Math.max(0, Number(e.target.value) || 0) },
                    }))
                  }
                  className="h-10 w-full border border-slate-300 bg-white px-3 text-right font-mono text-sm tabular-nums"
                />
              </label>
              <RupiahInput
                label="Nilai BMN Sudah PSP"
                disabled={isLocked}
                value={report.bmnPsp.pspSudahNilai}
                onChange={(v) =>
                  onChange((p) => ({ ...p, bmnPsp: { ...p.bmnPsp, pspSudahNilai: v } }))
                }
              />
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">
                  Unit Belum PSP (NUP)
                </span>
                <input
                  type="number"
                  disabled={isLocked}
                  value={report.bmnPsp.pspBelumUnit}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      bmnPsp: { ...p.bmnPsp, pspBelumUnit: Math.max(0, Number(e.target.value) || 0) },
                    }))
                  }
                  className="h-10 w-full border border-slate-300 bg-white px-3 text-right font-mono text-sm tabular-nums"
                />
              </label>
              <RupiahInput
                label="Nilai BMN Belum PSP"
                disabled={isLocked}
                value={report.bmnPsp.pspBelumNilai}
                onChange={(v) =>
                  onChange((p) => ({ ...p, bmnPsp: { ...p.bmnPsp, pspBelumNilai: v } }))
                }
              />
              <RupiahInput
                label="Nilai Pemanfaatan BMN"
                disabled={isLocked}
                value={report.bmnPsp.pemanfaatanNilai}
                onChange={(v) =>
                  onChange((p) => ({ ...p, bmnPsp: { ...p.bmnPsp, pemanfaatanNilai: v } }))
                }
              />
              <RupiahInput
                label="Nilai BMN Rusak Berat (Tabel 69)"
                disabled={isLocked}
                value={report.bmnPsp.rusakBeratNilai}
                onChange={(v) =>
                  onChange((p) => ({ ...p, bmnPsp: { ...p.bmnPsp, rusakBeratNilai: v } }))
                }
              />
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">
                  Unit Rusak Berat (NUP)
                </span>
                <input
                  type="number"
                  disabled={isLocked}
                  value={report.bmnPsp.rusakBeratUnit}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      bmnPsp: { ...p.bmnPsp, rusakBeratUnit: Math.max(0, Number(e.target.value) || 0) },
                    }))
                  }
                  className="h-10 w-full border border-slate-300 bg-white px-3 text-right font-mono text-sm tabular-nums"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">
                  NUP Temuan BPK (IMB/PBG)
                </span>
                <input
                  type="number"
                  disabled={isLocked}
                  value={report.bmnPsp.temuanBpkImbNup}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      bmnPsp: { ...p.bmnPsp, temuanBpkImbNup: Math.max(0, Number(e.target.value) || 0) },
                    }))
                  }
                  className="h-10 w-full border border-slate-300 bg-white px-3 text-right font-mono text-sm tabular-nums"
                />
              </label>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4">
              <TextAreaField
                label="Penjelasan Penetapan Status Penggunaan (PSP)"
                rows={2}
                disabled={isLocked}
                value={report.bmnPsp.catatanPsp}
                onChange={(v) =>
                  onChange((p) => ({ ...p, bmnPsp: { ...p.bmnPsp, catatanPsp: v } }))
                }
              />
              <TextAreaField
                label="Tindak Lanjut Temuan BPK (Sertifikat / IMB / PBG)"
                rows={2}
                disabled={isLocked}
                value={report.bmnPsp.tindakLanjutBpk}
                onChange={(v) =>
                  onChange((p) => ({ ...p, bmnPsp: { ...p.bmnPsp, tindakLanjutBpk: v } }))
                }
              />
              <TextAreaField
                label="Permasalahan Pengelolaan BMN"
                rows={2}
                disabled={isLocked}
                value={report.bmnPsp.permasalahanBmn}
                onChange={(v) =>
                  onChange((p) => ({ ...p, bmnPsp: { ...p.bmnPsp, permasalahanBmn: v } }))
                }
              />
              <TextAreaField
                label="Langkah Strategis Penyelesaian BMN"
                rows={2}
                disabled={isLocked}
                value={report.bmnPsp.langkahStrategis}
                onChange={(v) =>
                  onChange((p) => ({ ...p, bmnPsp: { ...p.bmnPsp, langkahStrategis: v } }))
                }
              />
            </div>
          </SectionPanel>
        </div>
      )}
    </div>
  );
}
