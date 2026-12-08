// Configuración de PatitaVet
// La misma app sirve para la demo y para las clínicas reales:
// - patitavet.isasoporte.com (y localhost): DEMO, los datos se guardan en este navegador.
// - cualquier otro dominio (por ejemplo venus.isasoporte.com): NUBE, los datos viven en Supabase
//   y se comparten entre todos los equipos de la clínica.
// Para probar la nube desde el dominio de la demo: abre la app con ?nube (y con ?demo para regresar).
const q = new URLSearchParams(location.search);
try {
  if (q.has('nube')) localStorage.setItem('patitavet:modo', 'supabase');
  if (q.has('demo')) localStorage.removeItem('patitavet:modo');
} catch (e) { /* sin almacenamiento */ }
let forzado = null;
try { forzado = localStorage.getItem('patitavet:modo'); } catch (e) { /* */ }
const esDemo = /^(patitavet\.isasoporte\.com|localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

export const CONFIG = {
  MODO: forzado || (esDemo ? 'local' : 'supabase'),
  SUPABASE_URL: 'https://tcwxghkmlpuuaxdfysbf.supabase.co',
  // Llave pública (anon): es segura en el navegador; la seguridad la dan las políticas RLS de la base de datos.
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRjd3hnaGttbHB1dWF4ZGZ5c2JmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2NjM0MjMsImV4cCI6MjExMjIzOTQyM30.GCaICwtviQ7k8q0NjV4VIaN0zE3g26ao4-ko4KNJ32I',
  APP_NOMBRE: 'PatitaVet',
  VERSION: '1.4.5'
};
