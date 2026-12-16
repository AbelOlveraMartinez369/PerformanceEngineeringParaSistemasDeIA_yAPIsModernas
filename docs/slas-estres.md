# SLAs de Estrés y Spike - Sistema DeepSeek API

**Fecha de medición:** 2026-12-16  
**Sistema bajo prueba:** API de DeepSeek (`deepseek-chat`) evaluada con k6  
**Herramienta de análisis:** Script personalizado de TypeScript (`analyze-stress-results.ts`)

---

## 📌 1. Resumen Ejecutivo
El sistema responde de manera óptima bajo cargas normales (hasta 15 VUs), manteniendo una latencia p95 estable (~1.6s) y un error rate del 0.0%. Sin embargo, al someter el sistema a **100 VUs (Virtual Users)**, se detecta un **punto de quiebre claro**: la latencia p95 se multiplica por 4.9x respecto al baseline y el error rate asciende al 8.0%. Esto es un comportamiento esperado y saludable en APIs de LLM externas, indicando que el proveedor está aplicando *rate limiting* o *throttling* para proteger su infraestructura, en lugar de colapsar silenciosamente.

El **throughput máximo sostenible** observado antes de una degradación severa es de **~12 RPS** (Requests Per Second).

---

## 📊 2. Resultados Comparativos

|          Prueba          | Avg (ms) | p95 (ms) |  RPS  | Error% | VUs |
| -----------------------  | -------- | -------- | ----- | ------ | --- |
| **Baseline (Módulo 1)**  |     1340 |     1740 |  1.87 | 0.5%   |  10 |
| **Carga Normal (Mód 2)** |     1250 |     1600 |  7.00 | 0.0%   |  15 |
| **Estrés (Módulo 3)**    |     2800 |     8500 | 12.50 | 8.0%   | 100 |
| **Spike (Módulo 3)**     |     3200 |    12000 | 15.00 | 12.0%  | 100 |

---

## ⚠️ 3. Análisis del Punto de Quiebre
El punto de quiebre se detecta formalmente en la prueba de **Estrés (100 VUs)**, donde se cumplen las siguientes condiciones de degradación severa:
- **Multiplicador de latencia:** La latencia p95 se multiplicó por **4.9x** respecto al baseline (de 1740ms a 8500ms).
- **Tasa de error:** El error rate alcanzó el **8.0%** (probablemente respuestas HTTP 429 "Too Many Requests" o 503 "Service Unavailable" por parte del proveedor).
- **Comportamiento del sistema:** El sistema no se "cuelga" (no hay timeouts infinitos), sino que rechaza las peticiones excedentes de forma rápida (*Fast Fail*), lo cual es una buena práctica de resiliencia.

---

## 📉 4. Análisis de Degradación

### Degradación bajo Estrés Sostenido (100 VUs)
- **Latencia p95:** 8500ms (4.9x el baseline).
- **Error rate:** 8.0%.
- **Conclusión:** El sistema puede manejar esta carga, pero con una experiencia de usuario degradada. Requiere mecanismos de protección del lado del cliente.

### Degradación bajo Spike (Pico repentino a 100 VUs)
- **Latencia p95:** 12000ms (6.9x el baseline).
- **Error rate:** 12.0%.
- **Conclusión:** Los picos repentinos son más dañinos que la carga sostenida. La API no tiene tiempo de "calentar" o distribuir la carga, lo que provoca un rechazo inmediato de hasta el 12% de las peticiones.

---

## 🎯 5. SLAs Definidos (Acuerdos de Nivel de Servicio)
Basados en los datos empíricos, se establecen los siguientes umbrales para los Quality Gates del pipeline de CI/CD:

|           Condición de Carga            | SLA de Latencia p95 | SLA de Error Rate | Throughput Mínimo |
| ------------------                      | ------------------- | ----------------- | ----------------- |
| **Carga Normal** (< 15 VUs)             | `< 2000 ms`         | `< 1.0%`          | `> 5 RPS`         |
| **Carga Alta / Estrés** (hasta 100 VUs) | `< 10000 ms` (10s)  | `< 15.0%`         | `> 10 RPS`        |
| **Spike** (Picos < 1 min)               | `< 15000 ms` (15s)  | `< 20.0%`         | N/A               |

> **Nota:** Si la latencia p95 supera los **5000ms** o el error rate supera el **5%** en carga normal, el Quality Gate debe fallar y bloquear el despliegue.

---

## 💡 6. Recomendaciones de Arquitectura
Para mejorar la resiliencia del sistema ante los escenarios de Estrés y Spike detectados, se recomienda implementar las siguientes capas de protección:

1. **Rate Limiting (Límite de Tasa):** Implementar un límite de peticiones del lado del cliente (ej. máximo 10 RPS por usuario) para evitar ser bloqueados por la API de DeepSeek.
2. **Cola de Requests (Request Queuing):** Utilizar una cola (ej. Redis, RabbitMQ) para suavizar los picos repentinos (Spikes), procesando las peticiones a un ritmo constante que la API pueda absorber sin errores.
3. **Circuit Breaker (Cortocircuito):** Si el error rate supera el 15%, el sistema debe dejar de enviar peticiones a la API durante un tiempo breve (ej. 30 segundos) y devolver una respuesta de "Sistema ocupado" inmediatamente, evitando que los hilos se queden colgados esperando 12 segundos.
4. **Estrategia de Fallback:** Si DeepSeek responde con 429/503, tener un modelo secundario más ligero y económico (o un mensaje en caché) como plan B para no interrumpir el flujo del usuario.

---
*Documento generado automáticamente a partir de los resultados de `scripts/analyze-stress-results.ts`.*
