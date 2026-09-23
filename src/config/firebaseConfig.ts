import type { FirebaseConfig } from '../types/pos';

/**
 * CONFIGURACIÓN CENTRAL DE FIREBASE (Opcional pero recomendada)
 * 
 * Si colocas tus credenciales de Firebase aquí, NINGÚN celular (ni el tuyo,
 * ni el de tu mamá, ni el de tu novia) tendrá que escribir o pegar nada.
 * Al entrar al enlace de la app, todos quedarán conectados automáticamente.
 */
export const DEFAULT_FIREBASE_CONFIG: FirebaseConfig = {
  apiKey: "AIzaSyBYeGrTn_rTWnJaQj9qrRYGZs-s3ocWmac",
  authDomain: "pos-kuvo.firebaseapp.com",
  projectId: "pos-kuvo",
  storageBucket: "pos-kuvo.firebasestorage.app",
  messagingSenderId: "1007619360600",
  appId: "1:1007619360600:web:2c4e239797135de6be472d"
};
