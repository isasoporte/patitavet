// Configuración de PatitaVet
// MODO 'local': los datos se guardan en este navegador (demo / un solo equipo).
// MODO 'supabase': los datos viven en la nube y se comparten entre dispositivos.
//   1. Crea tu proyecto en supabase.com y ejecuta supabase/schema.sql
//   2. Copia aquí la URL del proyecto y la llave pública (anon key)
//   3. Cambia MODO a 'supabase'
export const CONFIG = {
  MODO: 'local',
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  APP_NOMBRE: 'PatitaVet',
  VERSION: '1.2.0'
};
