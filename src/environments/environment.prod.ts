
// src/environments/environment.prod.ts

export const environment = {
  production: true,
  
  // 🔥 DETTA MÅSTE MATCHA DIN BACKEND'S allowedOrigins!
  apiUrl: 'https://din-backend.render.com',     // Din backend-URL
  socketUrl: 'https://din-backend.render.com'   // Samma URL för Socket.IO
};