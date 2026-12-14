// Importa el módulo http de k6 para hacer peticiones HTTP
import http from 'k6/http';
// Importa check para validar respuestas
import { check, sleep } from 'k6';
// Importa Trend y Rate para métricas custom
import { Trend, Rate } from 'k6/metrics';

// Métrica custom para medir el Time To First Token
// Como DeepSeek no soporta streaming en este endpoint simple,
// medimos la latencia completa como aproximación
const ttft = new Trend('ttft_ms', true);

// Métrica custom para el error rate
const customErrors = new Rate('custom_errors');

// Configuración del test
export const options = {
  // Escenario: rampa de 1 a 10 usuarios en 30 segundos, mantiene 30 seg, baja en 30 seg
  stages: [
    { duration: '30s', target: 5 },   // Calentamiento: sube a 5 VUs
    { duration: '30s', target: 10 },  // Carga: sube a 10 VUs
    { duration: '30s', target: 10 },  // Meseta: mantiene 10 VUs
    { duration: '30s', target: 0 },   // Enfriamiento: baja a 0 VUs
  ],
  // Umbrales (thresholds): si se rompen, el test falla
  thresholds: {
    // La latencia p95 debe ser menor a 10 segundos
    http_req_duration: ['p(95)<10000'],
    // El error rate debe ser menor al 5%
    http_req_failed: ['rate<0.05'],
    // El TTFT p95 debe ser menor a 8 segundos
    ttft_ms: ['p(95)<8000'],
  },
};

// Preguntas de prueba (variadas para simular uso real)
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
      // Timeout de 30 segundos
      timeout: '30s',
    }
  );

  // Calcula el TTFT aproximado (latencia completa en este caso)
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

  // Piensa entre 1 y 3 segundos (simula tiempo de lectura del usuario)
  sleep(Math.random() * 2 + 1);
}
