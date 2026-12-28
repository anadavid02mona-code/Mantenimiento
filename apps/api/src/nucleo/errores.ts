export class ErrorApp extends Error {
  constructor(public estado: number, public codigo: string, mensaje: string, public campos?: Record<string, string>) {
    super(mensaje);
  }
}
export const noEncontrado = (que: string) => new ErrorApp(404, 'NO_ENCONTRADO', `${que}: no existe o no tiene acceso`);
export const conflicto = (mensaje: string) => new ErrorApp(409, 'CONFLICTO', mensaje);
export const prohibido = (mensaje = 'No tiene permiso para esta acción') => new ErrorApp(403, 'PROHIBIDO', mensaje);
export const noAutenticado = (mensaje = 'Inicie sesión para continuar') => new ErrorApp(401, 'NO_AUTENTICADO', mensaje);
export const invalido = (mensaje: string, campos?: Record<string, string>) => new ErrorApp(422, 'DATOS_INVALIDOS', mensaje, campos);
