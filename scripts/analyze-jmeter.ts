// Importa el módulo 'fs' para operaciones de sistema de archivos (lectura, existencia)
import fs from 'fs';
// Importa el módulo 'path' para construir rutas de archivos de forma segura entre SO (Windows/Mac/Linux)
import path from 'path';

/**
 * Función auxiliar para parsear una línea de CSV de forma segura.
 * Maneja correctamente los campos que están entre comillas y que podrían contener comas internas 
 * (ej: una URL como "http://api.com?a=1,2" no romperá el split).
 * @param line - La línea de texto del CSV a procesar.
 * @returns Un arreglo de strings con las columnas limpias.
 */
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      // Invierte el estado: si estamos dentro de comillas, salimos; si no, entramos.
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      // Solo dividimos por coma si NO estamos dentro de comillas
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  // Agrega la última columna procesada
  result.push(current.trim());
  return result;
}

/**
 * Función principal asíncrona que orquesta el análisis de los resultados de JMeter.
 */
async function main(): Promise<void> {
  // Construye la ruta absoluta al archivo CSV para evitar errores de directorio de trabajo
  const csvPath = path.resolve('tests/jmeter/jmeter-results.csv');
  
  // 1. VALIDACIÓN DE EXISTENCIA: Evita fallos catastróficos si el archivo no se generó
  if (!fs.existsSync(csvPath)) {
    console.error(`❌ No se encontró el archivo: ${csvPath}`);
    console.error('💡 Ejecuta primero: jmeter -n -t tests/jmeter/petclinic-spike.jmx -l tests/jmeter/jmeter-results.csv');
    process.exit(1);
  }

  // 2. LECTURA Y PREPARACIÓN DE DATOS
  const fileContent = fs.readFileSync(csvPath, 'utf-8');
  const lines = fileContent.trim().split('\n');
  
  // Separamos encabezados de datos
  const headers = parseCSVLine(lines[0]);
  const dataLines = lines.slice(1);
  
  if (dataLines.length === 0) {
    console.error('❌ El archivo CSV está vacío o solo contiene encabezados.');
    process.exit(1);
  }

  // 3. BÚSQUEDA DINÁMICA DE ÍNDICES (Clave para 0% errores)
  // En lugar de asumir que Latency es la 14, la buscamos por su nombre.
  const latencyIndex = headers.indexOf('Latency');
  const successIndex = headers.indexOf('success'); // JMeter usa 'success' en minúsculas por defecto

  if (latencyIndex === -1 || successIndex === -1) {
    console.error('❌ El archivo CSV no tiene el formato esperado. Faltan las columnas "Latency" o "success".');
    console.error(`Encabezados encontrados: ${headers.join(', ')}`);
    process.exit(1);
  }

  // 4. EXTRACCIÓN Y FILTRADO DE DATOS
  const latencies: number[] = [];
  let successCount = 0;
  let failCount = 0;

  for (const line of dataLines) {
    // Ignora líneas completamente vacías al final del archivo
    if (!line.trim()) continue;

    const columns = parseCSVLine(line);
    
    // Validación defensiva: aseguramos que la fila tenga al menos las columnas que vamos a leer
    if (columns.length > Math.max(latencyIndex, successIndex)) {
      // Usamos parseFloat por si JMeter decide usar decimales, y lo convertimos a entero para ms
      const latency = parseInt(columns[latencyIndex], 10);
      const success = columns[successIndex].trim().toLowerCase() === 'true';
      
      // Solo agregamos al cálculo si es un número válido (evita NaN en el array)
      if (!isNaN(latency)) {
        latencies.push(latency);
      }
      
      if (success) {
        successCount++;
      } else {
        failCount++;

      }
    }
  }

  // 5. VALIDACIÓN DE DATOS PROCESADOS (Evita división por cero)
  if (latencies.length === 0) {
    console.error('❌ No se pudieron extrair latencias válidas del archivo CSV.');
    process.exit(1);
  }

  // 6. CÁLCULOS ESTADÍSTICOS
  // Ordenamos el array de menor a mayor para poder calcular percentiles con precisión
  latencies.sort((a, b) => a - b);
  
  // El índice del percentil 95 es el 95% del total de elementos
  const p95Index = Math.floor(latencies.length * 0.95);
  const p95Latency = latencies[p95Index];
  
  // Calculamos el promedio sumando todos los elementos y dividiendo por la cantidad
  const avgLatency = latencies.reduce((sum, current) => sum + current, 0) / latencies.length;

  // 7. REPORTE VISUAL EN CONSOLA
  console.log('\n📊 Análisis de Resultados de JMeter');
  console.log('='.repeat(60));
  console.log(`📈 Total de peticiones procesadas: ${latencies.length}`);
  console.log(`✅ Exitosas: ${successCount} | ❌ Fallidas: ${failCount}`);
  console.log(`⏱️  Latencia Promedio (Avg): ${avgLatency.toFixed(2)} ms`);
  console.log(`⏱️  Latencia Percentil 95 (p95): ${p95Latency} ms`);
  console.log('='.repeat(60));

  // 8. VALIDACIÓN CONTRA EL SLA (Service Level Agreement)
  // Definimos el umbral máximo aceptable para el p95
  const SLA_P95 = 500; // 500 milisegundos

  if (p95Latency <= SLA_P95) {
    console.log(`✅ PASA: La latencia p95 (${p95Latency} ms) cumple con el SLA (< ${SLA_P95} ms)`);
    // Salida exitosa (código 0)
    process.exit(0);
  } else {
    console.log(`❌ FALLA: La latencia p95 (${p95Latency} ms) EXCEDE el SLA (< ${SLA_P95} ms)`);
    console.log('⚠️  El pipeline de CI/CD bloquearía este despliegue.');
    // Salida con error (código 1) para que GitHub Actions o Jenkins detecten el fallo
    process.exit(1);
  }
}

// 9. MANEJO DE ERRORES NO ESPERADOS (Red de seguridad final)
main().catch((error) => {
  console.error('❌ Error inesperado durante el análisis:', error);
  process.exit(1);
});