// Importa el módulo http de k6 para hacer peticiones HTTP
import http from 'k6/http';
// Importa check para validar respuestas y sleep para simular comportamiento
import { check, sleep } from 'k6';
// Importa Trend y Rate para métricas personalizadas
import { Trend, Rate } from 'k6/metrics';

// Métrica custom para medir el Time To First Token (TTFT)
const ttft = new Trend('ttft_ms', true);

// Métrica custom para el error rate de negocio
const customErrors = new Rate('custom_errors');

// CONFIGURACIÓN DEL TEST DE ESTRÉS
export const options = {
  // Escenario de estrés: ramp-up agresivo sin límite superior claro
  // El objetivo es encontrar cuándo el sistema colapsa
  stages: [
    { duration: '30s', target: 10 },   // Calentamiento: 10 VUs
    { duration: '1m', target: 30 },    // Subida: 30 VUs
    { duration: '1m', target: 50 },    // Subida: 50 VUs
    { duration: '1m', target: 80 },    // Subida: 80 VUs
    { duration: '1m', target: 100 },   // Carga alta: 100 VUs
    { duration: '2m', target: 100 },   // Meseta: mantener 100 VUs
    { duration: '1m', target: 50 },    // Bajada: 50 VUs
    { duration: '1m', target: 0 },     // Enfriamiento: 0 VUs
  ],
  // Umbrales más permisivos: en estrés esperamos degradación
  thresholds: {
    // El 95% de las peticiones deben tardar menos de 30 segundos
    'http_req_duration': ['p(95)<30000'],
    // Aceptamos hasta un 20% de errores (en estrés es normal)
    'http_req_failed': ['rate<0.20'],
    // El TTFT p95 debe ser menor a 25 segundos
    'ttft_ms': ['p(95)<25000'],
  },
};

// Preguntas variadas para simular uso real
const QUESTIONS = [
  '¿Qué es un test de regresión?',
  '¿Cuál es la diferencia entre un test unitario y uno de integración?',
  '¿Qué es un smoke test?',
  '¿Para qué sirve el patrón Page Object?',
  '¿Qué es la cobertura de código?',
  'Explica el concepto de test driven development',
  '¿Qué es una prueba de rendimiento?',
  '¿Cuándo usar pruebas de carga vs estrés?',
];

// Función principal que se ejecuta en cada iteración de cada VU
export default function () {
  // Lee la API Key desde las variables de entorno
  const apiKey = __ENV.DEEPSEEK_API_KEY;
  if (!apiKey) {
    console.error('DEEPSEEK_API_KEY no está definida');
    return;
  }

  // Elige una pregunta aleatoria
  const question = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];

  // Marca el tiempo de inicio para medir TTFT
  const startTime = Date.now();

  // Hace la petición POST a DeepSeek
  const res = http.post(
    'https://api.deepseek.com/chat/completions',
    JSON.stringify({
      model: 'deepseek-chat',
      messages: [
        { role: 'system', content: 'Eres un asistente de QA. Responde en español.' },
        { role: 'user', content: question },
      ],
      temperature: 0.2,
      max_tokens: 200,
    }),
    {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      // Timeout más alto: en estrés las peticiones tardan más
      timeout: '60s',
    }
  );

  // Calcula el TTFT aproximado
  const elapsed = Date.now() - startTime;
  ttft.add(elapsed);

  // Valida la respuesta
  const success = check(res, {
    'status es 200': (r) => r.status === 200,
    'respuesta tiene choices': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.choices && body.choices.length > 0;
      } catch {
        return false;
      }
    },
    'respuesta tiene contenido': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.choices[0].message.content.length > 0;
      } catch {
        return false;
      }
    },
  });

  // Registra el error custom si alguna validación falló
  if (!success) {
    customErrors.add(1);
  } else {
    customErrors.add(0);
  }

  // Piensa entre 0.5 y 1.5 segundos (menos que en carga normal)
  sleep(Math.random() * 1 + 0.5);
}
