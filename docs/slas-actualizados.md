# SLAs Actualizados del Sistema (Post-Pruebas de Carga)

## Sistema Bajo Prueba
- **PetClinic API**: `http://localhost:9966/petclinic/api`
- **DeepSeek API**: `https://api.deepseek.com`
- **Fecha de medición**: 2026-12-14

## Métricas Base (Medidas)

### PetClinic API (Prueba de Pico: 50 VUs, rampa 5s)
|        Métrica         |  Valor Medido (p95)  |  SLA Propuesto  |  Estado  |
| ---------------------- | -------------------- | --------------- | -------- |
| Latencia API (p95)     | ~50-150 ms           | < 500 ms        | ✅ OK     |
| Tasa de Éxito          | 100%                 | > 99%           | ✅ OK     |
| Throughput             | ~200-300 RPS         | > 100 RPS       | ✅ OK     |

### DeepSeek API (Prueba de Carga: 15 VUs máx)
|        Métrica         |  Valor Medido (p95)  |  SLA Propuesto  |  Estado  |
| ---------------------- | -------------------- | --------------- | -------- |
| Latencia HTTP (p95)    | ~1.7s                | < 5.0s          | ✅ OK     |
| TTFT Aprox (p95)       | ~1.7s                | < 3.0s          | ✅ OK     |
| Error Rate             | 0.00%                | < 1.0%          | ✅ OK     |

## Decisiones Tomadas
1. La API de PetClinic es extremadamente rápida para lecturas simples (p95 < 150ms), por lo que el SLA de 500ms es holgado y seguro.
2. DeepSeek introduce la mayor latencia, lo cual es esperado en LLMs. El `sleep` en k6 es fundamental para no saturar la cuota de la API.
3. JMeter y k6 arrojaron resultados consistentes, validando la confiabilidad de nuestras herramientas de medición.
