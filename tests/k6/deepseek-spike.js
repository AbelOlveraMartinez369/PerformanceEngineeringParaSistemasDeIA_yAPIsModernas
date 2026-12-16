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

// CONFIGURACIÓN DEL TEST DE SPIKE
export const options = {
  // Escenario de spike: cambios bruscos de tráfico
  stages: [
    { duration: '10s', target: 5 },    // Estado normal: 5 VUs
    { duration: '5s', target: 5 },     // Mantener normal
    { duration: '10s', target: 100 },  // ¡SPIKE! Subida rápida a 100 VUs
    { duration: '30s', target: 100 },  // Mantener el pico
    { duration: '10s', target: 5 },    // Bajada rápida a estado normal
    { duration: '30s', target: 5 },    // Recuperación: ver si vuelve a la normalidad
    { duration: '10s', target: 0 },    // Enfriamiento
  ],
  // Umbrales para spike: aceptamos degradación temporal
  thresholds: {
    // El 95% de las peticiones deben tardar menos de 30 segundos
    'http_req_duration': ['p(95)<30000'],
    // Aceptamos hasta un 15% de errores durante el spike
    'http_req_failed': ['rate<0.15'],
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
      // Timeout más alto: en spike las peticiones pueden tardar mucho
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

  // Piensa entre 0.5 y 1.5 segundos
  sleep(Math.random() * 1 + 0.5);
}