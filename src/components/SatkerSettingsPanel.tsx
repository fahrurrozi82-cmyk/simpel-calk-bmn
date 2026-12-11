import { Save } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import type { SatkerProfile } from '../lib/types.ts';
import { SectionPanel, TextField } from './FormControls.tsx';

interface SatkerSettingsPanelProps {
  satker: SatkerProfile;
  onSave: (updated: SatkerProfile) => void;
}

export function SatkerSettingsPanel({ satker, onSave }: SatkerSettingsPanelProps) {
  const [draft, setDraft] = useState<SatkerProfile>(satker);
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    setDraft(satker);
  }, [satker]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 2500);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <SectionPanel
        title="Identitas Satuan Kerja & Kop Surat Resmi"
        subtitle="Informasi ini dicetak otomatis pada Sampul, Kop Surat SPTJM, dan dokumen ekspor Excel/PDF."
        action={
          <button
            type="submit"
            className="inline-flex h-10 items-center gap-2 bg-blue-900 px-4 text-xs font-semibold whitespace-nowrap text-white hover:bg-blue-800"
          >
            <Save className="h-4 w-4" />
            {savedFlag ? 'Profil Tersimpan' : 'Simpan Profil Satker'}
          </button>
        }
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextField
            label="Kode Satuan Kerja (6 Digit)"
            value={draft.kodeSatker}
            onChange={(v) => setDraft({ ...draft, kodeSatker: v })}
          />
          <TextField
            label="Nama Satuan Kerja"
            value={draft.namaSatker}
            onChange={(v) => setDraft({ ...draft, namaSatker: v })}
          />
          <TextField
            label="Kementerian / Lembaga"
            value={draft.kementerian}
            onChange={(v) => setDraft({ ...draft, kementerian: v })}
          />
          <TextField
            label="Unit Eselon I"
            value={draft.unitEselon1}
            onChange={(v) => setDraft({ ...draft, unitEselon1: v })}
          />
          <TextField
            label="Kode Wilayah / UAKPA"
            value={draft.kodeWilayah}
            onChange={(v) => setDraft({ ...draft, kodeWilayah: v })}
          />
          <TextField
            label="Kota / Provinsi"
            value={draft.kota}
            onChange={(v) => setDraft({ ...draft, kota: v })}
          />
          <TextField
            label="Alamat Lengkap Kantor"
            value={draft.alamat}
            onChange={(v) => setDraft({ ...draft, alamat: v })}
          />
          <div className="grid grid-cols-2 gap-3">
            <TextField
              label="Email Resmi"
              value={draft.email}
              onChange={(v) => setDraft({ ...draft, email: v })}
            />
            <TextField
              label="Nomor Telepon"
              value={draft.telepon}
              onChange={(v) => setDraft({ ...draft, telepon: v })}
            />
          </div>
        </div>
      </SectionPanel>

      <SectionPanel title="Pejabat Penandatangan & Tim SAI / Pengelola BMN">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextField
            label="Nama Kuasa Pengguna Anggaran (KPA / Kepala Satker)"
            value={draft.kpaNama}
            onChange={(v) => setDraft({ ...draft, kpaNama: v })}
          />
          <TextField
            label="NIP KPA"
            value={draft.kpaNip}
            onChange={(v) => setDraft({ ...draft, kpaNip: v })}
          />
          <TextField
            label="Nama Pejabat Pembuat Komitmen (PPK)"
            value={draft.ppkNama}
            onChange={(v) => setDraft({ ...draft, ppkNama: v })}
          />
          <TextField
            label="NIP PPK"
            value={draft.ppkNip}
            onChange={(v) => setDraft({ ...draft, ppkNip: v })}
          />
          <TextField
            label="Nama Bendahara Pengeluaran"
            value={draft.bendaharaNama}
            onChange={(v) => setDraft({ ...draft, bendaharaNama: v })}
          />
          <TextField
            label="NIP Bendahara"
            value={draft.bendaharaNip}
            onChange={(v) => setDraft({ ...draft, bendaharaNip: v })}
          />
          <TextField
            label="Nama Operator SIMAK-BMN / SAKTI"
            value={draft.operatorBmnNama}
            onChange={(v) => setDraft({ ...draft, operatorBmnNama: v })}
          />
          <TextField
            label="NIP Operator BMN"
            value={draft.operatorBmnNip}
            onChange={(v) => setDraft({ ...draft, operatorBmnNip: v })}
          />
        </div>
      </SectionPanel>
    </form>
  );
}
