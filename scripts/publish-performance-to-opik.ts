// Importa el cliente de Opik desde el SDK
import { Opik } from 'opik';

// Interfaz que define la estructura de los resultados de performance
interface PerformanceMetrics {
  scriptName: string;
  vus: number;
  p95LatencyMs: number;
  errorRatePercent: number;
  throughputRps: number;
  model: string;
  environment: string;
}

// Función principal que publica los datos en Opik
async function publishToOpik(metrics: PerformanceMetrics): Promise<void> {
  console.log('🚀 Iniciando publicación de métricas en Opik...');

  // Inicializa el cliente de Opik
  // Al correr en local, se conecta automáticamente a http://localhost:5173/api
  const opik = new Opik({
    projectName: 'performance-engineering',
  });

  // Crea un Trace que representa una ejecución completa de la prueba
  const trace = opik.trace({
    name: 'k6-performance-test-execution',
    // Datos de entrada: qué se probó
    input: {
      script: metrics.scriptName,
      virtual_users: metrics.vus,
    },
    // Datos de salida: los resultados cuantitativos de la prueba
    output: {
      p95_latency_ms: metrics.p95LatencyMs,
      error_rate_percent: metrics.errorRatePercent,
      throughput_rps: metrics.throughputRps,
    },
    // Metadatos para filtrar y agrupar en el dashboard
    metadata: {
      model: metrics.model,
      environment: metrics.environment,
      test_type: 'stress',
    },
  });

  // Finaliza el trace (calcula la duración automáticamente)
  trace.end();

  // Fuerza el envío de los datos a Opik antes de que el script termine
  await opik.flush();
  
  console.log('✅ Métricas publicadas exitosamente en Opik.');
  console.log('🔗 Abre http://localhost:5173 para ver el dashboard.');
}

// Datos reales obtenidos de la prueba de estrés del Módulo 3
const module3StressResults: PerformanceMetrics = {
  scriptName: 'deepseek-stress.js',
  vus: 100,
  p95LatencyMs: 1580,      // 1.58s
  errorRatePercent: 13.98, // 13.98%
  throughputRps: 27.2,     // 27.2 RPS
  model: 'deepseek-chat',
  environment: 'local',
};

// Ejecuta la función
publishToOpik(module3StressResults).catch((error) => {
  console.error('❌ Error al publicar en Opik:', error);
  process.exit(1);
});
