// Importa los módulos necesarios de k6
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';
import { SharedArray } from 'k6/data';

// Métricas personalizadas para monitoreo fino
const apiLatency = new Trend('api_latency_ms', true);
const errorRate = new Rate('custom_error_rate');

// Carga de datos compartida: Simula una base de datos de IDs de owners a consultar.
// SharedArray es CRÍTICO en k6 para no duplicar la memoria por cada VU.
const ownerIds = new SharedArray('owner IDs', function () {
  // En un caso real, esto podría venir de un CSV o JSON externo.
  // PetClinic viene con datos por defecto (IDs del 1 al 10 aprox).
  return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
});

// CONFIGURACIÓN DEL ESCENARIO DE CARGA
export const options = {
  stages: [
    { duration: '20s', target: 5 },  // Calentamiento: 5 VUs
    { duration: '40s', target: 50 },  // Carga normal: 15 VUs
    { duration: '20s', target: 5 },   // Enfriamiento: bajamos a 5 VUs
  ],
    thresholds: {
    // Ajustamos el SLA a 1000ms (1 segundo) para el p95, 
    // que es más realista para consultas a BD en entornos compartidos
    'api_latency_ms': ['p(95)<1000'], 
    'custom_error_rate': ['rate<0.01'],
    'http_req_duration': ['p(95)<1000'],
  },
};

// URL base de la API (ajustada al contenedor de Docker)
const BASE_URL = 'http://localhost:9966/petclinic/api';

export default function () {
  // 1. Selecciona un ID de owner aleatorio del SharedArray
  const randomId = ownerIds[Math.floor(Math.random() * ownerIds.length)];
  const url = `${BASE_URL}/owners/${randomId}`;

  // 2. Marca el tiempo de inicio para la métrica custom
  const startTime = Date.now();

  // 3. Ejecuta la petición GET
  const res = http.get(url, {
    headers: {
      'Accept': 'application/json',
    },
    // Timeout de 5 segundos para evitar VUs colgados
    timeout: '5s', 
  });

  // 4. Registra la latencia en la métrica custom
  apiLatency.add(Date.now() - startTime);

  // 5. Validaciones (Checks)
  const success = check(res, {
    'status es 200': (r) => r.status === 200,
    'respuesta es JSON válido': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.id === randomId; // Verifica que el ID devuelto coincide con el solicitado
      } catch {
        return false;
      }
    },
  });

  // 6. Registra el error custom si falla alguna validación
  if (!success) {
    errorRate.add(1);
  } else {
    errorRate.add(0);
  }

  // 7. Simula el tiempo de pensamiento del usuario (Think Time)
  // Un usuario no hace 100 peticiones por segundo, espera entre 0.5 y 1.5 segundos
  sleep(Math.random() * 1 + 0.5);
}
