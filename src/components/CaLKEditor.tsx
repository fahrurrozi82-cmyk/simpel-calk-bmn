import { AlertCircle, CheckCircle2, Plus, Scale, Trash2 } from 'lucide-react';
import React from 'react';
import {
  calculateLoSummary,
  calculateLpeSummary,
  calculateLraSummary,
  calculateNeracaSummary,
  formatPeriodLabel,
  formatRupiah,
} from '../lib/calculations.ts';
import type {
  ModuleKey,
  NeracaValues,
  ReportWorkspaceData,
} from '../lib/types.ts';
import {
  NumberInputCompact,
  RupiahInput,
  SectionPanel,
  TextAreaField,
  TextField,
} from './FormControls.tsx';

export type CaLKTab =
  | 'calk_identitas'
  | 'calk_lra'
  | 'calk_neraca'
  | 'calk_lo'
  | 'calk_lpe'
  | 'calk_catatan';

interface CaLKEditorProps {
  report: ReportWorkspaceData;
  satkerKode: string;
  activeTab: CaLKTab;
  onSelectTab: (tab: CaLKTab) => void;
  onChange: (updater: (prev: ReportWorkspaceData) => ReportWorkspaceData) => void;
}

const CALK_TABS: Array<{ key: CaLKTab; label: string }> = [
  { key: 'calk_identitas', label: 'Identitas, SPTJM & Kebijakan' },
  { key: 'calk_lra', label: 'I. LRA & Revisi DIPA' },
  { key: 'calk_neraca', label: 'II. Neraca Komparatif' },
  { key: 'calk_lo', label: 'III. Laporan Operasional' },
  { key: 'calk_lpe', label: 'IV. Perubahan Ekuitas' },
  { key: 'calk_catatan', label: 'V. Pengungkapan & BBM' },
];

export function isCaLKModule(key: ModuleKey): key is CaLKTab {
  return key.startsWith('calk_');
}

