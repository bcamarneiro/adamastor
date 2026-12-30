import { readFile } from 'node:fs/promises';
import { CURRENT_LEGISLATURE } from 'shared';
import { FEATURES, SNAPSHOT_PATH } from '../config.js';
import { fetchAllAttendance } from '../scrapers/attendance.js';
import { updateLegislatureFromDetection, validateLegislature } from '../services/legislature.js';
import { pipelineResult, runStep } from '../utils/pipeline-result.js';
import { countInterventions, distributeInterventionsToDeputies } from './activities.js';
import { loadAgendaSnapshotFile, transformAgenda } from './agenda.js';
import { transformAttendance } from './attendance.js';
import { transformBiographies } from './biography.js';
import { transformDecreeSteps } from './decree-steps.js';
import { ensureDeputyStats, syncDeputyExtendedInfo, transformDeputies } from './deputies/index.js';
import { transformDiplomas } from './diplomas.js';
import { loadDiplomasFile } from './diplomas-helpers.js';
import { transformDistricts } from './districts.js';
import { transformInitiatives, upsertPartyVotes } from './initiatives.js';
import { transformDeputyInterests } from './interests.js';
import { loadOptionalRegistoBiografico } from './interests-helpers.js';
import { detectLegislatureFromData } from './legislature-detection.js';
import { transformParties } from './parties.js';
import { transformPetitions } from './petitions.js';
import { stripBom } from './petitions-helpers.js';
import { transformGovernmentQuestions } from './questions.js';
import { parseJsonWithBom } from './questions-helpers.js';
import {
  recalculateAllStats,
  updateDeputyInterventionCounts,
  updateDeputyProposalCounts,
  updateDeputyQuestionCounts,
  updatePartyVoteStats,
} from './stats.js';
import { transformThemes } from './themes.js';

