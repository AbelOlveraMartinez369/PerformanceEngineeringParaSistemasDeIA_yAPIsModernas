// Importa fs para leer archivos del sistema
import fs from 'fs';
// Importa path para construir rutas de forma segura
import path from 'path';

// Función principal asíncrona
async function main(): Promise<void> {
  // Ruta absoluta al archivo de resultados
  const resultsFile = path.resolve('reports/deepseek-baseline.json');
  
  // VALIDACIÓN 1: Verifica que el archivo existe
  if (!fs.existsSync(resultsFile)) {
    console.error(`❌ No se encontró el archivo: ${resultsFile}`);
    console.error('💡 Solución: Ejecuta primero: k6 run --out json=reports/deepseek-baseline.json tests/k6/deepseek-baseline.js');
    process.exit(1);
  }

  // Lee el archivo completo y lo divide por líneas (k6 genera formato JSON Lines)
  const fileContent = fs.readFileSync(resultsFile, 'utf-8');
  const lines = fileContent.split('\n').filter(l => l.trim());
  
  // VALIDACIÓN 2: Verifica que el archivo no esté vacío
  if (lines.length === 0) {
    console.error(`❌ El archivo ${resultsFile} está vacío.`);
    console.error('💡 Solución: Vuelve a ejecutar la prueba de k6 con la salida JSON.');
    process.exit(1);
  }
  
  // VALIDACIÓN 3: Verifica que el contenido sea JSON Lines válido de k6
  let validLines = 0;
  let hasMetricDefinitions = false;
  let hasDataPoints = false;

  for (const line of lines) {
    try {
      const data = JSON.parse(line);
      validLines++;
      if (data.type === 'Metric' && data.metric) {
        hasMetricDefinitions = true;
      }
      if (data.type === 'Point' && data.metric) {
        hasDataPoints = true;
      }
    } catch (e) {
      console.warn(`⚠️ Línea inválida ignorada: ${line.substring(0, 50)}...`);
    }
  }

  console.log('📊 Análisis de Archivo de Resultados de k6\n');
  console.log('='.repeat(60));
  console.log(`✅ Archivo encontrado: ${resultsFile}`);
  console.log(`✅ Líneas JSON válidas procesadas: ${validLines}`);
  console.log(`✅ Definiciones de métricas encontradas: ${hasMetricDefinitions ? 'Sí' : 'No'}`);
  console.log(`✅ Puntos de datos (Data Points) encontrados: ${hasDataPoints ? 'Sí' : 'No'}`);
  console.log('\n' + '='.repeat(60));
  console.log('ℹ️ NOTA IMPORTANTE SOBRE EL FORMATO JSON DE K6:');
  console.log('El archivo .json de k6 contiene los "Data Points" crudos (formato JSON Lines)');
  console.log('para ser consumidos por herramientas de observabilidad como Grafana.');
  console.log('El resumen agregado (promedios, p95, máximos) que vimos en la terminal');
  console.log('NO se escribe en este archivo JSON, solo se imprime en la consola (stdout).');
  console.log('='.repeat(60));
  console.log('✅ Análisis de integridad del archivo completado con éxito');
}

// Ejecuta la función principal y captura cualquier error inesperado
main().catch((error) => {
  console.error('❌ Error inesperado:', error);
  process.exit(1);
});