export function CaLKEditor({
  report,
  satkerKode,
  activeTab,
  onSelectTab,
  onChange,
}: CaLKEditorProps) {
  const isLocked = report.status === 'final';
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

  const updateCurrentNeraca = (field: keyof NeracaValues, val: number) => {
    onChange((prev) => ({
      ...prev,
      neraca: {
        ...prev.neraca,
        current: { ...prev.neraca.current, [field]: val },
      },
    }));
  };

  return (
    <div className="space-y-5">
      {/* Sub-Navigasi 6 Bab CaLK */}
      <div className="border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
          <div>
            <h1 className="text-base font-bold text-slate-900">
              Penyusunan Catatan atas Laporan Keuangan (CaLK)
            </h1>
            <p className="text-xs text-slate-600">{periodInfo.endingDateText}</p>
          </div>
          {isLocked && (
            <span className="border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900">
              Laporan Terkunci (Final) — Buka kunci di Dashboard untuk mengedit
            </span>
          )}
        </div>
        <div className="flex overflow-x-auto border-b border-slate-200 bg-slate-50">
          {CALK_TABS.map((t) => (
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

      {/* TAB 1: IDENTITAS & SPTJM */}
      {activeTab === 'calk_identitas' && (
        <div className="space-y-5">
          <SectionPanel
            title="Halaman Sampul, Nomor SPTJM & Tanggal Pengesahan"
            subtitle="Digunakan otomatis pada Halaman Sampul, Kop Surat, dan Blok Tanda Tangan BSrE."
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <TextField
                label="Nomor Surat Pernyataan Tanggung Jawab (SPTJM)"
                disabled={isLocked}
                value={report.identitas.nomorSptjm}
                onChange={(val) =>
                  onChange((prev) => ({
                    ...prev,
                    identitas: { ...prev.identitas, nomorSptjm: val },
                  }))
                }
                placeholder={`B-001/SATKER-${satkerKode || '000000'}/KU.110/VII/${report.fiscalYear}`}
              />
              <TextField
                label="Tanggal Penetapan Laporan (YYYY-MM-DD)"
                disabled={isLocked}
                value={report.identitas.tanggalLaporan}
                onChange={(val) =>
                  onChange((prev) => ({
                    ...prev,
                    identitas: { ...prev.identitas, tanggalLaporan: val },
                  }))
                }
              />
              <TextField
                label="Kota Penetapan"
                disabled={isLocked}
                value={report.identitas.kotaPenetapan}
                onChange={(val) =>
                  onChange((prev) => ({
                    ...prev,
                    identitas: { ...prev.identitas, kotaPenetapan: val },
                  }))
                }
              />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4">
              <TextAreaField
                label="Kata Pengantar Resmi"
                rows={3}
                disabled={isLocked}
                value={report.identitas.kataPengantar}
                onChange={(val) =>
                  onChange((prev) => ({
                    ...prev,
                    identitas: { ...prev.identitas, kataPengantar: val },
                  }))
                }
              />
              <TextAreaField
                label="Pernyataan Tanggung Jawab (SPTJM)"
                rows={3}
                disabled={isLocked}
                value={report.identitas.pernyataanTanggungJawab}
                onChange={(val) =>
                  onChange((prev) => ({
                    ...prev,
                    identitas: { ...prev.identitas, pernyataanTanggungJawab: val },
                  }))
                }
              />
              <TextAreaField
                label="Ringkasan Eksekutif Laporan Keuangan"
                rows={3}
                disabled={isLocked}
                value={report.identitas.ringkasanNarasi}
                onChange={(val) =>
                  onChange((prev) => ({
                    ...prev,
                    identitas: { ...prev.identitas, ringkasanNarasi: val },
                  }))
                }
              />
            </div>
          </SectionPanel>

          <SectionPanel
            title="Bab V.A — Penjelasan Umum & Kebijakan Akuntansi (PP 71/2010)"
            subtitle="Basis akuntansi, dasar pengukuran historis, metode FIFO persediaan, dan batas kapitalisasi aset."
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <TextAreaField
                label="A.2 Pendekatan Penyusunan Laporan Keuangan"
                rows={3}
                disabled={isLocked}
                value={report.identitas.pendekatanPenyusunan}
                onChange={(val) =>
                  onChange((prev) => ({
                    ...prev,
                    identitas: { ...prev.identitas, pendekatanPenyusunan: val },
                  }))
                }
              />
              <TextAreaField
                label="A.3 Basis Akuntansi (Kas untuk LRA & Akrual untuk Neraca/LO)"
                rows={3}
                disabled={isLocked}
                value={report.identitas.basisAkuntansi}
                onChange={(val) =>
                  onChange((prev) => ({
                    ...prev,
                    identitas: { ...prev.identitas, basisAkuntansi: val },
                  }))
                }
              />
              <TextAreaField
                label="A.4 Dasar Pengukuran"
                rows={3}
                disabled={isLocked}
                value={report.identitas.dasarPengukuran}
                onChange={(val) =>
                  onChange((prev) => ({
                    ...prev,
                    identitas: { ...prev.identitas, dasarPengukuran: val },
                  }))
                }
              />
              <TextAreaField
                label="A.5 Kebijakan Akuntansi (FIFO Persediaan & Kapitalisasi BMN)"
                rows={3}
                disabled={isLocked}
                value={report.identitas.kebijakanAkuntansi}
                onChange={(val) =>
                  onChange((prev) => ({
                    ...prev,
                    identitas: { ...prev.identitas, kebijakanAkuntansi: val },
                  }))
                }
              />
            </div>
          </SectionPanel>
        </div>
      )}

      {/* TAB 2: I. LRA & DIPA */}
      {activeTab === 'calk_lra' && (
        <div className="space-y-5">
          {/* Bar Ringkasan LRA */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="border border-slate-200 bg-white p-4">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Total Pagu Belanja</div>
              <div className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                {formatRupiah(lraSum.totalBelanjaAnggaran)}
              </div>
            </div>
            <div className="border border-slate-200 bg-white p-4">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Total Realisasi Belanja</div>
              <div className="mt-1 font-mono text-base font-bold text-blue-900 tabular-nums">
                {formatRupiah(lraSum.totalBelanjaRealisasi)}
              </div>
            </div>
            <div className="border border-slate-200 bg-white p-4">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Penyerapan Belanja</div>
              <div className="mt-1 font-mono text-base font-bold text-emerald-700 tabular-nums">
                {lraSum.persenBelanja}%
              </div>
            </div>
            <div className="border border-slate-200 bg-white p-4">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Realisasi PNBP</div>
              <div className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                {formatRupiah(lraSum.totalPendapatanRealisasi)} ({lraSum.persenPendapatan}%)
              </div>
            </div>
          </div>

          <SectionPanel
            title="I. Tabel Laporan Realisasi Anggaran (LRA) — Basis Kas"
            subtitle="Perbandingan Anggaran, Realisasi TA Berjalan, Persentase, dan Realisasi TA Sebelumnya."
          >
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-100 font-bold text-slate-800">
                    <th className="px-3 py-2.5">Uraian Akun LRA</th>
                    <th className="px-3 py-2.5 text-center">Cat.</th>
                    <th className="px-3 py-2.5 text-right">Anggaran TA {report.fiscalYear}</th>
                    <th className="px-3 py-2.5 text-right">Realisasi TA {report.fiscalYear}</th>
                    <th className="px-3 py-2.5 text-right">% Real.</th>
                    <th className="px-3 py-2.5 text-right">Realisasi TA {report.identitas.tahunSebelumnya}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="px-3 py-2 font-semibold text-slate-900">
                      Penerimaan Negara Bukan Pajak (PNBP)
                    </td>
                    <td className="px-3 py-2 text-center font-mono text-slate-500">B.1</td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={report.lra.pnbpAnggaran}
                        onChange={(v) => onChange((p) => ({ ...p, lra: { ...p.lra, pnbpAnggaran: v } }))}
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={report.lra.pnbpRealisasi}
                        onChange={(v) => onChange((p) => ({ ...p, lra: { ...p.lra, pnbpRealisasi: v } }))}
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                      {lraSum.persenPendapatan}%
                    </td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={report.lra.pnbpPrevRealisasi}
                        onChange={(v) => onChange((p) => ({ ...p, lra: { ...p.lra, pnbpPrevRealisasi: v } }))}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-900">Belanja Pegawai (51)</td>
                    <td className="px-3 py-2 text-center font-mono text-slate-500">B.3</td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={report.lra.pegawaiAnggaran}
                        onChange={(v) => onChange((p) => ({ ...p, lra: { ...p.lra, pegawaiAnggaran: v } }))}
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={report.lra.pegawaiRealisasi}
                        onChange={(v) => onChange((p) => ({ ...p, lra: { ...p.lra, pegawaiRealisasi: v } }))}
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                      {lraSum.persenPegawai}%
                    </td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={report.lra.pegawaiPrevRealisasi}
                        onChange={(v) => onChange((p) => ({ ...p, lra: { ...p.lra, pegawaiPrevRealisasi: v } }))}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-900">Belanja Barang (52)</td>
                    <td className="px-3 py-2 text-center font-mono text-slate-500">B.4</td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={report.lra.barangAnggaran}
                        onChange={(v) => onChange((p) => ({ ...p, lra: { ...p.lra, barangAnggaran: v } }))}
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={report.lra.barangRealisasi}
                        onChange={(v) => onChange((p) => ({ ...p, lra: { ...p.lra, barangRealisasi: v } }))}
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                      {lraSum.persenBarang}%
                    </td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={report.lra.barangPrevRealisasi}
                        onChange={(v) => onChange((p) => ({ ...p, lra: { ...p.lra, barangPrevRealisasi: v } }))}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-900">Belanja Modal (53)</td>
                    <td className="px-3 py-2 text-center font-mono text-slate-500">B.5</td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={report.lra.modalAnggaran}
                        onChange={(v) => onChange((p) => ({ ...p, lra: { ...p.lra, modalAnggaran: v } }))}
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={report.lra.modalRealisasi}
                        onChange={(v) => onChange((p) => ({ ...p, lra: { ...p.lra, modalRealisasi: v } }))}
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                      {lraSum.persenModal}%
                    </td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={report.lra.modalPrevRealisasi}
                        onChange={(v) => onChange((p) => ({ ...p, lra: { ...p.lra, modalPrevRealisasi: v } }))}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-900">Belanja Bantuan Sosial (57)</td>
                    <td className="px-3 py-2 text-center font-mono text-slate-500">B.6</td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={report.lra.bansosAnggaran}
                        onChange={(v) => onChange((p) => ({ ...p, lra: { ...p.lra, bansosAnggaran: v } }))}
                      />
                    </td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={report.lra.bansosRealisasi}
                        onChange={(v) => onChange((p) => ({ ...p, lra: { ...p.lra, bansosRealisasi: v } }))}
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                      {lraSum.persenBansos}%
                    </td>
                    <td className="px-2 py-1.5">
                      <NumberInputCompact
                        disabled={isLocked}
                        value={report.lra.bansosPrevRealisasi}
                        onChange={(v) => onChange((p) => ({ ...p, lra: { ...p.lra, bansosPrevRealisasi: v } }))}
                      />
                    </td>
                  </tr>
                  <tr className="bg-amber-50 font-bold text-slate-900">
                    <td className="px-3 py-2.5">JUMLAH BELANJA</td>
                    <td className="px-3 py-2.5 text-center font-mono">B.2</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {formatRupiah(lraSum.totalBelanjaAnggaran)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {formatRupiah(lraSum.totalBelanjaRealisasi)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {lraSum.persenBelanja}%
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {formatRupiah(lraSum.totalBelanjaPrev)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-4">
              <TextAreaField
                label="Narasi Penjelasan Pos-Pos LRA (B.1 – B.6)"
                rows={3}
                disabled={isLocked}
                value={report.lra.catatanLra}
                onChange={(val) =>
                  onChange((prev) => ({
                    ...prev,
                    lra: { ...prev.lra, catatanLra: val },
                  }))
                }
                placeholder="Jelaskan sumber PNBP serta penyerapan Belanja Pegawai, Barang, dan Modal..."
              />
            </div>
          </SectionPanel>

          <SectionPanel
            title="Riwayat Revisi DIPA & Digital Stamp"
            action={
              !isLocked && (
                <button
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      lra: {
                        ...prev.lra,
                        revisiDipa: [
                          ...prev.lra.revisiDipa,
                          {
                            id: `dipa-${Date.now()}`,
                            revisiKe: `Revisi ke-${prev.lra.revisiDipa.length}`,
                            tanggal: new Date().toISOString().slice(0, 10),
                            nomorSpDipa: `SP DIPA-000.00.2.${satkerKode || '000000'}/${prev.fiscalYear}`,
                            digitalStamp: '',
                            paguAnggaran: lraSum.totalBelanjaAnggaran,
                          },
                        ],
                      },
                    }))
                  }
                  className="inline-flex h-8 items-center gap-1 border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Revisi
                </button>
              )
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-bold text-slate-700">
                    <th className="px-3 py-2">Revisi Ke</th>
                    <th className="px-3 py-2">Tanggal</th>
                    <th className="px-3 py-2">Nomor SP DIPA</th>
                    <th className="px-3 py-2">Digital Stamp</th>
                    <th className="px-3 py-2 text-right">Pagu Anggaran</th>
                    <th className="px-3 py-2 text-right">Hapus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {report.lra.revisiDipa.map((row, idx) => (
                    <tr key={row.id}>
                      <td className="px-2 py-1.5">
                        <input
                          type="text"
                          disabled={isLocked}
                          value={row.revisiKe}
                          onChange={(e) =>
                            onChange((p) => {
                              const next = [...p.lra.revisiDipa];
                              next[idx] = { ...row, revisiKe: e.target.value };
                              return { ...p, lra: { ...p.lra, revisiDipa: next } };
                            })
                          }
                          className="h-9 w-full border border-slate-300 px-2 text-xs"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="text"
                          disabled={isLocked}
                          value={row.tanggal}
                          onChange={(e) =>
                            onChange((p) => {
                              const next = [...p.lra.revisiDipa];
                              next[idx] = { ...row, tanggal: e.target.value };
                              return { ...p, lra: { ...p.lra, revisiDipa: next } };
                            })
                          }
                          className="h-9 w-28 border border-slate-300 px-2 font-mono text-xs"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="text"
                          disabled={isLocked}
                          value={row.nomorSpDipa}
                          onChange={(e) =>
                            onChange((p) => {
                              const next = [...p.lra.revisiDipa];
                              next[idx] = { ...row, nomorSpDipa: e.target.value };
                              return { ...p, lra: { ...p.lra, revisiDipa: next } };
                            })
                          }
                          className="h-9 w-full border border-slate-300 px-2 text-xs"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="text"
                          disabled={isLocked}
                          value={row.digitalStamp}
                          onChange={(e) =>
                            onChange((p) => {
                              const next = [...p.lra.revisiDipa];
                              next[idx] = { ...row, digitalStamp: e.target.value };
                              return { ...p, lra: { ...p.lra, revisiDipa: next } };
                            })
                          }
                          className="h-9 w-full border border-slate-300 px-2 font-mono text-xs"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <NumberInputCompact
                          disabled={isLocked}
                          value={row.paguAnggaran}
                          onChange={(v) =>
                            onChange((p) => {
                              const next = [...p.lra.revisiDipa];
                              next[idx] = { ...row, paguAnggaran: v };
                              return { ...p, lra: { ...p.lra, revisiDipa: next } };
                            })
                          }
                        />
                      </td>
                      <td className="px-2 py-1.5 text-right">
                        {!isLocked && (
                          <button
                            type="button"
                            onClick={() =>
                              onChange((p) => ({
                                ...p,
                                lra: {
                                  ...p.lra,
                                  revisiDipa: p.lra.revisiDipa.filter((x) => x.id !== row.id),
                                },
                              }))
                            }
                            className="inline-flex h-8 w-8 items-center justify-center text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionPanel>
        </div>
      )}

      {/* TAB 3: II. NERACA */}
      {activeTab === 'calk_neraca' && (
        <div className="space-y-5">
          {/* Bar Keseimbangan Neraca */}
          <div className="flex flex-wrap items-center justify-between gap-4 border border-slate-200 bg-white p-4">
            <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase">Jumlah Aset (Neto)</div>
                <div className="font-mono text-base font-bold text-slate-900 tabular-nums">
                  {formatRupiah(neracaSum.current.jumlahAset)}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase">
                  Kewajiban + Ekuitas
                </div>
                <div className="font-mono text-base font-bold text-slate-900 tabular-nums">
                  {formatRupiah(neracaSum.current.jumlahKewajibanDanEkuitas)}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase">Status Balance</div>
                <div
                  className={`flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums ${
                    neracaSum.current.isBalanced ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {neracaSum.current.isBalanced ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      SEIMBANG (Selisih Rp 0)
                    </>
                  ) : (
                    <>
                      <AlertCircle className="h-4 w-4" />
                      SELISIH {formatRupiah(neracaSum.current.selisihBalance)}
                    </>
                  )}
                </div>
              </div>
            </div>

            {!isLocked && !neracaSum.current.isBalanced && (
              <button
                type="button"
                onClick={() =>
                  updateCurrentNeraca(
                    'ekuitas',
                    neracaSum.current.jumlahAset - neracaSum.current.jumlahKewajiban,
                  )
                }
                className="inline-flex h-10 items-center gap-2 bg-blue-900 px-4 text-xs font-semibold whitespace-nowrap text-white hover:bg-blue-800"
              >
                <Scale className="h-4 w-4" />
                Seimbangkan Ekuitas (C.30)
              </button>
            )}
          </div>

          <SectionPanel
            title="Aset Lancar & Piutang Jangka Panjang (C.1 – C.14)"
            subtitle="Penyisihan piutang diisi nilai positif dan otomatis mengurangi total aset."
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <RupiahInput
                label="Kas di Bendahara Pengeluaran"
                code="C.1"
                disabled={isLocked}
                value={report.neraca.current.kasBendaharaPengeluaran}
                onChange={(v) => updateCurrentNeraca('kasBendaharaPengeluaran', v)}
              />
              <RupiahInput
                label="Kas di Bendahara Penerimaan"
                code="C.2"
                disabled={isLocked}
                value={report.neraca.current.kasBendaharaPenerimaan}
                onChange={(v) => updateCurrentNeraca('kasBendaharaPenerimaan', v)}
              />
              <RupiahInput
                label="Kas Lainnya dan Setara Kas"
                code="C.3"
                disabled={isLocked}
                value={report.neraca.current.kasLainnyaSetaraKas}
                onChange={(v) => updateCurrentNeraca('kasLainnyaSetaraKas', v)}
              />
              <RupiahInput
                label="Piutang Bukan Pajak"
                code="C.4"
                disabled={isLocked}
                value={report.neraca.current.piutangBukanPajak}
                onChange={(v) => updateCurrentNeraca('piutangBukanPajak', v)}
              />
              <RupiahInput
                label="Penyisihan Piutang Lancar (-)"
                code="C.7"
                disabled={isLocked}
                value={report.neraca.current.penyisihanPiutangLancar}
                onChange={(v) => updateCurrentNeraca('penyisihanPiutangLancar', v)}
              />
              <RupiahInput
                label="Belanja Dibayar di Muka"
                code="C.8"
                disabled={isLocked}
                value={report.neraca.current.belanjaDibayarDimuka}
                onChange={(v) => updateCurrentNeraca('belanjaDibayarDimuka', v)}
              />
              <RupiahInput
                label="Persediaan (FIFO)"
                code="C.11"
                disabled={isLocked}
                value={report.neraca.current.persediaan}
                onChange={(v) => updateCurrentNeraca('persediaan', v)}
              />
              <div className="flex flex-col justify-end border border-slate-200 bg-slate-50 p-3">
                <span className="text-[11px] font-bold text-slate-500 uppercase">
                  Jumlah Aset Lancar
                </span>
                <span className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                  {formatRupiah(neracaSum.current.jumlahAsetLancar)}
                </span>
              </div>
            </div>
          </SectionPanel>

          <SectionPanel
            title="Aset Tetap & Aset Lainnya (C.15 – C.24)"
            subtitle="Akumulasi penyusutan & amortisasi diisi positif dan otomatis dikurangkan."
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <RupiahInput
                label="Tanah"
                code="C.15"
                disabled={isLocked}
                value={report.neraca.current.tanah}
                onChange={(v) => updateCurrentNeraca('tanah', v)}
              />
              <RupiahInput
                label="Peralatan dan Mesin"
                code="C.16"
                disabled={isLocked}
                value={report.neraca.current.peralatanDanMesin}
                onChange={(v) => updateCurrentNeraca('peralatanDanMesin', v)}
              />
              <RupiahInput
                label="Gedung dan Bangunan"
                code="C.17"
                disabled={isLocked}
                value={report.neraca.current.gedungDanBangunan}
                onChange={(v) => updateCurrentNeraca('gedungDanBangunan', v)}
              />
              <RupiahInput
                label="Jalan, Irigasi, dan Jaringan"
                code="C.18"
                disabled={isLocked}
                value={report.neraca.current.jalanIrigasiJaringan}
                onChange={(v) => updateCurrentNeraca('jalanIrigasiJaringan', v)}
              />
              <RupiahInput
                label="Aset Tetap Lainnya"
                code="C.19"
                disabled={isLocked}
                value={report.neraca.current.asetTetapLainnya}
                onChange={(v) => updateCurrentNeraca('asetTetapLainnya', v)}
              />
              <RupiahInput
                label="Konstruksi Dalam Pengerjaan (KDP)"
                code="C.20"
                disabled={isLocked}
                value={report.neraca.current.kdp}
                onChange={(v) => updateCurrentNeraca('kdp', v)}
              />
              <RupiahInput
                label="Akumulasi Penyusutan Aset Tetap (-)"
                code="C.21"
                disabled={isLocked}
                value={report.neraca.current.akumulasiPenyusutanAt}
                onChange={(v) => updateCurrentNeraca('akumulasiPenyusutanAt', v)}
              />
              <RupiahInput
                label="Aset Tidak Berwujud"
                code="C.22"
                disabled={isLocked}
                value={report.neraca.current.asetTidakBerwujud}
                onChange={(v) => updateCurrentNeraca('asetTidakBerwujud', v)}
              />
              <RupiahInput
                label="Aset Lain-Lain (BMN Dihentikan)"
                code="C.23"
                disabled={isLocked}
                value={report.neraca.current.asetLainLain}
                onChange={(v) => updateCurrentNeraca('asetLainLain', v)}
              />
              <RupiahInput
                label="Akumulasi Amortisasi/Peny. Aset Lainnya (-)"
                code="C.24"
                disabled={isLocked}
                value={report.neraca.current.akumulasiAmortisasiAsetLainnya}
                onChange={(v) => updateCurrentNeraca('akumulasiAmortisasiAsetLainnya', v)}
              />
              <div className="flex flex-col justify-end border border-slate-200 bg-slate-50 p-3">
                <span className="text-[11px] font-bold text-slate-500 uppercase">
                  Aset Tetap Neto
                </span>
                <span className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                  {formatRupiah(neracaSum.current.asetTetapNeto)}
                </span>
              </div>
              <div className="flex flex-col justify-end border border-slate-200 bg-slate-50 p-3">
                <span className="text-[11px] font-bold text-slate-500 uppercase">
                  Aset Lainnya Neto
                </span>
                <span className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                  {formatRupiah(neracaSum.current.asetLainnyaNeto)}
                </span>
              </div>
            </div>
          </SectionPanel>

          <SectionPanel title="Kewajiban Jangka Pendek & Ekuitas (C.25 – C.30)">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <RupiahInput
                label="Uang Muka dari KPPN"
                code="C.25"
                disabled={isLocked}
                value={report.neraca.current.uangMukaKppn}
                onChange={(v) => updateCurrentNeraca('uangMukaKppn', v)}
              />
              <RupiahInput
                label="Utang kepada Pihak Ketiga (SPP belum SP2D)"
                code="C.26"
                disabled={isLocked}
                value={report.neraca.current.utangPihakKetiga}
                onChange={(v) => updateCurrentNeraca('utangPihakKetiga', v)}
              />
              <RupiahInput
                label="Utang yang Belum Ditagihkan (SPBy/BAST)"
                code="C.27"
                disabled={isLocked}
                value={report.neraca.current.utangBelumDitagihkan}
                onChange={(v) => updateCurrentNeraca('utangBelumDitagihkan', v)}
              />
              <RupiahInput
                label="Beban yang Masih Harus Dibayar"
                code="C.29"
                disabled={isLocked}
                value={report.neraca.current.bebanMasihHarusDibayar}
                onChange={(v) => updateCurrentNeraca('bebanMasihHarusDibayar', v)}
              />
              <RupiahInput
                label="Ekuitas"
                code="C.30"
                disabled={isLocked}
                value={report.neraca.current.ekuitas}
                onChange={(v) => updateCurrentNeraca('ekuitas', v)}
              />
            </div>

            <div className="mt-4">
              <TextAreaField
                label="Narasi Penjelasan Pos Neraca (C.1 – C.30)"
                rows={3}
                disabled={isLocked}
                value={report.neraca.catatanNeraca}
                onChange={(val) =>
                  onChange((prev) => ({
                    ...prev,
                    neraca: { ...prev.neraca, catatanNeraca: val },
                  }))
                }
              />
            </div>
          </SectionPanel>
        </div>
      )}

      {/* TAB 4: III. LAPORAN OPERASIONAL */}
      {activeTab === 'calk_lo' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="border border-slate-200 bg-white p-4">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Pendapatan LO</div>
              <div className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                {formatRupiah(loSum.current.jumlahPendapatanOperasional)}
              </div>
            </div>
            <div className="border border-slate-200 bg-white p-4">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Beban Operasional</div>
              <div className="mt-1 font-mono text-base font-bold text-slate-900 tabular-nums">
                {formatRupiah(loSum.current.jumlahBebanOperasional)}
              </div>
            </div>
            <div className="border border-slate-200 bg-white p-4">
              <div className="text-[11px] font-bold text-slate-500 uppercase">Surplus / (Defisit) LO</div>
              <div className="mt-1 font-mono text-base font-bold text-blue-900 tabular-nums">
                {formatRupiah(loSum.current.surplusDefisitLo)}
              </div>
            </div>
          </div>

          <SectionPanel title="III. Pendapatan & Beban Operasional Berbasis Akrual (D.1 – D.12)">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <RupiahInput
                label="Pendapatan PNBP - LO"
                code="D.1"
                disabled={isLocked}
                value={report.lo.current.pendapatanPnbpLo}
                onChange={(v) =>
                  onChange((p) => ({
                    ...p,
                    lo: { ...p.lo, current: { ...p.lo.current, pendapatanPnbpLo: v } },
                  }))
                }
              />
              <RupiahInput
                label="Beban Pegawai"
                code="D.2"
                disabled={isLocked}
                value={report.lo.current.bebanPegawai}
                onChange={(v) =>
                  onChange((p) => ({
                    ...p,
                    lo: { ...p.lo, current: { ...p.lo.current, bebanPegawai: v } },
                  }))
                }
              />
              <RupiahInput
                label="Beban Persediaan"
                code="D.3"
                disabled={isLocked}
                value={report.lo.current.bebanPersediaan}
                onChange={(v) =>
                  onChange((p) => ({
                    ...p,
                    lo: { ...p.lo, current: { ...p.lo.current, bebanPersediaan: v } },
                  }))
                }
              />
              <RupiahInput
                label="Beban Barang dan Jasa"
                code="D.4"
                disabled={isLocked}
                value={report.lo.current.bebanBarangJasa}
                onChange={(v) =>
                  onChange((p) => ({
                    ...p,
                    lo: { ...p.lo, current: { ...p.lo.current, bebanBarangJasa: v } },
                  }))
                }
              />
              <RupiahInput
                label="Beban Pemeliharaan"
                code="D.5"
                disabled={isLocked}
                value={report.lo.current.bebanPemeliharaan}
                onChange={(v) =>
                  onChange((p) => ({
                    ...p,
                    lo: { ...p.lo, current: { ...p.lo.current, bebanPemeliharaan: v } },
                  }))
                }
              />
              <RupiahInput
                label="Beban Perjalanan Dinas"
                code="D.6"
                disabled={isLocked}
                value={report.lo.current.bebanPerjalananDinas}
                onChange={(v) =>
                  onChange((p) => ({
                    ...p,
                    lo: { ...p.lo, current: { ...p.lo.current, bebanPerjalananDinas: v } },
                  }))
                }
              />
              <RupiahInput
                label="Beban Penyusutan & Amortisasi"
                code="D.9"
                disabled={isLocked}
                value={report.lo.current.bebanPenyusutanAmortisasi}
                onChange={(v) =>
                  onChange((p) => ({
                    ...p,
                    lo: { ...p.lo, current: { ...p.lo.current, bebanPenyusutanAmortisasi: v } },
                  }))
                }
              />
              <RupiahInput
                label="Beban Penyisihan Piutang"
                code="D.10"
                disabled={isLocked}
                value={report.lo.current.bebanPenyisihanPiutang}
                onChange={(v) =>
                  onChange((p) => ({
                    ...p,
                    lo: { ...p.lo, current: { ...p.lo.current, bebanPenyisihanPiutang: v } },
                  }))
                }
              />
              <RupiahInput
                label="Surplus/(Defisit) Non Operasional"
                code="D.11"
                allowNegative
                disabled={isLocked}
                value={report.lo.current.surplusNonOpsLainnya}
                onChange={(v) =>
                  onChange((p) => ({
                    ...p,
                    lo: { ...p.lo, current: { ...p.lo.current, surplusNonOpsLainnya: v } },
                  }))
                }
              />
            </div>

            <div className="mt-4">
              <TextAreaField
                label="Penjelasan Laporan Operasional & Selisih Belanja vs Beban"
                rows={3}
                disabled={isLocked}
                value={report.lo.catatanLo}
                onChange={(val) =>
                  onChange((p) => ({ ...p, lo: { ...p.lo, catatanLo: val } }))
                }
              />
            </div>
          </SectionPanel>
        </div>
      )}

      {/* TAB 5: IV. LAPORAN PERUBAHAN EKUITAS */}
      {activeTab === 'calk_lpe' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border border-slate-200 bg-white p-4">
            <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase">Ekuitas Akhir (LPE E.5)</div>
                <div className="font-mono text-base font-bold text-slate-900 tabular-nums">
                  {formatRupiah(lpeSum.ekuitasAkhir)}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase">Ekuitas Neraca (C.30)</div>
                <div className="font-mono text-base font-bold text-slate-900 tabular-nums">
                  {formatRupiah(neracaSum.current.ekuitas)}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase">Rekonsiliasi LPE vs Neraca</div>
                <div
                  className={`font-mono text-sm font-bold tabular-nums ${
                    lpeSum.isReconciledWithNeraca ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {lpeSum.isReconciledWithNeraca
                    ? 'SINKRON (Selisih Rp 0)'
                    : `SELISIH ${formatRupiah(lpeSum.selisihLpeVsNeraca)}`}
                </div>
              </div>
            </div>
          </div>

          <SectionPanel title="IV. Komponen Laporan Perubahan Ekuitas (E.1 – E.5)">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <RupiahInput
                label="Ekuitas Awal"
                code="E.1"
                disabled={isLocked}
                value={report.lpe.ekuitasAwal}
                onChange={(v) => onChange((p) => ({ ...p, lpe: { ...p.lpe, ekuitasAwal: v } }))}
              />
              <RupiahInput
                label="Penyesuaian Nilai Aset"
                code="E.3.2"
                allowNegative
                disabled={isLocked}
                value={report.lpe.penyesuaianNilaiAset}
                onChange={(v) =>
                  onChange((p) => ({ ...p, lpe: { ...p.lpe, penyesuaianNilaiAset: v } }))
                }
              />
              <RupiahInput
                label="Koreksi Persediaan"
                code="E.3.3"
                allowNegative
                disabled={isLocked}
                value={report.lpe.koreksiPersediaan}
                onChange={(v) =>
                  onChange((p) => ({ ...p, lpe: { ...p.lpe, koreksiPersediaan: v } }))
                }
              />
              <RupiahInput
                label="Ditagihkan ke Entitas Lain (DDEL)"
                code="E.4.1"
                disabled={isLocked}
                value={report.lpe.ddel}
                onChange={(v) => onChange((p) => ({ ...p, lpe: { ...p.lpe, ddel: v } }))}
              />
              <RupiahInput
                label="Diterima dari Entitas Lain (DKEL)"
                code="E.4.2"
                disabled={isLocked}
                value={report.lpe.dkel}
                onChange={(v) => onChange((p) => ({ ...p, lpe: { ...p.lpe, dkel: v } }))}
              />
              <RupiahInput
                label="Transfer Masuk"
                code="E.4.3"
                disabled={isLocked}
                value={report.lpe.transferMasuk}
                onChange={(v) => onChange((p) => ({ ...p, lpe: { ...p.lpe, transferMasuk: v } }))}
              />
              <RupiahInput
                label="Transfer Keluar"
                code="E.4.4"
                disabled={isLocked}
                value={report.lpe.transferKeluar}
                onChange={(v) => onChange((p) => ({ ...p, lpe: { ...p.lpe, transferKeluar: v } }))}
              />
              <RupiahInput
                label="Pengesahan Hibah Langsung"
                code="E.4.5"
                disabled={isLocked}
                value={report.lpe.pengesahanHibah}
                onChange={(v) =>
                  onChange((p) => ({ ...p, lpe: { ...p.lpe, pengesahanHibah: v } }))
                }
              />
            </div>
            <div className="mt-4">
              <TextAreaField
                label="Narasi Penjelasan Perubahan Ekuitas (E.1 – E.5)"
                rows={3}
                disabled={isLocked}
                value={report.lpe.catatanLpe}
                onChange={(val) =>
                  onChange((p) => ({ ...p, lpe: { ...p.lpe, catatanLpe: val } }))
                }
              />
            </div>
          </SectionPanel>
        </div>
      )}

      {/* TAB 6: V. PENGUNGKAPAN LAINNYA */}
      {activeTab === 'calk_catatan' && (
        <div className="space-y-5">
          <SectionPanel
            title="F.1 Pengungkapan Penggunaan BBM Kapal Pengawas & Speedboat"
            action={
              !isLocked && (
                <button
                  type="button"
                  onClick={() =>
                    onChange((p) => ({
                      ...p,
                      catatanLain: {
                        ...p.catatanLain,
                        penggunaanBbm: [
                          ...p.catatanLain.penggunaanBbm,
                          {
                            id: `bbm-${Date.now()}`,
                            namaArmada: 'Armada Baru',
                            jenisBbm: 'Biosolar / HSD',
                            volumeLiter: 0,
                            nilaiRupiah: 0,
                            keterangan: '',
                          },
                        ],
                      },
                    }))
                  }
                  className="inline-flex h-8 items-center gap-1 border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Armada
                </button>
              )
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 font-bold text-slate-700">
                    <th className="px-3 py-2">Nama Armada / Kapal</th>
                    <th className="px-3 py-2">Jenis BBM</th>
                    <th className="px-3 py-2 text-right">Volume (Liter)</th>
                    <th className="px-3 py-2 text-right">Nilai (Rp)</th>
                    <th className="px-3 py-2">Wilayah Operasi</th>
                    <th className="px-3 py-2 text-right">Hapus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {report.catatanLain.penggunaanBbm.map((row, idx) => (
                    <tr key={row.id}>
                      <td className="px-2 py-1.5">
                        <input
                          type="text"
                          disabled={isLocked}
                          value={row.namaArmada}
                          onChange={(e) =>
                            onChange((p) => {
                              const next = [...p.catatanLain.penggunaanBbm];
                              next[idx] = { ...row, namaArmada: e.target.value };
                              return { ...p, catatanLain: { ...p.catatanLain, penggunaanBbm: next } };
                            })
                          }
                          className="h-9 w-full border border-slate-300 px-2 text-xs"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="text"
                          disabled={isLocked}
                          value={row.jenisBbm}
                          onChange={(e) =>
                            onChange((p) => {
                              const next = [...p.catatanLain.penggunaanBbm];
                              next[idx] = { ...row, jenisBbm: e.target.value };
                              return { ...p, catatanLain: { ...p.catatanLain, penggunaanBbm: next } };
                            })
                          }
                          className="h-9 w-full border border-slate-300 px-2 text-xs"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <NumberInputCompact
                          disabled={isLocked}
                          value={row.volumeLiter}
                          onChange={(v) =>
                            onChange((p) => {
                              const next = [...p.catatanLain.penggunaanBbm];
                              next[idx] = { ...row, volumeLiter: v };
                              return { ...p, catatanLain: { ...p.catatanLain, penggunaanBbm: next } };
                            })
                          }
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <NumberInputCompact
                          disabled={isLocked}
                          value={row.nilaiRupiah}
                          onChange={(v) =>
                            onChange((p) => {
                              const next = [...p.catatanLain.penggunaanBbm];
                              next[idx] = { ...row, nilaiRupiah: v };
                              return { ...p, catatanLain: { ...p.catatanLain, penggunaanBbm: next } };
                            })
                          }
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="text"
                          disabled={isLocked}
                          value={row.keterangan}
                          onChange={(e) =>
                            onChange((p) => {
                              const next = [...p.catatanLain.penggunaanBbm];
                              next[idx] = { ...row, keterangan: e.target.value };
                              return { ...p, catatanLain: { ...p.catatanLain, penggunaanBbm: next } };
                            })
                          }
                          className="h-9 w-full border border-slate-300 px-2 text-xs"
                        />
                      </td>
                      <td className="px-2 py-1.5 text-right">
                        {!isLocked && (
                          <button
                            type="button"
                            onClick={() =>
                              onChange((p) => ({
                                ...p,
                                catatanLain: {
                                  ...p.catatanLain,
                                  penggunaanBbm: p.catatanLain.penggunaanBbm.filter(
                                    (x) => x.id !== row.id,
                                  ),
                                },
                              }))
                            }
                            className="inline-flex h-8 w-8 items-center justify-center text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionPanel>

          <SectionPanel title="F.2 – F.4 Rekening BPP, Transaksi Gantung & Capaian Output RO">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <RupiahInput
                label="Nilai Bank Garansi Akhir Periode"
                disabled={isLocked}
                value={report.catatanLain.bankGaransiNilai}
                onChange={(v) =>
                  onChange((p) => ({
                    ...p,
                    catatanLain: { ...p.catatanLain, bankGaransiNilai: v },
                  }))
                }
              />
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-700">
                  Jumlah Rekening Virtual Account BPP Aktif
                </span>
                <input
                  type="number"
                  disabled={isLocked}
                  value={report.catatanLain.rekeningBppJumlah}
                  onChange={(e) =>
                    onChange((p) => ({
                      ...p,
                      catatanLain: {
                        ...p.catatanLain,
                        rekeningBppJumlah: Math.max(0, Number(e.target.value) || 0),
                      },
                    }))
                  }
                  className="h-10 w-full border border-slate-300 bg-white px-3 text-right font-mono text-sm tabular-nums"
                />
              </label>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4">
              <TextAreaField
                label="Rekonsiliasi Rekening BPP & Transaksi Dalam Konfirmasi/Gantung"
                rows={2}
                disabled={isLocked}
                value={report.catatanLain.transaksiGantungCatatan}
                onChange={(v) =>
                  onChange((p) => ({
                    ...p,
                    catatanLain: { ...p.catatanLain, transaksiGantungCatatan: v },
                  }))
                }
              />
              <TextAreaField
                label="Capaian Rincian Output (RO) per Fungsi APBN & Prioritas Nasional"
                rows={3}
                disabled={isLocked}
                value={report.catatanLain.capaianOutputFungsi}
                onChange={(v) =>
                  onChange((p) => ({
                    ...p,
                    catatanLain: { ...p.catatanLain, capaianOutputFungsi: v },
                  }))
                }
              />
            </div>
          </SectionPanel>
        </div>
      )}
    </div>
  );
}
