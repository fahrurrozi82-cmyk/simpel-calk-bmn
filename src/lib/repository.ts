import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { calculateLpeSummary, calculateLoSummary, calculateNeracaSummary, calculateBmnSummary } from './calculations.ts';
import { db, handleFirestoreError, OperationType } from './firebase.ts';
import { evaluateReportProgress } from './progress.ts';
import { createSeedReports, DEFAULT_SATKER_PROFILE } from './seedData.ts';
import type {
  BbmKapalRow,
  BmnAsetTetapBidangRow,
  BmnPersediaanMutasiRow,
  BmnRekonsiliasiRow,
  BmnRingkasanRow,
  DipaRevisionRow,
  FinalizationRole,
  ModuleKey,
  NeracaValues,
  PrioritasRoRow,
  ReportWorkspaceData,
  SatkerProfile,
  SelisihBelanjaBebanRow,
  TanahDetailRow,
  UtangDetailRow,
} from './types.ts';

const LOCAL_SATKER_KEY = 'simpel_calk_bmn_satker_v1';
const LOCAL_REPORTS_KEY = 'simpel_calk_bmn_reports_v1';

export function loadLocalWorkspace(): {
  satker: SatkerProfile;
  reports: ReportWorkspaceData[];
} {
  try {
    const rawSatker = localStorage.getItem(LOCAL_SATKER_KEY);
    const rawReports = localStorage.getItem(LOCAL_REPORTS_KEY);
    const parsedSatker = rawSatker ? (JSON.parse(rawSatker) as SatkerProfile) : null;
    const isUntouchedLegacySatker =
      parsedSatker?.id === 'satker-psdkp-batam-325156' &&
      parsedSatker?.kodeSatker === '325156' &&
      parsedSatker?.namaSatker === 'Pangkalan PSDKP Batam';

    const satker: SatkerProfile =
      parsedSatker && !isUntouchedLegacySatker
        ? parsedSatker
        : structuredClone(DEFAULT_SATKER_PROFILE);

    const parsedReports = rawReports ? (JSON.parse(rawReports) as ReportWorkspaceData[]) : null;
    const reports: ReportWorkspaceData[] =
      parsedReports && !isUntouchedLegacySatker
        ? parsedReports
        : createSeedReports(satker.ownerId, satker.id);

    if (!rawSatker || isUntouchedLegacySatker) {
      localStorage.setItem(LOCAL_SATKER_KEY, JSON.stringify(satker));
    }
    if (!rawReports || isUntouchedLegacySatker) {
      localStorage.setItem(LOCAL_REPORTS_KEY, JSON.stringify(reports));
    }
    return { satker, reports };
  } catch {
    const satker = structuredClone(DEFAULT_SATKER_PROFILE);
    return {
      satker,
      reports: createSeedReports(satker.ownerId, satker.id),
    };
  }
}

export function saveLocalWorkspace(satker: SatkerProfile, reports: ReportWorkspaceData[]): void {
  try {
    localStorage.setItem(LOCAL_SATKER_KEY, JSON.stringify(satker));
    localStorage.setItem(LOCAL_REPORTS_KEY, JSON.stringify(reports));
  } catch {
    // Abaikan jika storage penuh pada browser mode privat
  }
}

