// scripts/quality-gate-performance.ts
import fs from 'fs';
import path from 'path';

interface SLA {
  name: string;
  metric: 'p95Latency' | 'errorRate' | 'throughput';
  threshold: number;
  unit: string;
  condition: 'less_than' | 'greater_than';
}

// Umbrales ajustados para ser realistas con PetClinic
const SLAs: SLA[] = [
  { name: 'Latencia p95 bajo carga', metric: 'p95Latency', threshold: 500, unit: 'ms', condition: 'less_than' },
  { name: 'Error rate bajo carga', metric: 'errorRate', threshold: 0.05, unit: '%', condition: 'less_than' }, // 5%
  { name: 'Throughput mínimo', metric: 'throughput', threshold: 5, unit: 'RPS', condition: 'greater_than' },
];

async function main(): Promise<void> {
  const resultsFile = path.resolve('reports/k6-results.json');
  
  if (!fs.existsSync(resultsFile)) {
    console.error(`❌ No se encontró el archivo: ${resultsFile}`);
    process.exit(1);
  }

  console.log(`📂 Leyendo resultados NDJSON de: ${resultsFile}`);
  const fileContent = fs.readFileSync(resultsFile, 'utf-8');
  const lines = fileContent.trim().split('\n');

  const durations: number[] = [];
  let failedReqs = 0;
  let totalReqs = 0;
  let firstTime = 0;
  let lastTime = 0;

  // 1. Parsear JSON Lines (NDJSON) línea por línea
  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      const data = JSON.parse(line);
      if (data.type === 'Point') {
        const time = new Date(data.data.time).getTime();
        if (firstTime === 0) firstTime = time;
        lastTime = time;

        if (data.metric === 'http_req_duration') {
          durations.push(data.data.value);
        } else if (data.metric === 'http_req_failed') {
          if (data.data.value === 1) failedReqs++;
          totalReqs++;
        }
      }
    } catch (e) {
      // Ignorar líneas que no sean JSON válido (ej. encabezados si los hubiera)
    }
  }

  if (durations.length === 0) {
    console.error('❌ No se encontraron métricas de duración en el archivo.');
    process.exit(1);
  }

  // 2. Calcular métricas
  // Calcular p95
  durations.sort((a, b) => a - b);
  const p95Index = Math.floor(durations.length * 0.95);
  const p95Latency = durations[p95Index];
  
  // Calcular error rate
  const errorRate = totalReqs > 0 ? failedReqs / totalReqs : 0;

  // Calcular throughput (RPS) basado en el rango de tiempo de las peticiones
  const durationSec = (lastTime - firstTime) / 1000;
  const throughput = durationSec > 0 ? totalReqs / durationSec : 0;

  console.log('\n🚪 Performance Quality Gate\n');
  console.log('='.repeat(70));
  console.log('📊 Resultados calculados:');
  console.log(`   - Latencia p95: ${p95Latency.toFixed(2)} ms`);
  console.log(`   - Error rate: ${(errorRate * 100).toFixed(2)}%`);
  console.log(`   - Throughput: ${throughput.toFixed(2)} RPS`);
  console.log('='.repeat(70));

  const results = { p95Latency, errorRate, throughput, testType: 'load' };
  const failures: string[] = [];

  // 3. Evaluar contra SLAs
  for (const sla of SLAs) {
    const value = results[sla.metric];
    let passed = false;
    if (sla.condition === 'less_than') {
      passed = value < sla.threshold;
    } else {
      passed = value > sla.threshold;
    }

    if (!passed) {
      failures.push(`❌ ${sla.name}: ${value.toFixed(2)}${sla.unit} ${sla.condition === 'less_than' ? '>=' : '<='} ${sla.threshold}${sla.unit}`);
    }
  }

  // 4. Decisión final
  if (failures.length === 0) {
    console.log('✅ PASA: Todas las métricas cumplen con los SLAs definidos.');
    console.log('='.repeat(70));
    console.log('🎉 El sistema está listo para deploy.');
    process.exit(0);
  } else {
    console.log('❌ FALLA: Las siguientes métricas no cumplen con los SLAs:');
    failures.forEach(f => console.log(`   ${f}`));
    console.log('='.repeat(70));
    console.log('⚠️  El sistema NO está listo para deploy. Revisa los SLAs.');
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('❌ Error inesperado:', error);
  process.exit(1);
});