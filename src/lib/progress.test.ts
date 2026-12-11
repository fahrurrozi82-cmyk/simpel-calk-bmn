import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateReportProgress } from './progress.ts';
import { createBlankReportWorkspace, createSeedReports, DEFAULT_SATKER_PROFILE } from './seedData.ts';

test('Semester I 2026 seed achieves 100% progress with zero validation errors', () => {
  const [sem1] = createSeedReports();
  const result = evaluateReportProgress(sem1, DEFAULT_SATKER_PROFILE);

  assert.equal(result.overallPercent, 100);
  assert.equal(result.calkPercent, 100);
  assert.equal(result.bmnPercent, 100);
  assert.equal(result.completedModules, 12);
  assert.equal(result.isReadyToExport, true);
  assert.equal(result.validationAlerts.length, 0);
});

test('Triwulan III 2026 seed surfaces expected missing narration & BMN reconciliation alerts', () => {
  const [, tw3] = createSeedReports();
  const result = evaluateReportProgress(tw3, DEFAULT_SATKER_PROFILE);

  assert.ok(result.overallPercent < 100);
  assert.equal(result.isReadyToExport, false);
  assert.ok(result.validationAlerts.some((a) => a.id === 'bmn-rekon-mismatch'));
  assert.ok(result.validationAlerts.some((a) => a.id === 'lpe-neraca-mismatch'));
});

test('Blank report starts at low completion and detects unbalanced state once Aset > 0 without Ekuitas', () => {
  const blank = createBlankReportWorkspace({
    id: 'test-blank',
    ownerId: 'u1',
    satkerId: DEFAULT_SATKER_PROFILE.id,
    periodType: 'bulanan',
    periodValue: 5,
    fiscalYear: 2026,
  });

  const initialProgress = evaluateReportProgress(blank, DEFAULT_SATKER_PROFILE);
  assert.ok(initialProgress.overallPercent < 25);

  blank.neraca.current.tanah = 1_000_000_000;
  const unbalancedProgress = evaluateReportProgress(blank, DEFAULT_SATKER_PROFILE);
  assert.equal(unbalancedProgress.isNeracaBalanced, false);
  assert.ok(unbalancedProgress.validationAlerts.some((a) => a.id === 'neraca-unbalanced'));
});

test('Default Satker profile and seed reports use sterilized generic institutional values', () => {
  assert.equal(DEFAULT_SATKER_PROFILE.kodeSatker, '000000');
  assert.equal(DEFAULT_SATKER_PROFILE.namaSatker, 'Satuan Kerja');
  assert.equal(DEFAULT_SATKER_PROFILE.kementerian, 'Kementerian/Lembaga Contoh');

  const serializedSeed = JSON.stringify({
    satker: DEFAULT_SATKER_PROFILE,
    reports: createSeedReports(),
  });
  assert.equal(/psdkp|batam|325156|kelautan|perikanan/i.test(serializedSeed), false);
});