function packReportModules(
  report: ReportWorkspaceData,
  ownerId: string,
): Array<{
  ownerId: string;
  moduleKey: ModuleKey;
  summaryValues: Record<string, number>;
  lineItems: Array<Record<string, unknown>>;
  narratives: Record<string, string>;
}> {
  const modules: Array<{
    moduleKey: ModuleKey;
    summaryValues: Record<string, number>;
    lineItems: Array<Record<string, unknown>>;
    narratives: Record<string, string>;
  }> = [
    {
      moduleKey: 'calk_identitas',
      summaryValues: { tahunSebelumnya: report.identitas.tahunSebelumnya },
      lineItems: [],
      narratives: {
        nomorSptjm: report.identitas.nomorSptjm.slice(0, 200),
        tanggalLaporan: report.identitas.tanggalLaporan.slice(0, 40),
        kotaPenetapan: report.identitas.kotaPenetapan.slice(0, 100),
        kataPengantar: report.identitas.kataPengantar.slice(0, 5000),
        pernyataanTanggungJawab: report.identitas.pernyataanTanggungJawab.slice(0, 5000),
        ringkasanNarasi: report.identitas.ringkasanNarasi.slice(0, 5000),
        pendekatanPenyusunan: report.identitas.pendekatanPenyusunan.slice(0, 5000),
        basisAkuntansi: report.identitas.basisAkuntansi.slice(0, 5000),
        dasarPengukuran: report.identitas.dasarPengukuran.slice(0, 5000),
        kebijakanAkuntansi: report.identitas.kebijakanAkuntansi.slice(0, 5000),
        ...(report.finalization
          ? {
              finalizationRole: report.finalization.role,
              finalizationNote: report.finalization.note.slice(0, 1000),
              finalizedAtIso: report.finalization.finalizedAtIso.slice(0, 40),
            }
          : {}),
      },
    },
    {
      moduleKey: 'calk_lra',
      summaryValues: {
        pnbpAnggaran: report.lra.pnbpAnggaran,
        pnbpRealisasi: report.lra.pnbpRealisasi,
        pnbpPrevRealisasi: report.lra.pnbpPrevRealisasi,
        pegawaiAnggaran: report.lra.pegawaiAnggaran,
        pegawaiRealisasi: report.lra.pegawaiRealisasi,
        pegawaiPrevRealisasi: report.lra.pegawaiPrevRealisasi,
        barangAnggaran: report.lra.barangAnggaran,
        barangRealisasi: report.lra.barangRealisasi,
        barangPrevRealisasi: report.lra.barangPrevRealisasi,
        modalAnggaran: report.lra.modalAnggaran,
        modalRealisasi: report.lra.modalRealisasi,
        modalPrevRealisasi: report.lra.modalPrevRealisasi,
        bansosAnggaran: report.lra.bansosAnggaran,
        bansosRealisasi: report.lra.bansosRealisasi,
        bansosPrevRealisasi: report.lra.bansosPrevRealisasi,
      },
      lineItems: [
        ...report.lra.revisiDipa.slice(0, 40).map((r) => ({ ...r, rowType: 'dipa' })),
        ...report.lra.prioritasNasional.slice(0, 40).map((r) => ({ ...r, rowType: 'ro' })),
      ],
      narratives: { catatanLra: report.lra.catatanLra.slice(0, 5000) },
    },
    {
      moduleKey: 'calk_neraca',
      summaryValues: { ...report.neraca.current },
      lineItems: [
        { rowType: 'previous', ...report.neraca.previous },
        ...report.neraca.daftarTanah.slice(0, 45).map((r) => ({ ...r, rowType: 'tanah' })),
        ...report.neraca.daftarUtang.slice(0, 45).map((r) => ({ ...r, rowType: 'utang' })),
      ],
      narratives: { catatanNeraca: report.neraca.catatanNeraca.slice(0, 5000) },
    },
    {
      moduleKey: 'calk_lo',
      summaryValues: { ...report.lo.current },
      lineItems: [
        { rowType: 'previous', ...report.lo.previous },
        ...report.lo.selisihBelanjaBeban.slice(0, 60).map((r) => ({ ...r, rowType: 'selisih' })),
      ],
      narratives: { catatanLo: report.lo.catatanLo.slice(0, 5000) },
    },
    {
      moduleKey: 'calk_lpe',
      summaryValues: {
        ekuitasAwal: report.lpe.ekuitasAwal,
        prevEkuitasAwal: report.lpe.prevEkuitasAwal,
        koreksiKebijakan: report.lpe.koreksiKebijakan,
        penyesuaianNilaiAset: report.lpe.penyesuaianNilaiAset,
        koreksiPersediaan: report.lpe.koreksiPersediaan,
        selisihRevaluasi: report.lpe.selisihRevaluasi,
        koreksiAsetNonRevaluasi: report.lpe.koreksiAsetNonRevaluasi,
        reklasifikasiLainnya: report.lpe.reklasifikasiLainnya,
        prevKoreksiTotal: report.lpe.prevKoreksiTotal,
        ddel: report.lpe.ddel,
        dkel: report.lpe.dkel,
        transferMasuk: report.lpe.transferMasuk,
        transferKeluar: report.lpe.transferKeluar,
        pengesahanHibah: report.lpe.pengesahanHibah,
        prevAntarEntitasTotal: report.lpe.prevAntarEntitasTotal,
      },
      lineItems: [],
      narratives: { catatanLpe: report.lpe.catatanLpe.slice(0, 5000) },
    },
    {
      moduleKey: 'calk_catatan',
      summaryValues: {
        bankGaransiNilai: report.catatanLain.bankGaransiNilai,
        rekeningBppJumlah: report.catatanLain.rekeningBppJumlah,
      },
      lineItems: report.catatanLain.penggunaanBbm.slice(0, 80).map((r) => ({ ...r })),
      narratives: {
        paguMinusCatatan: report.catatanLain.paguMinusCatatan.slice(0, 4000),
        transaksiGantungCatatan: report.catatanLain.transaksiGantungCatatan.slice(0, 4000),
        capaianOutputFungsi: report.catatanLain.capaianOutputFungsi.slice(0, 4000),
        halPentingLainnya: report.catatanLain.halPentingLainnya.slice(0, 4000),
      },
    },
    {
      moduleKey: 'bmn_ringkasan',
      summaryValues: {},
      lineItems: report.bmnRingkasan.slice(0, 80).map((r) => ({ ...r })),
      narratives: {},
    },
    {
      moduleKey: 'bmn_persediaan',
      summaryValues: {},
      lineItems: report.bmnPersediaan.slice(0, 80).map((r) => ({ ...r })),
      narratives: {},
    },
    {
      moduleKey: 'bmn_aset_tetap',
      summaryValues: {},
      lineItems: report.bmnAsetTetap.slice(0, 80).map((r) => ({ ...r })),
      narratives: {},
    },
    {
      moduleKey: 'bmn_lainnya',
      summaryValues: {
        kemitraanPihakKetiga: report.bmnLainnya.kemitraanPihakKetiga,
        asetTakBerwujudBruto: report.bmnLainnya.asetTakBerwujudBruto,
        akumulasiAmortisasiAtb: report.bmnLainnya.akumulasiAmortisasiAtb,
        asetDihentikanOperasionalBruto: report.bmnLainnya.asetDihentikanOperasionalBruto,
        akumulasiPenyusutanDihentikan: report.bmnLainnya.akumulasiPenyusutanDihentikan,
        unitDihentikan: report.bmnLainnya.unitDihentikan,
        ekstrakomptabelBruto: report.bmnLainnya.ekstrakomptabelBruto,
        akumulasiPenyusutanEkstra: report.bmnLainnya.akumulasiPenyusutanEkstra,
      },
      lineItems: [],
      narratives: { catatanAsetLainnya: report.bmnLainnya.catatanAsetLainnya.slice(0, 5000) },
    },
    {
      moduleKey: 'bmn_rekonsiliasi',
      summaryValues: {},
      lineItems: report.bmnRekonsiliasi.slice(0, 80).map((r) => ({ ...r })),
      narratives: {},
    },
    {
      moduleKey: 'bmn_psp',
      summaryValues: {
        pspSudahUnit: report.bmnPsp.pspSudahUnit,
        pspSudahNilai: report.bmnPsp.pspSudahNilai,
        pspBelumUnit: report.bmnPsp.pspBelumUnit,
        pspBelumNilai: report.bmnPsp.pspBelumNilai,
        penggunaanNilai: report.bmnPsp.penggunaanNilai,
        pemanfaatanNilai: report.bmnPsp.pemanfaatanNilai,
        pemindahtangananNilai: report.bmnPsp.pemindahtangananNilai,
        penghapusanNilai: report.bmnPsp.penghapusanNilai,
        bmnIdleNilai: report.bmnPsp.bmnIdleNilai,
        rusakBeratUnit: report.bmnPsp.rusakBeratUnit,
        rusakBeratNilai: report.bmnPsp.rusakBeratNilai,
        hilangUnit: report.bmnPsp.hilangUnit,
        temuanBpkImbNup: report.bmnPsp.temuanBpkImbNup,
      },
      lineItems: [],
      narratives: {
        catatanPsp: report.bmnPsp.catatanPsp.slice(0, 4000),
        tindakLanjutBpk: report.bmnPsp.tindakLanjutBpk.slice(0, 4000),
        permasalahanBmn: report.bmnPsp.permasalahanBmn.slice(0, 4000),
        langkahStrategis: report.bmnPsp.langkahStrategis.slice(0, 4000),
      },
    },
  ];
  return modules.map((m) => ({
    ...m,
    ownerId,
  }));
}

