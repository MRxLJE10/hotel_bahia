import { environment } from '../environments/environment';

// URL del backend: localhost en desarrollo; en producción la fija API_URL al compilar.
export const API_URL = environment.apiUrl;
