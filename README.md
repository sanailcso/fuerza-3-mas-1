# Fuerza 3+1

Aplicación web móvil para registrar una rutina de gimnasio de tres días más uno opcional.

## Funciones

- Registro de peso y repeticiones por serie.
- Historial de entrenamientos guardado en el dispositivo.
- Última carga utilizada en cada ejercicio.
- Técnica, respiración y errores frecuentes.
- Seguimiento de sesiones semanales.

## Uso

Abre `index.html` en un navegador o publica el repositorio con GitHub Pages. Los datos se guardan localmente en el navegador mediante `localStorage`.

## Diario de comidas

Abre **Comidas** desde la pantalla principal. Puedes registrar alimentos con cantidades editables, repetir comidas, consultar calorías y proteínas por día, buscar productos por código EAN y exportar el diario en JSON. Los datos se guardan en este navegador, por separado de las copias de entrenamiento. La foto solo se envía si pulsas **Analizar foto** y has configurado el [servidor de análisis](nutrition-api/README.md). Sin servidor, puedes registrar la foto manualmente. Las estimaciones fotográficas requieren revisión de porciones y aceite.

En **Cómo voy** puedes revisar la semana de lunes a domingo (hasta hoy para la actual) y el mes en curso hasta hoy. Las medias suman las comidas de cada día registrado y excluyen días sin comidas. Puedes configurar el objetivo calórico, el metabolismo basal y el objetivo de proteína; los tres se guardan en este navegador.

La señal de peso compara la media calórica de al menos tres días marcados como completos con las calorías de mantenimiento. Si la diferencia media queda dentro de 100 kcal al día, se muestra como cercana al mantenimiento. Es una tendencia orientativa, no una predicción de kilos ni un pesaje.
