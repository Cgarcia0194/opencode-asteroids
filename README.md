# Asteroids

Clon del clásico arcade **Asteroids** implementado en canvas HTML5 puro, sin dependencias ni bundler.

## Descripción

Nave espacial en un campo de asteroides con envolvimiento de bordes (el espacio es toroidal). Destruye asteroides para sumar puntos: los grandes se parten en medianos, los medianos en pequeños. Al destruir asteroides puede aparecer un power-up de velocidad que duplica el empuje de la nave durante 5 segundos, o un power-up de escudo (hasta 3 cargas acumulables) que se activa con `Shift` durante 6 segundos para destruir asteroides y estrellas fugaces al contacto. De vez en cuando cruza el campo una estrella fugaz dorada: se mueve mucho más rápido, se desvanece a los 6 segundos y al destruirla otorga 500 puntos y una vida extra (hasta un máximo de 5).

## Tecnologías

- **HTML5 Canvas** — renderizado 2D
- **JavaScript (ES6+)** — lógica del juego en un solo archivo `game.js`
- Sin frameworks, sin bundler, sin dependencias

## Cómo correr

Abre `index.html` directamente en el navegador (doble clic), o usa un servidor local:

```bash
npx serve .
```

Luego visita `http://localhost:3000`.

## Controles

| Tecla     | Acción     |
| --------- | ---------- |
| `←` `→`   | Rotar nave |
| `↑`       | Propulsar  |
| `Espacio` | Disparar   |
| `Shift`   | Activar escudo |

## Puntuación

| Asteroide | Puntos |
| --------- | ------ |
| Grande    | 20     |
| Mediano   | 50     |
| Pequeño   | 100    |
| Estrella fugaz | 500 + 1 vida (máx. 5) |

## Características

- 3 vidas con invencibilidad temporal al reaparecer (parpadeo)
- Asteroides se parten en fragmentos más pequeños al ser destruidos
- Partículas de explosión al destruir asteroides
- Power-up de velocidad (rombo cian): al recogerlo duplica el empuje durante 5 s, con una breve recarga al terminar
- Power-up de escudo (círculo azul): se acumula hasta 3 cargas; al activarlo con `Shift` protege la nave durante 6 s y destruye asteroides y estrellas fugaces al contacto sin otorgar puntos
- Estrella fugaz (estrella dorada con estela y destello): aparece cada 8–14 s, cruza en línea recta a alta velocidad y desaparece por tiempo sin partirse; al dispararle suma 500 puntos y una vida extra (tope 5)