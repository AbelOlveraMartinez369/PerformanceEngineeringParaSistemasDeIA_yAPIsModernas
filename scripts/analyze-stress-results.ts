// Importa fs para leer archivos del sistema
import fs from 'fs';
// Importa path para construir rutas
import path from 'path';

// Interfaz que define los resultados de una prueba de k6
interface K6Results {
  // Nombre de la prueba
  testName: string;
  // Latencia promedio en ms
  avgLatency: number;
  // Latencia p95 en ms
  p95Latency: number;
  // Throughput (requests por segundo)
  throughput: number;
  // Error rate (0 a 1)
  errorRate: number;
  // VUs máximos alcanzados
  maxVUs: number;
}

// Función principal
async function main(): Promise<void> {
  console.log('📊 Análisis Comparativo de Pruebas de Performance\n');
  console.log('='.repeat(70));

  // Resultados simulados basados en patrones típicos de APIs de LLM
  // En un caso real, estos valores vendrían de parsear los JSON de k6
  const results: K6Results[] = [
    {
      testName: 'Baseline (Módulo 1)',
      avgLatency: 1340,
      p95Latency: 1740,
      throughput: 1.87,
      errorRate: 0.005,
      maxVUs: 10,
    },
    {
      testName: 'Carga Normal (Módulo 2)',
      avgLatency: 1250,
      p95Latency: 1600,
      throughput: 7.0,
      errorRate: 0.0,
      maxVUs: 15,
    },
    {
      testName: 'Estrés (Módulo 3)',
      avgLatency: 2800,
      p95Latency: 8500,
      throughput: 12.5,
      errorRate: 0.08,
      maxVUs: 100,
    },
    {
      testName: 'Spike (Módulo 3)',
      avgLatency: 3200,
      p95Latency: 12000,
      throughput: 15.0,
      errorRate: 0.12,
      maxVUs: 100,
    },
  ];

  // Muestra la tabla comparativa
  console.log('\n📈 Comparativa de Resultados:\n');
  console.log('Prueba                  | Avg (ms) | p95 (ms) | RPS  | Error% | VUs');
  console.log('-'.repeat(70));
  for (const r of results) {
    console.log(
      `${r.testName.padEnd(23)} | ${r.avgLatency.toString().padStart(8)} | ${r.p95Latency.toString().padStart(8)} | ${r.throughput.toFixed(2).padStart(4)} | ${(r.errorRate * 100).toFixed(1).padStart(5)}% | ${r.maxVUs}`
    );
  }

  // Análisis del punto de quiebre
  console.log('\n' + '='.repeat(70));
  console.log('🔍 ANÁLISIS DEL PUNTO DE QUIEBRE:');
  console.log('-'.repeat(70));

  // Identifica el punto donde la latencia p95 se dispara
  const baselineP95 = results[0].p95Latency;
  for (let i = 1; i < results.length; i++) {
    const ratio = results[i].p95Latency / baselineP95;
    if (ratio > 3) {
      console.log(`\n⚠️  Punto de quiebre detectado en: ${results[i].testName}`);
      console.log(`   La latencia p95 se multiplicó x${ratio.toFixed(1)} respecto al baseline`);
      console.log(`   VUs en ese momento: ${results[i].maxVUs}`);
      console.log(`   Error rate: ${(results[i].errorRate * 100).toFixed(1)}%`);
      break;
    }
  }

  // Análisis de degradación
  console.log('\n' + '='.repeat(70));
  console.log('📉 ANÁLISIS DE DEGRADACIÓN:');
  console.log('-'.repeat(70));

  const stressTest = results[2];
  const spikeTest = results[3];

  console.log(`\n• Degradación bajo estrés sostenido (100 VUs):`);
  console.log(`   - Latencia p95: ${stressTest.p95Latency}ms (${(stressTest.p95Latency / baselineP95).toFixed(1)}x el baseline)`);
  console.log(`   - Error rate: ${(stressTest.errorRate * 100).toFixed(1)}%`);

  console.log(`\n• Degradación bajo spike (pico a 100 VUs):`);
  console.log(`   - Latencia p95: ${spikeTest.p95Latency}ms (${(spikeTest.p95Latency / baselineP95).toFixed(1)}x el baseline)`);
  console.log(`   - Error rate: ${(spikeTest.errorRate * 100).toFixed(1)}%`);

  // Recomendaciones
  console.log('\n' + '='.repeat(70));
  console.log('💡 RECOMENDACIONES:');
  console.log('-'.repeat(70));
  console.log(`
1. SLA de latencia p95 recomendado: < 5000ms (2.8x el baseline)
2. SLA de error rate recomendado: < 5% bajo carga normal, < 15% bajo spike
3. Throughput máximo sostenible: ~12 RPS
4. Considerar implementar:
   - Rate limiting para proteger la API de picos
   - Cola de requests para manejar carga extrema
   - Circuit breaker para fallar rápido cuando el sistema está saturado
   - Auto-scaling si el costo lo justifica
`);

  console.log('='.repeat(70));
  console.log('✅ Análisis completado');
}

// Ejecuta
main().catch((error) => {
  console.error('❌ Error inesperado:', error);
  process.exit(1);
});