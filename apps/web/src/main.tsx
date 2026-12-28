import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './App';
import { ProveedorAvisos } from './componentes/ui';
import './estilos.css';
import { consultas } from './lib/api';
import { ProveedorSesion } from './lib/sesion';

createRoot(document.getElementById('root')!).render(
  <StrictMode><QueryClientProvider client={consultas}><ProveedorSesion><BrowserRouter><ProveedorAvisos><App /></ProveedorAvisos></BrowserRouter></ProveedorSesion></QueryClientProvider></StrictMode>,
);
