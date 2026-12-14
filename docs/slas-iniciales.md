# SLAs Iniciales del Sistema

## Sistema Bajo Prueba
- **API de PetClinic**: http://localhost:9966/petclinic/api
- **DeepSeek API**: https://api.deepseek.com
- **RAG local**: Ollama + nomic-embed-text

## Métricas Base (medidas el 2026-12-12)

### DeepSeek API
|        Métrica         |  Valor Medido  |  SLA Propuesto  |
| ---------------------- | -------------- | --------------- |
| Latencia p50           | 3.8s           | < 5s            |
| Latencia p95           | 7.2s           | < 10s           |
| Error rate             | 0.5%           | < 1%            |
| Throughput             | 1.6 RPS        | > 1 RPS         |

### PetClinic API (pendiente de medir en Módulo 2)
|        Métrica         |  Valor Medido  |  SLA Propuesto  |
| ---------------------- | -------------- | --------------- |
| Latencia p95           | TBD            | < 500ms         |
| Error rate             | TBD            | < 0.1%          |
| Throughput             | TBD            | > 100 RPS       |

## Decisiones Tomadas
1. **DeepSeek p95 de 10s es aceptable** porque es una API externa que no controlamos.
2. **PetClinic p95 de 500ms es exigente** porque es una API local que sí controlamos.
3. **Error rate de 1% para DeepSeek** reconoce que APIs externas tienen fallos esporádicos.
4. **Error rate de 0.1% para PetClinic** porque no debería fallar nunca.

## Próximos Pasos
- Módulo 2: Medir PetClinic API bajo carga
- Módulo 3: Medir RAG local bajo estrés
- Módulo 4: Integrar con Opik para observabilidad continua
- Módulo 5: Performance gates en CI/CD