export async function saveSatkerToCloud(
  satker: SatkerProfile,
  uid: string,
  isNew: boolean,
): Promise<void> {
  const path = `satkerProfiles/${satker.id}`;
  try {
    const payload = {
      ownerId: uid,
      kodeSatker: satker.kodeSatker.slice(0, 32),
      namaSatker: satker.namaSatker.slice(0, 180),
      kementerian: satker.kementerian.slice(0, 180),
      unitEselon1: satker.unitEselon1.slice(0, 180),
      kodeWilayah: satker.kodeWilayah.slice(0, 40),
      alamat: satker.alamat.slice(0, 300),
      kota: satker.kota.slice(0, 80),
      email: satker.email.slice(0, 120),
      telepon: satker.telepon.slice(0, 50),
      kpaNama: satker.kpaNama.slice(0, 120),
      kpaNip: satker.kpaNip.slice(0, 40),
      ppkNama: satker.ppkNama.slice(0, 120),
      ppkNip: satker.ppkNip.slice(0, 40),
      bendaharaNama: satker.bendaharaNama.slice(0, 120),
      bendaharaNip: satker.bendaharaNip.slice(0, 40),
      operatorBmnNama: satker.operatorBmnNama.slice(0, 120),
      operatorBmnNip: satker.operatorBmnNip.slice(0, 40),
      jumlahPegawai: Math.max(0, Math.round(satker.jumlahPegawai)),
      updatedAt: serverTimestamp(),
      ...(isNew ? { createdAt: serverTimestamp() } : {}),
    };

    if (isNew) {
      await setDoc(doc(db, 'satkerProfiles', satker.id), payload);
    } else {
      await setDoc(doc(db, 'satkerProfiles', satker.id), payload, { merge: true });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveReportToCloud(
  report: ReportWorkspaceData,
  satker: SatkerProfile,
  uid: string,
  isNew: boolean,
): Promise<void> {
  const reportPath = `reportPeriods/${report.id}`;
  try {
    const progress = evaluateReportProgress(report, satker);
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

    const headerPayload = {
      ownerId: uid,
      satkerId: satker.id,
      periodType: report.periodType,
      periodValue: report.periodValue,
      fiscalYear: report.fiscalYear,
      title: report.title.slice(0, 180),
      status: report.status,
      overallProgress: progress.overallPercent,
      isBalanced: neracaSum.current.isBalanced && lpeSum.isReconciledWithNeraca,
      reconciledDiff: bmnSum.totalSelisihRekon,
      updatedAt: serverTimestamp(),
      ...(isNew ? { createdAt: serverTimestamp() } : {}),
    };

    const batch = writeBatch(db);
    const reportRef = doc(db, 'reportPeriods', report.id);
    if (isNew) {
      batch.set(reportRef, headerPayload);
    } else {
      batch.set(reportRef, headerPayload, { merge: true });
    }

    const packedModules = packReportModules(report, uid);
    for (const mod of packedModules) {
      const modRef = doc(db, 'reportPeriods', report.id, 'modules', mod.moduleKey);
      batch.set(modRef, {
        ownerId: uid,
        reportId: report.id,
        moduleKey: mod.moduleKey,
        summaryValues: mod.summaryValues,
        lineItems: mod.lineItems,
        narratives: mod.narratives,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, reportPath);
  }
}

export async function loadCloudWorkspace(uid: string): Promise<{
  satker: SatkerProfile | null;
  reports: ReportWorkspaceData[];
  existingSatkerIds: Set<string>;
  existingReportIds: Set<string>;
}> {
  let satker: SatkerProfile | null = null;
  const existingSatkerIds = new Set<string>();
  const existingReportIds = new Set<string>();

  try {
    const satkerSnap = await getDocs(
      query(collection(db, 'satkerProfiles'), where('ownerId', '==', uid), limit(10)),
    );
    satkerSnap.forEach((docSnap) => {
      existingSatkerIds.add(docSnap.id);
      if (!satker) {
        const d = docSnap.data();
        satker = {
          id: docSnap.id,
          ownerId: String(d.ownerId ?? uid),
          kodeSatker: String(d.kodeSatker ?? ''),
          namaSatker: String(d.namaSatker ?? ''),
          kementerian: String(d.kementerian ?? ''),
          unitEselon1: String(d.unitEselon1 ?? ''),
          kodeWilayah: String(d.kodeWilayah ?? ''),
          alamat: String(d.alamat ?? ''),
          kota: String(d.kota ?? ''),
          email: String(d.email ?? ''),
          telepon: String(d.telepon ?? ''),
          kpaNama: String(d.kpaNama ?? ''),
          kpaNip: String(d.kpaNip ?? ''),
          ppkNama: String(d.ppkNama ?? ''),
          ppkNip: String(d.ppkNip ?? ''),
          bendaharaNama: String(d.bendaharaNama ?? ''),
          bendaharaNip: String(d.bendaharaNip ?? ''),
          operatorBmnNama: String(d.operatorBmnNama ?? ''),
          operatorBmnNip: String(d.operatorBmnNip ?? ''),
          jumlahPegawai: Number(d.jumlahPegawai ?? 0),
        };
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'satkerProfiles');
  }

  const reports: ReportWorkspaceData[] = [];
  try {
    const reportSnap = await getDocs(
      query(collection(db, 'reportPeriods'), where('ownerId', '==', uid), limit(25)),
    );

    for (const rDoc of reportSnap.docs) {
      existingReportIds.add(rDoc.id);
      const header = rDoc.data();
      const baseSeed = createSeedReports(uid, String(header.satkerId ?? DEFAULT_SATKER_PROFILE.id))[0];
      const modsSnap = await getDocs(
        query(
          collection(db, 'reportPeriods', rDoc.id, 'modules'),
          where('ownerId', '==', uid),
          limit(20),
        ),
      );

      const rebuilt: ReportWorkspaceData = {
        ...structuredClone(baseSeed),
        id: rDoc.id,
        ownerId: uid,
        satkerId: String(header.satkerId ?? DEFAULT_SATKER_PROFILE.id),
        periodType: header.periodType,
        periodValue: Number(header.periodValue ?? 1),
        fiscalYear: Number(header.fiscalYear ?? 2026),
        title: String(header.title ?? ''),
        status: header.status ?? 'draft',
        updatedAtIso: new Date().toISOString(),
      };

      modsSnap.forEach((mDoc) => {
        const m = mDoc.data();
        const key = m.moduleKey as ModuleKey;
        const sv = (m.summaryValues ?? {}) as Record<string, number>;
        const li = (m.lineItems ?? []) as Array<Record<string, unknown>>;
        const nar = (m.narratives ?? {}) as Record<string, string>;

        if (key === 'calk_identitas') {
          rebuilt.identitas = {
            tahunSebelumnya: Number(sv.tahunSebelumnya ?? rebuilt.fiscalYear - 1),
            nomorSptjm: nar.nomorSptjm ?? '',
            tanggalLaporan: nar.tanggalLaporan ?? '',
            kotaPenetapan: nar.kotaPenetapan ?? 'Kota Contoh',
            kataPengantar: nar.kataPengantar ?? '',
            pernyataanTanggungJawab: nar.pernyataanTanggungJawab ?? '',
            ringkasanNarasi: nar.ringkasanNarasi ?? '',
            pendekatanPenyusunan: nar.pendekatanPenyusunan ?? '',
            basisAkuntansi: nar.basisAkuntansi ?? '',
            dasarPengukuran: nar.dasarPengukuran ?? '',
            kebijakanAkuntansi: nar.kebijakanAkuntansi ?? '',
          };
          if (
            nar.finalizationRole === 'Operator' ||
            nar.finalizationRole === 'PPK' ||
            nar.finalizationRole === 'KPA'
          ) {
            rebuilt.finalization = {
              role: nar.finalizationRole as FinalizationRole,
              note: nar.finalizationNote ?? '',
              finalizedAtIso: nar.finalizedAtIso ?? rebuilt.updatedAtIso,
            };
          }
        } else if (key === 'calk_lra') {
          rebuilt.lra = {
            pnbpAnggaran: Number(sv.pnbpAnggaran ?? 0),
            pnbpRealisasi: Number(sv.pnbpRealisasi ?? 0),
            pnbpPrevRealisasi: Number(sv.pnbpPrevRealisasi ?? 0),
            pegawaiAnggaran: Number(sv.pegawaiAnggaran ?? 0),
            pegawaiRealisasi: Number(sv.pegawaiRealisasi ?? 0),
            pegawaiPrevRealisasi: Number(sv.pegawaiPrevRealisasi ?? 0),
            barangAnggaran: Number(sv.barangAnggaran ?? 0),
            barangRealisasi: Number(sv.barangRealisasi ?? 0),
            barangPrevRealisasi: Number(sv.barangPrevRealisasi ?? 0),
            modalAnggaran: Number(sv.modalAnggaran ?? 0),
            modalRealisasi: Number(sv.modalRealisasi ?? 0),
            modalPrevRealisasi: Number(sv.modalPrevRealisasi ?? 0),
            bansosAnggaran: Number(sv.bansosAnggaran ?? 0),
            bansosRealisasi: Number(sv.bansosRealisasi ?? 0),
            bansosPrevRealisasi: Number(sv.bansosPrevRealisasi ?? 0),
            catatanLra: nar.catatanLra ?? '',
            revisiDipa: li.filter((x) => x.rowType === 'dipa') as unknown as DipaRevisionRow[],
            prioritasNasional: li.filter((x) => x.rowType === 'ro') as unknown as PrioritasRoRow[],
          };
        } else if (key === 'calk_neraca') {
          const prevItem = li.find((x) => x.rowType === 'previous') as unknown as NeracaValues | undefined;
          rebuilt.neraca = {
            current: sv as unknown as NeracaValues,
            previous: prevItem ?? rebuilt.neraca.previous,
            catatanNeraca: nar.catatanNeraca ?? '',
            daftarTanah: li.filter((x) => x.rowType === 'tanah') as unknown as TanahDetailRow[],
            daftarUtang: li.filter((x) => x.rowType === 'utang') as unknown as UtangDetailRow[],
          };
        } else if (key === 'calk_lo') {
          const prevItem = li.find((x) => x.rowType === 'previous') as unknown as typeof rebuilt.lo.previous | undefined;
          rebuilt.lo = {
            current: sv as unknown as typeof rebuilt.lo.current,
            previous: prevItem ?? rebuilt.lo.previous,
            catatanLo: nar.catatanLo ?? '',
            selisihBelanjaBeban: li.filter((x) => x.rowType === 'selisih') as unknown as SelisihBelanjaBebanRow[],
          };
        } else if (key === 'calk_lpe') {
          rebuilt.lpe = {
            ...(sv as unknown as Omit<typeof rebuilt.lpe, 'catatanLpe'>),
            catatanLpe: nar.catatanLpe ?? '',
          };
        } else if (key === 'calk_catatan') {
          rebuilt.catatanLain = {
            penggunaanBbm: li as unknown as BbmKapalRow[],
            paguMinusCatatan: nar.paguMinusCatatan ?? '',
            bankGaransiNilai: Number(sv.bankGaransiNilai ?? 0),
            rekeningBppJumlah: Number(sv.rekeningBppJumlah ?? 0),
            transaksiGantungCatatan: nar.transaksiGantungCatatan ?? '',
            capaianOutputFungsi: nar.capaianOutputFungsi ?? '',
            halPentingLainnya: nar.halPentingLainnya ?? '',
          };
        } else if (key === 'bmn_ringkasan') {
          rebuilt.bmnRingkasan = li as unknown as BmnRingkasanRow[];
        } else if (key === 'bmn_persediaan') {
          rebuilt.bmnPersediaan = li as unknown as BmnPersediaanMutasiRow[];
        } else if (key === 'bmn_aset_tetap') {
          rebuilt.bmnAsetTetap = li as unknown as BmnAsetTetapBidangRow[];
        } else if (key === 'bmn_lainnya') {
          rebuilt.bmnLainnya = {
            ...(sv as unknown as Omit<typeof rebuilt.bmnLainnya, 'catatanAsetLainnya'>),
            catatanAsetLainnya: nar.catatanAsetLainnya ?? '',
          };
        } else if (key === 'bmn_rekonsiliasi') {
          rebuilt.bmnRekonsiliasi = li as unknown as BmnRekonsiliasiRow[];
        } else if (key === 'bmn_psp') {
          rebuilt.bmnPsp = {
            ...(sv as unknown as Omit<
              typeof rebuilt.bmnPsp,
              'catatanPsp' | 'tindakLanjutBpk' | 'permasalahanBmn' | 'langkahStrategis'
            >),
            catatanPsp: nar.catatanPsp ?? '',
            tindakLanjutBpk: nar.tindakLanjutBpk ?? '',
            permasalahanBmn: nar.permasalahanBmn ?? '',
            langkahStrategis: nar.langkahStrategis ?? '',
          };
        }
      });

      reports.push(rebuilt);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reportPeriods');
  }

  return { satker, reports, existingSatkerIds, existingReportIds };
}
