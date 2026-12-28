import { contextBridge, ipcRenderer } from 'electron';
import type { Puente } from '../tipos';

/** Única puerta entre la ventana y el sistema: funciones concretas, nunca ipcRenderer completo ni Node. */
const puente: Puente = {
  restaurar: () => ipcRenderer.invoke('restaurar'), entrar: (correo, clave) => ipcRenderer.invoke('entrar', correo, clave), salir: () => ipcRenderer.invoke('salir'),
  pedir: (metodo, ruta, cuerpo) => ipcRenderer.invoke('pedir', metodo, ruta, cuerpo), archivo: (ruta) => ipcRenderer.invoke('archivo', ruta), subir: (ruta, foto) => ipcRenderer.invoke('subir', ruta, foto),
  guardar: (ruta, nombre) => ipcRenderer.invoke('guardar', ruta, nombre), detectar: () => ipcRenderer.invoke('detectar'),
  alExpirar: (f) => { ipcRenderer.on('sesion-expirada', () => f()); }, alNavegar: (f) => { ipcRenderer.on('navegar', (_e, ruta: string) => f(ruta)); },
};
contextBridge.exposeInMainWorld('escritorio', puente);