export async function runTransformPipeline(snapshotTs: string): Promise<number> {
  const snapshotPath = `${SNAPSHOT_PATH}/${snapshotTs}`;
  const pipelineStart = Date.now();

  console.log('═══════════════════════════════════════════════════════════');
  console.log('           TRANSFORM PIPELINE - Parliament Data');
  console.log('═══════════════════════════════════════════════════════════');
  console.log(`📁 Snapshot: ${snapshotPath}\n`);

  // Load data files (can be parallelized)
  console.log('📂 Loading data files...\n');
  const loadStart = Date.now();

  const [infoBase, iniciativas, atividades, requerimentos, peticoes, registoBiografico] =
    await Promise.all([
      readFile(`${snapshotPath}/informacao_base.json`, 'utf8').then(JSON.parse),
      readFile(`${snapshotPath}/iniciativas.json`, 'utf8').then(JSON.parse),
      readFile(`${snapshotPath}/atividades.json`, 'utf8').then(JSON.parse),
      readFile(`${snapshotPath}/requerimentos.json`, 'utf8')
        .then((text) => parseJsonWithBom<unknown[]>(text))
        .catch(() => null),
      readFile(`${snapshotPath}/peticoes.json`, 'utf8')
        .then((text) => JSON.parse(stripBom(text)))
        .catch(() => null),
      loadOptionalRegistoBiografico(`${snapshotPath}/registo_biografico.json`),
    ]);

  console.log(
    `  informacao_base: ${infoBase.Deputados.length} deputados, ${infoBase.GruposParlamentares.length} parties, ${infoBase.CirculosEleitorais.length} districts`
  );
  console.log(`  iniciativas: ${iniciativas.length} initiatives`);
  console.log(`  atividades: ${atividades.Debates?.length || 0} debates`);
  console.log(
    `  requerimentos: ${Array.isArray(requerimentos) ? `${requerimentos.length} records` : 'not present in snapshot'}`
  );
  if (Array.isArray(peticoes)) {
    console.log(`  peticoes: ${peticoes.length} petitions`);
  }
  console.log(
    `  registo_biografico: ${registoBiografico ? `${registoBiografico.length} records` : 'not present in snapshot'}`
  );
  console.log(`  ⏱️  Files loaded in ${((Date.now() - loadStart) / 1000).toFixed(1)}s\n`);

  // ═══════════════════════════════════════════════════════════════════════════
  // LEGISLATURE AUTO-DETECTION (if feature flag enabled)
  // ═══════════════════════════════════════════════════════════════════════════
  let detectedLegislature = CURRENT_LEGISLATURE;
  if (FEATURES.legislatureAutoDetect) {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('LEGISLATURE AUTO-DETECTION');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    try {
      const detected = detectLegislatureFromData(infoBase);
      detectedLegislature = detected.number;
      const validation = validateLegislature(detected);

      console.log(`  📊 Detected legislature: ${detected.number} (${detected.roman})`);
      console.log(`  📍 Source: ${detected.source}`);
      console.log(`  ✅ Matches constant: ${detected.matchesConstant ? 'Yes' : 'No'}`);

      if (validation.warnings.length > 0) {
        console.log('  ⚠️  Warnings:');
        for (const warning of validation.warnings) {
          console.log(`     - ${warning}`);
        }
      }

      // Store in database
      const updateResult = await updateLegislatureFromDetection(detected);
      if (updateResult.success) {
        console.log('  💾 Stored in database config table\n');
      } else {
        console.log(`  ⚠️  Failed to store in database: ${updateResult.error}\n`);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.log(`  ⚠️  Legislature detection failed: ${errorMessage}`);
      console.log('  🔄 Falling back to constant value\n');
    }
  } else {
    console.log('  ⊘ Legislature auto-detection disabled (LEGISLATURE_AUTO_DETECT=false)\n');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE 1: Foundation data (parties + districts run in parallel)
  // ═══════════════════════════════════════════════════════════════════════════
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('PHASE 1: FOUNDATION (Parties + Districts in parallel)');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  const phase1Start = Date.now();

  const [partyMap, districtMap] = await Promise.all([
    transformParties(infoBase.GruposParlamentares),
    transformDistricts(infoBase.CirculosEleitorais),
  ]);

  console.log(`  ⏱️  Phase 1 completed in ${((Date.now() - phase1Start) / 1000).toFixed(1)}s\n`);

  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE 2: Deputies (depends on parties & districts)
  // ═══════════════════════════════════════════════════════════════════════════
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('PHASE 2: DEPUTIES');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  const phase2Start = Date.now();

  const deputyMaps = await transformDeputies(infoBase.Deputados, partyMap, districtMap);

  // Ensure deputy_stats records exist
  await ensureDeputyStats(deputyMaps.byDepId);

  // Sync extended deputy info (roles, party history, status history)
  await syncDeputyExtendedInfo(infoBase.Deputados, deputyMaps.byDepId, partyMap);

  console.log(`  ⏱️  Phase 2 completed in ${((Date.now() - phase2Start) / 1000).toFixed(1)}s\n`);

  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE 3: Data transforms + scraping (all independent, run in parallel)
  // ═══════════════════════════════════════════════════════════════════════════
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('PHASE 3: DATA TRANSFORMS + SCRAPING (in parallel)');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  const phase3Start = Date.now();

  // Variables to capture results from parallel tasks
  let authorCounts: Map<string, number> = new Map();
  let questionCounts: Map<string, number> = new Map();
  let interventionsByDeputy: Map<string, number> = new Map();

  const phase3Results = await Promise.allSettled([
    // Task 1: Initiatives & Votes
    (async () => {
      console.log('  📋 Starting initiatives transform...');
      const result = await transformInitiatives(
        iniciativas,
        deputyMaps.byCadastroId,
        detectedLegislature
      );
      await upsertPartyVotes(result.partyVotes);
      authorCounts = result.authorCounts;
      questionCounts = result.questionCounts;
      console.log('  ✅ Initiatives complete');
      return result;
    })(),

    // Task 2: Activities (interventions)
    (async () => {
      console.log('  🎤 Starting activities transform...');
      const interventionsByParty = await countInterventions(atividades, partyMap);
      interventionsByDeputy = await distributeInterventionsToDeputies(
        interventionsByParty,
        partyMap
      );
      console.log('  ✅ Activities complete');
      return interventionsByDeputy;
    })(),

    // Task 3: Plenary Attendance (I/O-bound scraping with incremental support)
    runStep(
      'Plenary Attendance',
      async () => {
        console.log('  📊 Starting attendance scraping (incremental)...');
        const { meetings, attendance, skipped } = await fetchAllAttendance();
        await transformAttendance(meetings, attendance);
        console.log(`  ✅ Attendance complete (${skipped} meetings skipped)`);
        return { processed: attendance.length, failed: 0 };
      },
      { critical: false }
    ),

    // Task 4: Deputy Biographies (I/O-bound scraping with TTL)
    runStep(
      'Deputy Biographies',
      async () => {
        console.log('  📝 Starting biography scraping (TTL-filtered)...');
        const result = await transformBiographies();
        console.log(
          `  ✅ Biographies complete (${result.scraped} scraped, ${result.skipped} skipped)`
        );
        return { processed: result.scraped, failed: 0 };
      },
      { critical: false }
    ),

    // Task 5: Parliamentary Agenda (idempotent sync; reports corrupt JSON instead of swallowing)
    runStep(
      'Parliamentary Agenda',
      async () => {
        const loaded = await loadAgendaSnapshotFile(`${snapshotPath}/agenda.json`);
        if (loaded.status === 'missing') {
          console.log('  ⊘ No agenda.json in snapshot, skipping agenda transform');
          return { processed: 0, failed: 0 };
        }
        const result = await transformAgenda(loaded.data);
        return {
          processed: result.processed,
          failed: result.failed,
          errors: result.errors,
        };
      },
      { critical: false }
    ),

    // Task 6: Government Questions (Perguntas ao Governo)
    runStep(
      'Government Questions',
      async () => {
        if (!requerimentos) {
          console.log('  ⊘ Skipping government questions (requerimentos.json absent in snapshot)');
          return { processed: 0, failed: 0 };
        }
        console.log('  ❓ Starting government questions transform...');
        const result = await transformGovernmentQuestions(requerimentos, deputyMaps.byCadastroId);
        return { processed: result.questionsUpserted, failed: result.failedBatches };
      },
      { critical: false }
    ),

    // Task 7: Petitions (when present in snapshot)
    ...(Array.isArray(peticoes)
      ? [
          runStep(
            'Petitions',
            async () => {
              console.log('  📜 Starting petitions transform...');
              const result = await transformPetitions(peticoes);
              console.log(
                `  ✅ Petitions complete (${result.petitionMap.size} petitions, ${result.stepsUpserted} committee steps)`
              );
              return { processed: result.petitionMap.size, failed: 0 };
            },
            { critical: false }
          ),
        ]
      : []),

    // Task 8: Approved Diplomas (ENOENT skips, corrupt file reports error)
    runStep(
      'Approved Diplomas',
      async () => {
        const diplomasRaw = await loadDiplomasFile(`${snapshotPath}/diplomas.json`);
        if (diplomasRaw === null) {
          console.log('  ⊘ Diplomas file not found in snapshot, skipping');
          return { processed: 0, failed: 0 };
        }
        console.log(`  📜 Starting diplomas transform (${diplomasRaw.length} records)...`);
        const result = await transformDiplomas(diplomasRaw);
        return { processed: result.upsertedDiplomas, failed: result.failedBatches };
      },
      { critical: false }
    ),

    // Task 10: Themes (published rule: official committee or ministry first, title keywords second).
    // Writes only `theme_items`, keyed by Parliament ids, so it does not wait for the other tasks.
    runStep(
      'Themes',
      async () => {
        const [diplomasRaw, agenda] = await Promise.all([
          loadDiplomasFile(`${snapshotPath}/diplomas.json`),
          loadAgendaSnapshotFile(`${snapshotPath}/agenda.json`),
        ]);
        const result = await transformThemes({
          initiatives: iniciativas,
          petitions: peticoes,
          questions: requerimentos,
          diplomas: diplomasRaw,
          agenda: agenda.status === 'missing' ? null : agenda.data,
          legislature: detectedLegislature,
        });
        return { processed: result.upserted, failed: result.failedBatches };
      },
      { critical: false }
    ),

    // Task 8b: What happened to each decree after approval (from initiative events;
    // the diplomas file only supplies each decree's number and title)
    runStep(
      'Decree Steps',
      async () => {
        const diplomasRaw = await loadDiplomasFile(`${snapshotPath}/diplomas.json`);
        if (diplomasRaw === null) {
          console.log('  ⊘ Diplomas file not found in snapshot, skipping decree steps');
          return { processed: 0, failed: 0 };
        }
        const result = await transformDecreeSteps(iniciativas, diplomasRaw, detectedLegislature);
        return { processed: result.upserted, failed: result.failedBatches };
      },
      { critical: false }
    ),

    // Task 9: Declared Positions & Parliamentary Organs (Registo Biográfico open data)
    runStep(
      'Deputy Interests',
      async () => {
        if (!registoBiografico) {
          console.log('  ⊘ Skipping deputy interests (registo_biografico.json not in snapshot)');
          return { processed: 0, failed: 0 };
        }
        const result = await transformDeputyInterests(registoBiografico, deputyMaps.byCadastroId, {
          legislature: detectedLegislature,
        });
        return { processed: result.matchedDeputies, failed: result.failed };
      },
      { critical: false }
    ),
  ]);

  // Check for any failures in Phase 3
  for (const result of phase3Results) {
    if (result.status === 'rejected') {
      console.error('  ⚠️ Phase 3 task failed:', result.reason);
    }
  }

  console.log(`\n  ⏱️  Phase 3 completed in ${((Date.now() - phase3Start) / 1000).toFixed(1)}s\n`);

  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE 4: Statistics (depends on everything above)
  // ═══════════════════════════════════════════════════════════════════════════
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('PHASE 4: UPDATE STATISTICS');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  const phase4Start = Date.now();

  // Update proposal counts
  await updateDeputyProposalCounts(authorCounts);

  // Update intervention counts
  await updateDeputyInterventionCounts(interventionsByDeputy);

  // Update question counts
  await updateDeputyQuestionCounts(questionCounts);

  // Update party vote stats
  await updatePartyVoteStats(partyMap);

  // Recalculate work scores and rankings
  await runStep(
    'Recalculate Stats',
    async () => {
      await recalculateAllStats();
      return { processed: 1, failed: 0 };
    },
    { critical: true }
  );

  console.log(`  ⏱️  Phase 4 completed in ${((Date.now() - phase4Start) / 1000).toFixed(1)}s\n`);

  // Print summary and timing
  const totalTime = ((Date.now() - pipelineStart) / 1000).toFixed(1);
  console.log('═══════════════════════════════════════════════════════════');
  console.log(`⏱️  TOTAL PIPELINE TIME: ${totalTime}s`);
  console.log('═══════════════════════════════════════════════════════════\n');

  pipelineResult.printSummary();
  return pipelineResult.getExitCode();
}

// CLI entry point
if (import.meta.main) {
  const snapshotTs = process.argv[2];
  if (!snapshotTs) {
    console.error('Usage: bun run src/transform/index.ts <snapshot-timestamp>');
    console.error('Example: bun run src/transform/index.ts 2025-12-24T18-39-03Z');
    process.exit(1);
  }

  runTransformPipeline(snapshotTs)
    .then((exitCode) => {
      process.exit(exitCode);
    })
    .catch((err) => {
      console.error('Transform failed:', err);
      process.exit(1);
    });
}
