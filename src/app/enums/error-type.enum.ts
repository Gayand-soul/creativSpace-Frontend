
export enum ErrorType {
  // Nätverksfel - ingen anslutning, DNS-fel, etc
  NETWORK = 'NETWORK',
  
  // Serverfel (5xx)
  SERVER = 'SERVER',
  
  // Klientfel (4xx)
  CLIENT = 'CLIENT',
  
  // Valideringsfel (t.ex. 422 Unprocessable Entity)
  VALIDATION = 'VALIDATION',
  
  // Autentiseringsfel (401)
  AUTHENTICATION = 'AUTHENTICATION',
  
  // Authorization/behörighetsfel (403)
  AUTHORIZATION = 'AUTHORIZATION',
  
  // Hittades inte (404)
  NOT_FOUND = 'NOT_FOUND',
  
  // Timeout
  TIMEOUT = 'TIMEOUT',
  
  // Okänt/oväntat fel
  UNKNOWN = 'UNKNOWN'
}